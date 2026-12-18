CREATE TABLE IF NOT EXISTS notifications (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    user_id uuid NOT NULL,
    type text NOT NULL,
    title text NOT NULL,
    body text NOT NULL,
    resource_type text NOT NULL,
    resource_id uuid NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    read_at timestamptz NULL
);

CREATE INDEX IF NOT EXISTS ix_notifications_user_created
    ON notifications(user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS ix_notifications_user_unread
    ON notifications(user_id, read_at)
    WHERE read_at IS NULL;

UPDATE video_revisions
SET client_visible = false
WHERE deliverable_id IN (
    SELECT id
    FROM video_deliverables
    WHERE production_stage = 'client-review'
);

UPDATE video_deliverables
SET production_stage = 'internal-review',
    client_visible = false,
    updated_at = now()
WHERE production_stage = 'client-review';
