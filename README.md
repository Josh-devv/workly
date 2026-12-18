# Workly

Workly is a lightweight CRM for managing clients, projects, tasks, invoices, and team collaboration in one workspace.

## Stack

- Next.js and React
- TypeScript
- Tailwind CSS
- Supabase authentication and the Workly C# API

## Features

- Organization workspaces with owner and member roles
- Client and project management
- Task assignment, status tracking, editing, and deletion
- Invitation links with email verification and expiration
- Responsive dashboard with mobile navigation
- Video-production pipeline with editor assignment, deadlines, revision history,
  client-visible feedback, and approvals
- Persistent, invite-only client portal with project updates, video reviews, and
  time-coded comments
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
to `/portal` without needing to create an organization. Only project updates
explicitly published by an owner or admin and deliverables submitted for client
review (or subsequently approved/delivered) are exposed in the portal; internal
tasks and notes remain private. Invitation tokens are stored as hashes and
expire after seven days. The current invite screen returns a link for the
workspace owner to share; it does not send email.

The backend database is managed outside EF migrations in the current setup.
Before deploying the workflow, run these additive SQL scripts in order
against the Workly PostgreSQL database (for example, in the Supabase SQL
Editor):

[`Workly.Api/Data/Migrations/001_video_workflow.sql`](./Workly.Api/Data/Migrations/001_video_workflow.sql)
and
[`Workly.Api/Data/Migrations/002_client_project_updates.sql`](./Workly.Api/Data/Migrations/002_client_project_updates.sql).
If migration 001 has already been applied, run only migration 002. Both scripts
are additive and use `IF NOT EXISTS`; do not run them against an unrelated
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
