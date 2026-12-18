# Media provider integration research

Research checked on 2026-12-17 against the providers' official documentation.

## Frame.io

- New Frame.io integrations use the V4 REST API and Adobe Identity Management
  Service (IMS). A server-side Workly integration should use an OAuth Web App
  credential, keep its client secret on the server, and store user refresh
  tokens securely. User access tokens are short-lived (typically one hour);
  `offline_access` is needed to receive a refresh token.
- The API provides resources for projects, files, version stacks, shares,
  comments, and webhooks, which map to campaign media, revisions, client
  review, and asynchronous updates. Responses use cursor pagination; clients
  should follow the opaque `links.next` URL rather than construct cursors.
- Frame.io V4 is not interchangeable with the legacy API. Existing legacy
  developer tokens are transitional, and legacy accounts may need to switch
  to Adobe authentication or use Adobe Admin Console-managed credentials.
- The V4 `GET /accounts` endpoint lists every account available to the current
  user and is cursor-paginated. Workly currently requires exactly one available
  account; it rejects multiple accounts instead of silently binding a workspace
  to the first result.
- Frame.io's TypeScript SDK documents `auth.revoke()` as best-effort revocation
  of both access and refresh tokens. Workly does not use that SDK and currently
  only deletes its locally encrypted tokens when disconnecting, so users must
  revoke the app's grant separately in Adobe/Frame.io account settings.

Sources:

- [Frame.io authentication overview](https://developer.frame.io/platform/v4/docs/guides/authentication/overview.md)
- [Frame.io getting started and API conventions](https://developer.frame.io/platform/v4/docs/getting-started.md)
- [Frame.io list accounts API](https://developer.frame.io/platform/v4/api-reference/accounts/index.md)
- [Frame.io TypeScript SDK authentication and revocation](https://developer.frame.io/platform/v4/docs/guides/authentication/typescript-sdk.md)
- [Frame.io V4 API reference index](https://developer.frame.io/platform/v4/llms.txt)

## Google Drive

- Use Google's server-side OAuth flow for user-owned Drive content. OAuth
  client secrets must remain outside source control, the callback URI must be
  registered in Google Cloud, and scopes should be requested incrementally and
  as narrowly as possible.
- `drive.file` is the preferred non-sensitive scope for files explicitly
  created, opened, or selected by the user through Google Picker. Broad scopes
  such as `drive` and `drive.readonly` are restricted and may require
  verification and a security assessment when restricted data is stored or
  transmitted by the app. A user-selected-file workflow avoids requesting
  unnecessary access to the user's entire Drive.
- Google documents token revocation at `https://oauth2.googleapis.com/revoke`.
  Workly currently does not call it on disconnect; it removes its local token
  record only.
- Drive's Changes collection supports incremental synchronization: persist a
  start-page token, call `changes.list`, and advance the token as updates are
  processed. Do not rely on short-lived thumbnail URLs as durable media links.

Sources:

- [Google OAuth 2.0 for web-server applications](https://developers.google.com/identity/protocols/oauth2/web-server)
- [Google OAuth token revocation](https://developers.google.com/identity/protocols/oauth2/web-server#tokenrevoke)
- [Choose Google Drive API scopes](https://developers.google.com/workspace/drive/api/guides/api-specific-auth)
- [Google Picker overview](https://developers.google.com/workspace/drive/picker/guides/overview)
- [Track Drive changes](https://developers.google.com/workspace/drive/api/guides/manage-changes)
- [Google Drive File resource](https://developers.google.com/workspace/drive/api/reference/rest/v3/files)

## Implementation constraints

- OAuth client IDs, client secrets, callback URLs, and token-encryption keys
  belong in the hosting provider's secret configuration, not in the repository
  or chat.
- The app should store provider references and durable file IDs, not assume a
  provider's temporary preview or thumbnail URL is permanent.
- External integrations cannot be exercised end-to-end until their OAuth apps
  are configured and approved where required. The core production workflow
  should remain usable without either provider connected.
