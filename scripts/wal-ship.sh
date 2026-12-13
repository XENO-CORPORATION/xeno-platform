#!/usr/bin/env sh
#
# wal-ship.sh — move archived WAL segments offsite, encrypted.
#
# Postgres archives completed WAL segments into WAL_DIR (see docker-compose.yml:
# archive_command writes .tmp.<name> then mv's it, so anything without a dot
# prefix is COMPLETE — a partial file can never be shipped).
#
# This runs on the box from cron. Segments are encrypted in bounded parallel
# batches into a private staging directory, uploaded to R2 via `rclone copy
# --s3-no-head --transfers N`, verified via `rclone check --one-way`, and only
# then are the raw local segments deleted. If any batch upload or verify fails,
# the batch falls back to per-file `r2_put` so one flaky object never stalls
# shipping and a raw segment is NEVER deleted without confirmed R2 verification.
#
# 🔴 WAL is useless without a base backup to replay onto — pg-basebackup.sh is
# the other half. Neither alone is PITR.
#
set -eu
(set -o pipefail) 2>/dev/null && set -o pipefail || true

WAL_DIR="${WAL_DIR:-/mnt/projects/xeno-platform/wal_archive}"
R2_REMOTE="${R2_REMOTE:-}"
BACKUP_GPG_RECIPIENT="${BACKUP_GPG_RECIPIENT:-}"
LOGFILE="${LOGFILE:-/mnt/projects/xeno-platform/backups/wal-ship.log}"
# Loud alert threshold: if the archive backs up past this, shipping is broken and
# pg_wal will grow behind it. Postgres wedges when the DISK fills, not when this
# trips, so this is an early warning with room to act.
WARN_MB="${WARN_MB:-2048}"
BATCH_SIZE="${WAL_SHIP_BATCH_SIZE:-32}"
GPG_JOBS="${WAL_SHIP_GPG_JOBS:-4}"
RCLONE_TRANSFERS="${WAL_SHIP_RCLONE_TRANSFERS:-6}"

log() {
  _ts="$(date '+%Y-%m-%dT%H:%M:%S%z')"
  printf '%s %s\n' "$_ts" "$*" >>"$LOGFILE" 2>/dev/null || printf '%s %s\n' "$_ts" "$*" >&2
  [ -t 1 ] && printf '%s %s\n' "$_ts" "$*" || true
}

[ -d "$WAL_DIR" ] || { log "ERROR: WAL_DIR $WAL_DIR does not exist"; exit 1; }
if [ -z "$R2_REMOTE" ]; then log "ERROR: R2_REMOTE unset; refusing to run (local-only WAL is not DR)"; exit 1; fi
if [ -z "$BACKUP_GPG_RECIPIENT" ]; then log "ERROR: BACKUP_GPG_RECIPIENT unset; refusing to upload PLAINTEXT WAL"; exit 1; fi
command -v rclone >/dev/null 2>&1 || { log "ERROR: rclone not installed"; exit 1; }
command -v gpg    >/dev/null 2>&1 || { log "ERROR: gpg not installed"; exit 1; }

# One choke point for every R2 write in this chain — see scripts/lib/r2-put.sh
# for why a plain `rclone copy` reported failure on 100% of successful uploads.
# shellcheck source=lib/r2-put.sh
. "$(cd "$(dirname "$0")" && pwd)/lib/r2-put.sh"

# 🔴 Single-instance lock (added 2026-12-12 after 14 overlapping */5 cron runs
# collided on the same *.gpg files, deleting each other's in-flight uploads and
# jamming wal_archive to 36 GB / 100% disk full). Kernel releases the fd on exit
# or crash, so a stale lock can never block shipping.
LOCKFILE="${WAL_SHIP_LOCKFILE:-/run/xeno-wal-ship.lock}"
if [ ! -w "$(dirname "$LOCKFILE")" ]; then
  LOCKFILE="$WAL_DIR/.wal-ship.lock"
fi
if command -v flock >/dev/null 2>&1; then
  exec 9>"$LOCKFILE"
  if ! flock -n 9; then
    exit 0
  fi
fi

STAGE_DIR="$(mktemp -d "${TMPDIR:-/tmp}/xeno-wal-ship.XXXXXX")"
LIST_FILE="${STAGE_DIR}.list"
cleanup() {
  rm -rf "$STAGE_DIR" "$LIST_FILE"
}
trap cleanup EXIT INT TERM

SHIPPED=0
FAILED=0

