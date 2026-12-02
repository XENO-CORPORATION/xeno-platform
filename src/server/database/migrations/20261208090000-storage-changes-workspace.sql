-- UP
-- XENO Storage: workspace-scoped change log (GET /api/library/changes?workspace=<uuid>).
-- Preserves D-1 personal semantics: every personal file names its personal workspace in `user_files.workspace_id`,
-- so `storage_changes.workspace_id` MUST stay NULL for personal files/folders and hold a UUID ONLY for non-personal
-- team/company workspaces.
ALTER TABLE storage_changes ADD COLUMN IF NOT EXISTS workspace_id uuid;
ALTER TABLE storage_changes ALTER COLUMN owner_user_id DROP NOT NULL;
CREATE INDEX IF NOT EXISTS storage_changes_workspace_at
  ON storage_changes (workspace_id, at) WHERE workspace_id IS NOT NULL;

CREATE OR REPLACE FUNCTION storage_note_change(owner uuid, folder uuid, ws uuid DEFAULT NULL) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  IF owner IS NULL AND ws IS NULL THEN RETURN; END IF;
  INSERT INTO storage_changes (owner_user_id, folder_id, workspace_id) VALUES (owner, folder, ws);
EXCEPTION WHEN OTHERS THEN
  NULL; -- a change log must never fail the write it records
END $$;

CREATE OR REPLACE FUNCTION storage_changes_folders() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  BEGIN
    IF TG_OP IN ('INSERT', 'UPDATE') THEN
      PERFORM storage_note_change(NEW.owner_user_id, NEW.parent_id, NEW.workspace_id);
    END IF;
    IF TG_OP IN ('UPDATE', 'DELETE') THEN
      PERFORM storage_note_change(OLD.owner_user_id, OLD.parent_id, OLD.workspace_id);
    END IF;
  EXCEPTION WHEN OTHERS THEN NULL;
  END;
  RETURN NULL;
END $$;

CREATE OR REPLACE FUNCTION storage_changes_placement() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE owner uuid; ws uuid;
BEGIN
  BEGIN
    IF TG_OP IN ('INSERT', 'UPDATE') THEN
      SELECT owner_user_id, workspace_id INTO owner, ws FROM storage_folders WHERE id = NEW.folder_id;
      PERFORM storage_note_change(owner, NEW.folder_id, ws);
      PERFORM storage_note_change(owner, NULL, ws);
    END IF;
    IF TG_OP IN ('UPDATE', 'DELETE') THEN
      SELECT owner_user_id, workspace_id INTO owner, ws FROM storage_folders WHERE id = OLD.folder_id;
      PERFORM storage_note_change(owner, OLD.folder_id, ws);
      PERFORM storage_note_change(owner, NULL, ws);
    END IF;
  EXCEPTION WHEN OTHERS THEN NULL;
  END;
  RETURN NULL;
END $$;

CREATE OR REPLACE FUNCTION storage_changes_files() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  place uuid;
  new_ws uuid;
  old_ws uuid;
BEGIN
  BEGIN
    IF TG_OP = 'DELETE' THEN
      SELECT folder_id INTO place FROM storage_item_folders WHERE source = 'file' AND source_id = OLD.id;
      SELECT CASE WHEN w.workspace_type = 'personal' THEN NULL ELSE OLD.workspace_id END INTO old_ws
        FROM workspaces w WHERE w.id = OLD.workspace_id;
      PERFORM storage_note_change(COALESCE(OLD.owner_user_id, OLD.user_id, OLD.created_by_user_id), place, old_ws);
    ELSIF TG_OP = 'INSERT' THEN
      SELECT folder_id INTO place FROM storage_item_folders WHERE source = 'file' AND source_id = NEW.id;
      SELECT CASE WHEN w.workspace_type = 'personal' THEN NULL ELSE NEW.workspace_id END INTO new_ws
        FROM workspaces w WHERE w.id = NEW.workspace_id;
      PERFORM storage_note_change(COALESCE(NEW.owner_user_id, NEW.user_id, NEW.created_by_user_id), place, new_ws);
    ELSE
      SELECT folder_id INTO place FROM storage_item_folders WHERE source = 'file' AND source_id = NEW.id;
      SELECT CASE WHEN w.workspace_type = 'personal' THEN NULL ELSE NEW.workspace_id END INTO new_ws
        FROM workspaces w WHERE w.id = NEW.workspace_id;
      PERFORM storage_note_change(COALESCE(NEW.owner_user_id, NEW.user_id, NEW.created_by_user_id), place, new_ws);
      IF OLD.workspace_id IS DISTINCT FROM NEW.workspace_id THEN
        SELECT CASE WHEN w.workspace_type = 'personal' THEN NULL ELSE OLD.workspace_id END INTO old_ws
          FROM workspaces w WHERE w.id = OLD.workspace_id;
        PERFORM storage_note_change(COALESCE(OLD.owner_user_id, OLD.user_id, OLD.created_by_user_id), place, old_ws);
      END IF;
    END IF;
  EXCEPTION WHEN OTHERS THEN NULL;
  END;
  RETURN NULL;
END $$;

-- DOWN
-- Retained deliberately: removing workspace_id would drop live team-drive delta rows.
