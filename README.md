# Forgejo AI Connect 2.0.0

Goldnat **Servio sidecar** for a whole **Forgejo** server (live-verified on Forgejo 17.0.5, REST `/api/v1`).
97 **read-only** tools: repositories, files, git tree / blobs / refs, commits + diffs, compare, CI statuses, issues (comments,
timeline, reactions, attachments, dependencies, tracked time, templates, pins), pull requests (files, commits, reviews, inline
comments, diff / patch), releases + assets, wiki, packages, notifications, Forgejo Actions (runs, tasks, jobs, logs,
artifacts, runners, secret *names*, variables), teams, collaborators, webhooks, branch protection, deploy keys, push mirrors.
Write / delete / admin tools belong to `forgejo-ai-connect-pro` (separate package, user confirmation there).

Not offered because Forgejo 17.0.5 has no such route (live 404 and the server's swagger): code search, project boards,
a workflow-definition list, a package-versions list.

## Security
- Inbound: OAuth 2 + PKCE (S256), per-tool scope check, per-user rate limit, RFC 7009 revocation — `servio-sidecar-kit` 1.2.0
  (vendored in `src/lib`, do not edit). Binds `127.0.0.1` unless `SERVIO_BIND_HOST` is set — put a TLS reverse proxy in front.
- Upstream paths: every owner / repo / number / SHA / ref / file path / name is validated by kind and encoded per segment;
  the final URL is re-parsed and must equal the path that was built (fixes the 1.x path injection, where `owner="../admin"`
  reached other API paths with the service token). `..`, `%2e%2e`, `..%2f`, backslashes and control characters → 422.
- Only GET requests, 20 s timeout, size caps (JSON 16 MB, diffs / logs 1 MB returned, downloads 2 MB inline — larger → link).
  Downloads follow only Forgejo's own same-origin attachment route; no agent-supplied URL is ever fetched.
- Never returned: webhook secrets and authorization headers, Actions secret values, credentials inside URLs (`user:pass@`), tokens.
- A private repository of another user answers "not found", like the Forgejo web UI.

## Service account (least privilege)
Create a dedicated **non-admin** Forgejo user (never the site admin) and an access token with **read scopes only**:
`read:repository, read:issue, read:user, read:organization, read:notification, read:package, read:misc`
(without `read:package` / `read:notification` those tools answer 403).
The tools see exactly what this user sees in the Forgejo UI (private repos only through its teams / collaborations).
Webhooks, deploy keys, push mirrors, branch protection and Actions secrets / variables / runners are visible in Forgejo only to
repository / organization admins — give the account that role on the repos where those tools are wanted, or leave them 403.
Forgejo Actions must be enabled on the server for the Actions tools to answer.

## Run
```
FORGEJO_URL=https://git.example.com FORGEJO_TOKEN=… \
SERVIO_PUBLIC_URL=https://ai.example.com SERVIO_USERS_FILE=/etc/servio/users.json \
node src/index.js            # 127.0.0.1:3420 (PORT to change)
```
Users who may connect an agent: see the kit README (`SERVIO_ADMIN_USER` + `SERVIO_ADMIN_PASSWORD_HASH`, or `SERVIO_USERS_FILE`).
For goldnat: `SERVIO_CLIENTS_FILE` with `https://goldnat.ai/oauth/callback` for client `goldnat`, and
`SERVIO_MANIFEST_REDIRECT_URI=https://goldnat.ai/oauth/callback`.

## Tests
`npm test` (unit, fake Forgejo). Live QA: `/workspace/platforms/sidecar-instances/qa/plans/forgejo.js` + `forgejo-admin.js`
against Forgejo 17.0.5 — 161/161 + 33/33 on 2026-12-24.
