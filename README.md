# Forgejo AI Connect

Sidecar exposing Forgejo REST v1 as Servio-Protocol tools. Forgejo is API-compatible with Gitea; this sidecar is a first-class Forgejo variant with its own env vars, port, and namespace so operators can register Forgejo as a distinct platform in Master.

## Free
- `forgejo.getMe`, `searchRepos`, `getRepo`, `getBranches`, `getCommits`
- `forgejo.getIssues`, `getIssue`
- `forgejo.getPullRequests`, `getReleases`, `getFileContents`

## Pro (`forgejo-ai-connect-pro`)
- `forgejo_pro.createIssue`, `closeIssue`, `commentOnIssue`
- `forgejo_pro.createPullRequest`, `mergePullRequest` (admin)
- `forgejo_pro.createRelease`, `createRepo`, `deleteRepo` (admin), `createFile`

## Config
```
FORGEJO_BASE_URL=https://git.example.com
FORGEJO_TOKEN=<from Settings → Applications → Manage Access Tokens>
PORT=3104
```

## Run
```
npm install && npm start
```
