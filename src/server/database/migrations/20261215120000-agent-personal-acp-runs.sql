-- UP
-- Personal ACP execution backend for platform agent runs (XENO ACP PLATFORM BRIDGE - SPEC.md).
-- Extends `agent_cloud_runs` additively so a personally owned platform agent configured with
-- `runtime.kind = 'personal_acp'` can execute Tasks / Chat Handoffs / Channel wakes on its owner's
-- connected Personal ACP host at €0 XENO credits, with zero ledger hold, while preserving EVERY
-- existing admission, budget, and fence invariant for `xeno_cloud` runs unchanged.

ALTER TABLE agent_cloud_runs
  ADD COLUMN IF NOT EXISTS execution_backend text NOT NULL DEFAULT 'xeno_cloud';

ALTER TABLE agent_cloud_runs
  DROP CONSTRAINT IF EXISTS agent_cloud_runs_execution_backend_check;
ALTER TABLE agent_cloud_runs
  ADD CONSTRAINT agent_cloud_runs_execution_backend_check
  CHECK (execution_backend IN ('xeno_cloud', 'personal_acp'));

ALTER TABLE agent_cloud_runs
  DROP CONSTRAINT IF EXISTS agent_cloud_runs_budget_credits_check;
ALTER TABLE agent_cloud_runs
  DROP CONSTRAINT IF EXISTS agent_cloud_runs_budget_backend_check;
ALTER TABLE agent_cloud_runs
  ADD CONSTRAINT agent_cloud_runs_budget_backend_check
  CHECK (
    (execution_backend = 'personal_acp' AND budget_credits = 0)
    OR (execution_backend = 'xeno_cloud' AND budget_credits > 0 AND budget_credits <= 1000)
  );

CREATE OR REPLACE FUNCTION agent_cloud_runs_admission_guard() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE a record;
BEGIN
  IF TG_OP = 'UPDATE' AND NEW.execution_backend IS DISTINCT FROM OLD.execution_backend THEN
    RAISE EXCEPTION 'a run never changes its execution backend' USING ERRCODE = '23514';
  END IF;
  IF TG_OP = 'UPDATE' AND NEW.admission_id IS DISTINCT FROM OLD.admission_id THEN
    RAISE EXCEPTION 'a cloud run never changes its admission' USING ERRCODE = '23514';
  END IF;

  -- Personal ACP runs are strictly 1:1 owner-only and €0 XENO credits: no paid admission hold,
  -- and their one-time agent MCP credential may only be issued while the run is live.
  IF NEW.execution_backend = 'personal_acp' THEN
    IF NEW.admission_id IS NOT NULL THEN
      RAISE EXCEPTION 'a personal ACP run holds no cloud admission' USING ERRCODE = '23514';
    END IF;
    IF NEW.credential_id IS NOT NULL AND (TG_OP = 'INSERT' OR OLD.credential_id IS NULL) THEN
      IF NEW.state NOT IN ('starting', 'queued', 'running') THEN
        RAISE EXCEPTION 'an ended personal ACP run is issued no credential' USING ERRCODE = '23514';
      END IF;
    END IF;
    RETURN NEW;
  END IF;

  -- Paid cloud runs keep every RUN-01 / RUN-03 admission invariant unchanged.
  IF TG_OP = 'INSERT' AND NEW.admission_id IS NULL THEN
    RAISE EXCEPTION 'a cloud run is admitted before it starts' USING ERRCODE = '23514';
  END IF;
  IF NEW.admission_id IS NOT NULL THEN
    SELECT r.actor_user_id, r.agent_resource_id, i.workforce_resource_id INTO a
      FROM workforce_run_admissions r JOIN agent_identities i ON i.user_id = NEW.agent_user_id WHERE r.id = NEW.admission_id;
    IF a IS NULL OR a.actor_user_id <> NEW.owner_user_id OR a.agent_resource_id IS DISTINCT FROM a.workforce_resource_id THEN
      RAISE EXCEPTION 'a cloud run is admitted by its own person, for its own agent' USING ERRCODE = '23514';
    END IF;
  END IF;
  -- a credential is minted only under live authority; a run with no admission mints none
  IF NEW.credential_id IS NOT NULL AND (TG_OP = 'INSERT' OR OLD.credential_id IS NULL) THEN
    IF NEW.admission_id IS NULL OR workforce_run_admission_fence(NEW.admission_id) IS NOT NULL THEN
      RAISE EXCEPTION 'a revoked or unadmitted run is issued no credential' USING ERRCODE = '23514';
    END IF;
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS agent_cloud_runs_admission_guard ON agent_cloud_runs;
CREATE TRIGGER agent_cloud_runs_admission_guard BEFORE INSERT OR UPDATE ON agent_cloud_runs
  FOR EACH ROW EXECUTE FUNCTION agent_cloud_runs_admission_guard();

-- DOWN
DELETE FROM agent_cloud_runs WHERE execution_backend = 'personal_acp';

CREATE OR REPLACE FUNCTION agent_cloud_runs_admission_guard() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE a record;
BEGIN
  IF TG_OP = 'INSERT' AND NEW.admission_id IS NULL THEN
    RAISE EXCEPTION 'a cloud run is admitted before it starts' USING ERRCODE = '23514';
  END IF;
  IF TG_OP = 'UPDATE' AND NEW.admission_id IS DISTINCT FROM OLD.admission_id THEN
    RAISE EXCEPTION 'a cloud run never changes its admission' USING ERRCODE = '23514';
  END IF;
  IF NEW.admission_id IS NOT NULL THEN
    SELECT r.actor_user_id, r.agent_resource_id, i.workforce_resource_id INTO a
      FROM workforce_run_admissions r JOIN agent_identities i ON i.user_id = NEW.agent_user_id WHERE r.id = NEW.admission_id;
    IF a IS NULL OR a.actor_user_id <> NEW.owner_user_id OR a.agent_resource_id IS DISTINCT FROM a.workforce_resource_id THEN
      RAISE EXCEPTION 'a cloud run is admitted by its own person, for its own agent' USING ERRCODE = '23514';
    END IF;
  END IF;
  IF NEW.credential_id IS NOT NULL AND (TG_OP = 'INSERT' OR OLD.credential_id IS NULL) THEN
    IF NEW.admission_id IS NULL OR workforce_run_admission_fence(NEW.admission_id) IS NOT NULL THEN
      RAISE EXCEPTION 'a revoked or unadmitted run is issued no credential' USING ERRCODE = '23514';
    END IF;
  END IF;
  RETURN NEW;
END $$;

ALTER TABLE agent_cloud_runs DROP CONSTRAINT IF EXISTS agent_cloud_runs_budget_backend_check;
ALTER TABLE agent_cloud_runs ADD CONSTRAINT agent_cloud_runs_budget_credits_check CHECK (budget_credits > 0 AND budget_credits <= 1000);
ALTER TABLE agent_cloud_runs DROP CONSTRAINT IF EXISTS agent_cloud_runs_execution_backend_check;
ALTER TABLE agent_cloud_runs DROP COLUMN IF EXISTS execution_backend;