ship_batch() {
  _batch_list="$1"
  _enc_count=0
  rm -f "$STAGE_DIR"/*.gpg

  # Encrypt the batch in parallel using bounded worker jobs (portable POSIX sh wait loop).
  _running=0
  while IFS= read -r _base; do
    [ -n "$_base" ] || continue
    _src="$WAL_DIR/$_base"
    [ -f "$_src" ] || continue
    _enc="$STAGE_DIR/${_base}.gpg"
    (
      if ! gpg --batch --yes --trust-model always --recipient "$BACKUP_GPG_RECIPIENT" \
               --output "$_enc" --encrypt "$_src" 2>>"$LOGFILE"; then
        rm -f "$_enc"
        exit 1
      fi
    ) &
    _running=$((_running + 1))
    if [ "$_running" -ge "$GPG_JOBS" ]; then
      wait || true
      _running=0
    fi
  done < "$_batch_list"
  wait || true

  # Count successfully encrypted files; any missing file counts as failed and stays raw.
  for _enc in "$STAGE_DIR"/*.gpg; do
    [ -f "$_enc" ] || continue
    _enc_count=$((_enc_count + 1))
  done
  while IFS= read -r _base; do
    [ -n "$_base" ] || continue
    if [ ! -f "$STAGE_DIR/${_base}.gpg" ]; then
      log "WARN: gpg failed for $_base; retaining raw segment"
      FAILED=$((FAILED + 1))
    fi
  done < "$_batch_list"

  [ "$_enc_count" -gt 0 ] || return 0

  # Upload the entire staged batch in parallel, then prove EVERY object's checksum on R2.
  if rclone copy --s3-no-head --no-traverse --transfers "$RCLONE_TRANSFERS" "$STAGE_DIR" "$R2_REMOTE/wal/" 2>>"$LOGFILE" \
     && rclone check --one-way --no-traverse --checkers "$RCLONE_TRANSFERS" "$STAGE_DIR" "$R2_REMOTE/wal/" >/dev/null 2>&1; then
    for _enc in "$STAGE_DIR"/*.gpg; do
      [ -f "$_enc" ] || continue
      _base="$(basename "$_enc" .gpg)"
      rm -f "$WAL_DIR/$_base" "$_enc"
      SHIPPED=$((SHIPPED + 1))
    done
    return 0
  fi

  # Fallback: verify/upload per-file via r2_put so only confirmed objects are deleted.
  log "WARN: batch upload/verify failed (size=$_enc_count); falling back to per-file r2_put"
  for _enc in "$STAGE_DIR"/*.gpg; do
    [ -f "$_enc" ] || continue
    _base="$(basename "$_enc" .gpg)"
    if r2_put "$_enc" "$R2_REMOTE/wal/" 2>>"$LOGFILE"; then
      rm -f "$WAL_DIR/$_base" "$_enc"
      SHIPPED=$((SHIPPED + 1))
    else
      log "WARN: R2 put/verify failed for $_base; retaining raw segment for the next run"
      rm -f "$_enc"
      FAILED=$((FAILED + 1))
    fi
  done
}

# Remove stale top-level .gpg files left by pre-batch crashed runs, then collect raw segments.
: > "$LIST_FILE"
_count=0
for f in "$WAL_DIR"/*; do
  [ -f "$f" ] || continue
  base="$(basename "$f")"
  case "$base" in .*) continue ;; esac
  case "$base" in *.gpg) rm -f "$f"; continue ;; esac
  printf '%s\n' "$base" >> "$LIST_FILE"
  _count=$((_count + 1))
  if [ "$_count" -ge "$BATCH_SIZE" ]; then
    ship_batch "$LIST_FILE"
    : > "$LIST_FILE"
    _count=0
  fi
done

if [ "$_count" -gt 0 ]; then
  ship_batch "$LIST_FILE"
fi

BACKLOG_MB="$(du -sm "$WAL_DIR" 2>/dev/null | cut -f1)"
if [ -n "${BACKLOG_MB:-}" ] && [ "$BACKLOG_MB" -ge "$WARN_MB" ]; then
  log "ALERT: WAL archive backlog is ${BACKLOG_MB} MB (>= ${WARN_MB} MB). Shipping is not keeping up; pg_wal will grow behind it."
fi

[ "$SHIPPED" -gt 0 ] || [ "$FAILED" -gt 0 ] && log "shipped=$SHIPPED failed=$FAILED backlog=${BACKLOG_MB:-?}MB" || true
exit 0
