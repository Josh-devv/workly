CREATE TABLE IF NOT EXISTS video_deliverables (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id uuid NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    title text NOT NULL,
    description text NOT NULL DEFAULT '',
    production_stage text NOT NULL DEFAULT 'brief'
        CHECK (production_stage IN (
            'brief', 'editing', 'internal-review', 'client-review',
            'revisions', 'approved', 'delivered'
        )),
    editor_user_id uuid NULL,
    due_date date NULL,
    client_visible boolean NOT NULL DEFAULT false,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    delivered_at timestamptz NULL
);

CREATE INDEX IF NOT EXISTS ix_video_deliverables_project_id
    ON video_deliverables(project_id);

CREATE TABLE IF NOT EXISTS video_revisions (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    deliverable_id uuid NOT NULL REFERENCES video_deliverables(id) ON DELETE CASCADE,
    revision_number integer NOT NULL CHECK (revision_number > 0),
    media_url text NULL,
    drive_file_id text NULL,
    frameio_file_id text NULL,
    client_visible boolean NOT NULL DEFAULT false,
    notes text NOT NULL DEFAULT '',
    submitted_by uuid NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT uq_video_revision_number UNIQUE (deliverable_id, revision_number)
);

CREATE TABLE IF NOT EXISTS video_reviews (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    revision_id uuid NOT NULL REFERENCES video_revisions(id) ON DELETE CASCADE,
    client_user_id uuid NOT NULL,
    decision text NOT NULL CHECK (decision IN ('approved', 'changes-requested')),
    feedback text NOT NULL DEFAULT '',
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS ix_video_reviews_revision_created
    ON video_reviews(revision_id, created_at);

CREATE TABLE IF NOT EXISTS video_comments (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    deliverable_id uuid NOT NULL REFERENCES video_deliverables(id) ON DELETE CASCADE,
    revision_id uuid NULL REFERENCES video_revisions(id) ON DELETE SET NULL,
    author_user_id uuid NOT NULL,
    body text NOT NULL,
    timecode_seconds integer NULL CHECK (timecode_seconds IS NULL OR timecode_seconds >= 0),
    visibility text NOT NULL DEFAULT 'internal'
        CHECK (visibility IN ('internal', 'client')),
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS ix_video_comments_deliverable_created
    ON video_comments(deliverable_id, created_at);

CREATE TABLE IF NOT EXISTS client_portal_users (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    client_id uuid NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
    user_id uuid NOT NULL,
    email text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT uq_client_portal_user UNIQUE (client_id, user_id)
);

CREATE INDEX IF NOT EXISTS ix_client_portal_users_user_id
    ON client_portal_users(user_id);

CREATE TABLE IF NOT EXISTS client_invitations (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    client_id uuid NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
    organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    email text NOT NULL,
    token_hash text NOT NULL UNIQUE,
    invited_by uuid NOT NULL,
    expires_at timestamptz NOT NULL,
    accepted_at timestamptz NULL,
    accepted_by uuid NULL,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS ix_client_invitations_client_email
    ON client_invitations(client_id, email);

CREATE TABLE IF NOT EXISTS media_provider_connections (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    provider text NOT NULL CHECK (provider IN ('google-drive', 'frame-io')),
    connected_by uuid NOT NULL,
    external_account_id text NOT NULL,
    external_account_name text NOT NULL,
    external_email text NULL,
    encrypted_refresh_token text NOT NULL,
    encrypted_access_token text NOT NULL,
    access_token_expires_at timestamptz NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT uq_media_provider_org UNIQUE (organization_id, provider)
);

CREATE TABLE IF NOT EXISTS provider_oauth_states (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    state_hash text NOT NULL UNIQUE,
    organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    user_id uuid NOT NULL,
    provider text NOT NULL CHECK (provider IN ('google-drive', 'frame-io')),
    expires_at timestamptz NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS ix_provider_oauth_states_expires
    ON provider_oauth_states(expires_at);
