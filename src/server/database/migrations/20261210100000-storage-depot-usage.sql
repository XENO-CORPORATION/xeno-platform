-- UP
-- O(1) per-workspace meter for storage_depot_objects.
-- Replaces full-table Parallel Seq Scan SUM(size_bytes) (~7,020 ms / 392.5 MB read on 1.22M rows)
-- with a single primary-key lookup (< 0.5 ms), maintained atomically by statement-level
-- transition-table triggers so putDepotObject, commitDepotObjects (batch inserts),
-- deleteDepotObject, direct SQL, and TRUNCATE never drift the counter.
CREATE TABLE IF NOT EXISTS storage_depot_usage (
  workspace_id uuid PRIMARY KEY REFERENCES workspaces(id) ON DELETE CASCADE,
  total_bytes  bigint NOT NULL DEFAULT 0 CHECK (total_bytes >= 0),
  object_count bigint NOT NULL DEFAULT 0 CHECK (object_count >= 0),
  updated_at   timestamptz NOT NULL DEFAULT now()
);

CREATE OR REPLACE FUNCTION trg_storage_depot_usage_ins() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO storage_depot_usage (workspace_id, total_bytes, object_count, updated_at)
  SELECT workspace_id, COALESCE(SUM(size_bytes), 0)::bigint, COUNT(*)::bigint, now()
    FROM new_rows
   GROUP BY workspace_id
   ORDER BY workspace_id
  ON CONFLICT (workspace_id) DO UPDATE
    SET total_bytes  = storage_depot_usage.total_bytes  + EXCLUDED.total_bytes,
        object_count = storage_depot_usage.object_count + EXCLUDED.object_count,
        updated_at   = now();
  RETURN NULL;
END;
$$;

CREATE OR REPLACE FUNCTION trg_storage_depot_usage_del() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  UPDATE storage_depot_usage u
     SET total_bytes  = GREATEST(0, u.total_bytes  - d.bytes),
         object_count = GREATEST(0, u.object_count - d.cnt),
         updated_at   = now()
    FROM (
      SELECT workspace_id, COALESCE(SUM(size_bytes), 0)::bigint AS bytes, COUNT(*)::bigint AS cnt
        FROM old_rows
       GROUP BY workspace_id
       ORDER BY workspace_id
    ) d
   WHERE u.workspace_id = d.workspace_id;

  DELETE FROM storage_depot_usage u
   WHERE u.object_count = 0
     AND u.total_bytes = 0
     AND u.workspace_id IN (SELECT DISTINCT workspace_id FROM old_rows);
  RETURN NULL;
END;
$$;

CREATE OR REPLACE FUNCTION trg_storage_depot_usage_upd() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  -- Short-circuit metadata-only UPDATEs that leave workspace_id and size_bytes untouched.
  IF NOT EXISTS (
    SELECT 1
      FROM (
        SELECT workspace_id, SUM(b) AS b, SUM(c) AS c
          FROM (
            SELECT workspace_id, -size_bytes::bigint AS b, -1::bigint AS c FROM old_rows
            UNION ALL
            SELECT workspace_id,  size_bytes::bigint AS b,  1::bigint AS c FROM new_rows
          ) s
         GROUP BY workspace_id
        HAVING SUM(b) <> 0 OR SUM(c) <> 0
      ) changed
  ) THEN
    RETURN NULL;
  END IF;

  -- Subtract old values first, then add new values, ordered by workspace_id to avoid deadlocks.
  UPDATE storage_depot_usage u
     SET total_bytes  = GREATEST(0, u.total_bytes  - d.bytes),
         object_count = GREATEST(0, u.object_count - d.cnt),
         updated_at   = now()
    FROM (
      SELECT workspace_id, COALESCE(SUM(size_bytes), 0)::bigint AS bytes, COUNT(*)::bigint AS cnt
        FROM old_rows
       GROUP BY workspace_id
       ORDER BY workspace_id
    ) d
   WHERE u.workspace_id = d.workspace_id;

  INSERT INTO storage_depot_usage (workspace_id, total_bytes, object_count, updated_at)
  SELECT workspace_id, COALESCE(SUM(size_bytes), 0)::bigint, COUNT(*)::bigint, now()
    FROM new_rows
   GROUP BY workspace_id
   ORDER BY workspace_id
  ON CONFLICT (workspace_id) DO UPDATE
    SET total_bytes  = storage_depot_usage.total_bytes  + EXCLUDED.total_bytes,
        object_count = storage_depot_usage.object_count + EXCLUDED.object_count,
        updated_at   = now();

  DELETE FROM storage_depot_usage u
   WHERE u.object_count = 0
     AND u.total_bytes = 0
     AND u.workspace_id IN (SELECT DISTINCT workspace_id FROM old_rows);
  RETURN NULL;
END;
$$;

CREATE OR REPLACE FUNCTION trg_storage_depot_usage_trunc() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  TRUNCATE storage_depot_usage;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS storage_depot_usage_ins ON storage_depot_objects;
CREATE TRIGGER storage_depot_usage_ins
  AFTER INSERT ON storage_depot_objects
  REFERENCING NEW TABLE AS new_rows
  FOR EACH STATEMENT
  EXECUTE FUNCTION trg_storage_depot_usage_ins();

DROP TRIGGER IF EXISTS storage_depot_usage_del ON storage_depot_objects;
CREATE TRIGGER storage_depot_usage_del
  AFTER DELETE ON storage_depot_objects
  REFERENCING OLD TABLE AS old_rows
  FOR EACH STATEMENT
  EXECUTE FUNCTION trg_storage_depot_usage_del();

DROP TRIGGER IF EXISTS storage_depot_usage_upd ON storage_depot_objects;
CREATE TRIGGER storage_depot_usage_upd
  AFTER UPDATE ON storage_depot_objects
  REFERENCING OLD TABLE AS old_rows NEW TABLE AS new_rows
  FOR EACH STATEMENT
  EXECUTE FUNCTION trg_storage_depot_usage_upd();

DROP TRIGGER IF EXISTS storage_depot_usage_trunc ON storage_depot_objects;
CREATE TRIGGER storage_depot_usage_trunc
  AFTER TRUNCATE ON storage_depot_objects
  FOR EACH STATEMENT
  EXECUTE FUNCTION trg_storage_depot_usage_trunc();

-- One-time atomic backfill (runs under the SHARE ROW EXCLUSIVE lock acquired by CREATE TRIGGER above,
-- so no concurrent write can slip between backfill and trigger activation).
TRUNCATE storage_depot_usage;
INSERT INTO storage_depot_usage (workspace_id, total_bytes, object_count, updated_at)
SELECT workspace_id, COALESCE(SUM(size_bytes), 0)::bigint, COUNT(*)::bigint, now()
  FROM storage_depot_objects
 GROUP BY workspace_id;

-- DOWN
DROP TRIGGER IF EXISTS storage_depot_usage_trunc ON storage_depot_objects;
DROP TRIGGER IF EXISTS storage_depot_usage_upd ON storage_depot_objects;
DROP TRIGGER IF EXISTS storage_depot_usage_del ON storage_depot_objects;
DROP TRIGGER IF EXISTS storage_depot_usage_ins ON storage_depot_objects;
DROP FUNCTION IF EXISTS trg_storage_depot_usage_trunc();
DROP FUNCTION IF EXISTS trg_storage_depot_usage_upd();
DROP FUNCTION IF EXISTS trg_storage_depot_usage_del();
DROP FUNCTION IF EXISTS trg_storage_depot_usage_ins();
DROP TABLE IF EXISTS storage_depot_usage;
