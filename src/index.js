const express = require('express');
const fetch = require('node-fetch');

/**
 * Forgejo sidecar. Forgejo is a Gitea fork and speaks the same v1 REST API,
 * so the wire calls are identical. We keep this as a distinct sidecar (own
 * repo, own env vars, own port) rather than aliasing gitea-ai-connect so
 * that operators can point Master at "forgejo" as a first-class platform
 * and Forgejo-specific extensions can be added here later without breaking
 * the Gitea one.
 */
function baseUrl() {
  const u = process.env.FORGEJO_BASE_URL;
  if (!u) throw new Error('FORGEJO_BASE_URL not set');
  return u.replace(/\/$/, '');
}
function authHeader() {
  const t = process.env.FORGEJO_TOKEN;
  if (!t) throw new Error('FORGEJO_TOKEN not set');
  return `token ${t}`;
}
async function fj(path, opts = {}) {
  const res = await fetch(`${baseUrl()}/api/v1${path}`, {
    method: opts.method || 'GET',
    headers: {
      'Authorization': authHeader(),
      'Content-Type': 'application/json',
      'Accept': 'application/json',
      ...(opts.headers || {}),
    },
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  const text = await res.text();
  let json = null;
  try { json = text ? JSON.parse(text) : null; } catch (_e) {}
  if (!res.ok) {
    const err = new Error(json?.message || text || `Forgejo API ${res.status}`);
    err.statusCode = res.status;
    err.code = 'forgejo_error';
    throw err;
  }
  return json;
}

const tools = [
  {
    name: 'forgejo.getMe',
    description: 'Return the user bound to the current token.',
    input_schema: { type: 'object', properties: {} },
    required_scope: 'read',
    handler: async () => fj('/user'),
  },
  {
    name: 'forgejo.searchRepos',
    description: 'Search repositories.',
    input_schema: {
      type: 'object',
      properties: {
        q: { type: 'string' },
        uid: { type: 'integer' },
        owner_id: { type: 'integer' },
        sort: { type: 'string' },
        page: { type: 'integer' },
        limit: { type: 'integer' },
      },
    },
    required_scope: 'read',
    handler: async (p) => {
      const qs = new URLSearchParams();
      for (const k of ['q', 'sort']) if (p[k]) qs.set(k, p[k]);
      for (const k of ['uid', 'owner_id', 'page', 'limit']) if (p[k] !== undefined) qs.set(k, String(p[k]));
      const q = qs.toString();
      return fj(`/repos/search${q ? '?' + q : ''}`);
    },
  },
  {
    name: 'forgejo.getRepo',
    description: 'Fetch a repo by owner + name.',
    input_schema: {
      type: 'object', required: ['owner', 'repo'],
      properties: { owner: { type: 'string' }, repo: { type: 'string' } },
    },
    required_scope: 'read',
    handler: async (p) => fj(`/repos/${encodeURIComponent(p.owner)}/${encodeURIComponent(p.repo)}`),
  },
  {
    name: 'forgejo.getBranches',
    description: 'List branches.',
    input_schema: {
      type: 'object', required: ['owner', 'repo'],
      properties: { owner: { type: 'string' }, repo: { type: 'string' } },
    },
    required_scope: 'read',
    handler: async (p) => fj(`/repos/${encodeURIComponent(p.owner)}/${encodeURIComponent(p.repo)}/branches`),
  },
  {
    name: 'forgejo.getCommits',
    description: 'List commits on a branch.',
    input_schema: {
      type: 'object', required: ['owner', 'repo'],
      properties: {
        owner: { type: 'string' }, repo: { type: 'string' },
        sha: { type: 'string' }, page: { type: 'integer' }, limit: { type: 'integer' },
      },
    },
    required_scope: 'read',
    handler: async (p) => {
      const qs = new URLSearchParams();
      if (p.sha) qs.set('sha', p.sha);
      if (p.page) qs.set('page', String(p.page));
      if (p.limit) qs.set('limit', String(p.limit));
      const q = qs.toString();
      return fj(`/repos/${encodeURIComponent(p.owner)}/${encodeURIComponent(p.repo)}/commits${q ? '?' + q : ''}`);
    },
  },
  {
    name: 'forgejo.getIssues',
    description: 'List issues.',
    input_schema: {
      type: 'object', required: ['owner', 'repo'],
      properties: {
        owner: { type: 'string' }, repo: { type: 'string' },
        state: { type: 'string' }, labels: { type: 'string' }, type: { type: 'string' },
        page: { type: 'integer' }, limit: { type: 'integer' },
      },
    },
    required_scope: 'read',
    handler: async (p) => {
      const qs = new URLSearchParams();
      for (const k of ['state', 'labels', 'type']) if (p[k]) qs.set(k, p[k]);
      for (const k of ['page', 'limit']) if (p[k]) qs.set(k, String(p[k]));
      const q = qs.toString();
      return fj(`/repos/${encodeURIComponent(p.owner)}/${encodeURIComponent(p.repo)}/issues${q ? '?' + q : ''}`);
    },
  },
  {
    name: 'forgejo.getIssue',
    description: 'Fetch one issue.',
    input_schema: {
      type: 'object', required: ['owner', 'repo', 'index'],
      properties: { owner: { type: 'string' }, repo: { type: 'string' }, index: { type: 'integer' } },
    },
    required_scope: 'read',
    handler: async (p) => fj(`/repos/${encodeURIComponent(p.owner)}/${encodeURIComponent(p.repo)}/issues/${p.index}`),
  },
  {
    name: 'forgejo.getPullRequests',
    description: 'List PRs.',
    input_schema: {
      type: 'object', required: ['owner', 'repo'],
      properties: {
        owner: { type: 'string' }, repo: { type: 'string' },
        state: { type: 'string' }, sort: { type: 'string' },
        page: { type: 'integer' }, limit: { type: 'integer' },
      },
    },
    required_scope: 'read',
    handler: async (p) => {
      const qs = new URLSearchParams();
      for (const k of ['state', 'sort']) if (p[k]) qs.set(k, p[k]);
      for (const k of ['page', 'limit']) if (p[k]) qs.set(k, String(p[k]));
      const q = qs.toString();
      return fj(`/repos/${encodeURIComponent(p.owner)}/${encodeURIComponent(p.repo)}/pulls${q ? '?' + q : ''}`);
    },
  },
  {
    name: 'forgejo.getReleases',
    description: 'List releases.',
    input_schema: {
      type: 'object', required: ['owner', 'repo'],
      properties: {
        owner: { type: 'string' }, repo: { type: 'string' },
        page: { type: 'integer' }, limit: { type: 'integer' },
      },
    },
    required_scope: 'read',
    handler: async (p) => {
      const qs = new URLSearchParams();
      if (p.page) qs.set('page', String(p.page));
      if (p.limit) qs.set('limit', String(p.limit));
      const q = qs.toString();
      return fj(`/repos/${encodeURIComponent(p.owner)}/${encodeURIComponent(p.repo)}/releases${q ? '?' + q : ''}`);
    },
  },
  {
    name: 'forgejo.getFileContents',
    description: 'Read file at a path (base64 content).',
    input_schema: {
      type: 'object', required: ['owner', 'repo', 'path'],
      properties: {
        owner: { type: 'string' }, repo: { type: 'string' },
        path: { type: 'string' }, ref: { type: 'string' },
      },
    },
    required_scope: 'read',
    handler: async (p) => {
      const q = p.ref ? `?ref=${encodeURIComponent(p.ref)}` : '';
      return fj(`/repos/${encodeURIComponent(p.owner)}/${encodeURIComponent(p.repo)}/contents/${encodeURIComponent(p.path)}${q}`);
    },
  },
];

function loadPro() {
  try {
    const Pro = require('forgejo-ai-connect-pro');
    return typeof Pro === 'function' ? Pro({ fj }) : (Array.isArray(Pro) ? Pro : []);
  } catch (_e) { return []; }
}
function buildManifest(all) {
  return {
    protocol: 'servio/1.0',
    plugin: { slug: 'forgejo-ai-connect', name: 'Forgejo AI Connect', version: require('../package.json').version },
    tools: all.map(t => ({ name: t.name, description: t.description, input_schema: t.input_schema, required_scope: t.required_scope })),
  };
}
function createApp() {
  const app = express();
  app.use(express.json({ limit: '10mb' }));
  const all = [...tools, ...loadPro()];
  const byName = Object.fromEntries(all.map(t => [t.name, t]));
  app.get('/api/aiconnect-manifest', (req, res) => res.json(buildManifest(all)));
  app.post('/api/aiconnect-tools/:name', async (req, res) => {
    const t = byName[req.params.name];
    if (!t) return res.status(404).json({ success: false, code: 'not_found', error: 'Tool not found' });
    try { res.json({ success: true, data: await t.handler(req.body || {}) }); }
    catch (err) { res.status(err.statusCode || 500).json({ success: false, code: err.code || 'error', error: err.message }); }
  });
  app.get('/health', (req, res) => res.json({ ok: true, tools: all.length }));
  return app;
}
if (require.main === module) {
  const port = Number(process.env.PORT || 3104);
  createApp().listen(port, '0.0.0.0', () => console.log(`Forgejo AI Connect on ${port}`));
}
module.exports = { createApp, fj, tools };
