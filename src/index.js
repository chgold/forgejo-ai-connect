'use strict';
/**
 * Forgejo AI Connect — Servio sidecar for Forgejo 17.x (REST /api/v1).
 *
 * 2.0.0 is a rewrite (Deep Research round for forgejo-ai-connect, 2026-12-24). 1.x had no inbound auth (anyone who reached the port could
 * call tools with the service token), listened on 0.0.0.0, and put owner / repo / ids into the upstream path unchecked —
 * owner "../admin" reached other API paths with the service account. Now:
 *   - inbound: OAuth 2 + PKCE, scope check, per-user rate limit, 127.0.0.1 bind (servio-sidecar-kit, vendored in src/lib);
 *   - upstream: src/services/forgejoApi.js — every path segment validated + encoded, final URL re-checked, timeouts, size caps;
 *   - core = 99 READ tools (src/tools.js). Write / delete / admin tools are planned for forgejo-ai-connect-pro.
 *   - no capability-dependent tool: Forgejo 17.0.5 has no code-search, projects or workflow-list route, so those tools are not offered.
 * Run: FORGEJO_URL=… FORGEJO_TOKEN=… SERVIO_PUBLIC_URL=https://… SERVIO_USERS_FILE=… node src/index.js
 *      (listens on 127.0.0.1:${PORT:-3420})
 */
const express = require('express');
const { createServio, listen } = require('./lib/servio-sidecar-kit');
const { createClient } = require('./services/forgejoApi');
const { tools } = require('./tools');

const PORT = 3420;

function createApp(opts = {}) {
  const api = opts.api || createClient(opts.upstreamEnv || process.env);
  const list = tools(api);
  const servio = createServio({
    slug: 'forgejo-ai-connect',
    name: 'Forgejo AI Connect',
    version: require('../package.json').version,
    description: 'Forgejo (repositories, code, issues, pull requests, CI runs, releases, wiki, packages, teams) as read-only Servio tools',
    tools: list,
    port: PORT,
    env: opts.env,
    dataDir: opts.dataDir,
    users: opts.users,
    clients: opts.clients,
    execute: async (tool, params) => tool.handler(params || {}),
  });
  return servio.mount(express(), express);
}

if (require.main === module) {
  listen(createApp(), { port: Number(process.env.PORT || PORT), label: 'Forgejo AI Connect' });
}

module.exports = { createApp };
