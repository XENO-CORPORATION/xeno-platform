-- Expand Dev > Automate workspace_workflows trigger_event check constraint
-- to support the Full Platform Loop Phase 2 internal platform event bus.
ALTER TABLE workspace_workflows
  DROP CONSTRAINT IF EXISTS workspace_workflows_trigger_event_check;

ALTER TABLE workspace_workflows
  ADD CONSTRAINT workspace_workflows_trigger_event_check
  CHECK (trigger_event = ANY (ARRAY[
    'task.created'::text,
    'task.status_changed'::text,
    'handoff.offered'::text,
    'handoff.accepted'::text,
    'canvas.exported'::text,
    'anima.wake.completed'::text,
    'support.ticket_created'::text,
    'form.response_submitted'::text,
    'schedule'::text,
    'webhook'::text
  ]));
