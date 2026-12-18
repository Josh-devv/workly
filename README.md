# Workly

Workly is a lightweight CRM for managing clients, projects, tasks, production, and team collaboration in one workspace.

## Stack

- Next.js and React
- TypeScript
- Tailwind CSS
- Supabase authentication and the Workly C# API

## Features

- Organization workspaces with owner, admin, and member roles
- Client and project management
- Task assignment, status tracking, editing, and deletion
- Invitation links with email verification and expiration
- Responsive dashboard with mobile navigation
- Video-production pipeline with editor assignment, deadlines, revision history,
  internal discussion, and owner/admin approval
- In-app notifications for task assignments, task status changes, and production
  review activity, with automatic refresh
- Persistent, invite-only client portal for agency-published project updates;
  client video review is currently paused
- Interactive, read-only agency walkthrough with fictional owner, admin, team,
  and client personas
- In-app deadline and editor-workload summaries

## Environment

Set `WORKLY_API_URL` to the C# API base URL (without an `/api` suffix). The
included `.env.example` points to the deployed API; copy that value into
`.env.local` for local frontend development, or use your local API URL when
running the API locally. Configure the same variable in the frontend's
deployment environment.

`WORKLY_API_URL` is server-side configuration and must not be renamed to a
`NEXT_PUBLIC_` variable. Client requests to the API are made by the Next.js
server with the signed-in user's Supabase access token. Continue to configure
`NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` as required by
the Supabase authentication setup.

Client, project, task, organization, membership, and invitation data requests
are sent server-side to the authenticated Workly API. Supabase remains the
identity provider; the API validates each user's access token and applies
organization membership and write permissions.

## Video production workflow

Existing projects act as campaigns. The production board is available at
`/dashboard/production`; clients use `/portal` after accepting a client-specific
invitation. After signing in again, clients with an accepted invitation return
to `/portal` without needing to create an organization. Editors add revisions
and submit them for internal review. Owners and admins can approve a cut or
request changes; requested changes return to editing, and approved work can be
marked delivered. The review discussion and revision notes are visible to the
team. Client video review is paused; clients only see project updates explicitly
published by an owner or admin. Invitation tokens are stored as hashes and
expire after seven days. The invite screen returns a link for the workspace
owner to share; it does not send email.

## Agency demo

Visit `/demo` for a read-only walkthrough using fictional sample personas and
records. The demo has no login, makes no database changes, and sends no
notifications. It shows the current access model and calls out that the
Time Tracking page currently tracks task deadlines/statuses rather than logged
hours.

The backend database is managed outside EF migrations in the current setup.
Before deploying the workflow, run these SQL scripts in order against the
Workly PostgreSQL database (for example, in the Supabase SQL Editor):

[`Workly.Api/Data/Migrations/001_video_workflow.sql`](./Workly.Api/Data/Migrations/001_video_workflow.sql)
and
[`Workly.Api/Data/Migrations/002_client_project_updates.sql`](./Workly.Api/Data/Migrations/002_client_project_updates.sql)
and
[`Workly.Api/Data/Migrations/003_notifications.sql`](./Workly.Api/Data/Migrations/003_notifications.sql).
If migrations 001 and 002 have already been applied, run only migration 003.
It creates the notification table and moves any deliverables still in
`client-review` to `internal-review`, disabling their client visibility without
deleting revision or review history. Run these scripts only against the Workly
database.

Workspace owners and admins can connect Google Drive and Frame.io from
`/dashboard/integrations`. Revisions can attach Drive files through the Google
Picker or browse Frame.io projects and folders. Provider credentials are not
stored in this repository. Configure these values on the API host:

- `Integrations:FrontendUrl` and a base64-encoded 32-byte
  `Integrations:TokenEncryptionKey`
- `Integrations:Google:ClientId`, `ClientSecret`, and `RedirectUri`, plus
  `PickerApiKey` and `ProjectNumber` for the Google Picker
- `Integrations:FrameIo:ClientId`, `ClientSecret`, and `RedirectUri`

Set each provider's OAuth callback URL to
`https://<api-host>/api/provider-connections/google-drive/callback` or
`https://<api-host>/api/provider-connections/frame-io/callback`, respectively.
OAuth and asset browsing still need end-to-end verification with configured
provider credentials. Frame.io connections currently require an Adobe login
with access to exactly one Frame.io account; Workly rejects ambiguous
multi-account connections rather than silently selecting the wrong account.
Disconnecting deletes Workly's saved tokens but does not revoke the provider's
authorization grant; revoke it through the provider account settings if needed.
The provider research note records Google Drive and Frame.io authentication,
scope, revocation, and review constraints:
[`docs/integrations/media-provider-research.md`](./docs/integrations/media-provider-research.md).
