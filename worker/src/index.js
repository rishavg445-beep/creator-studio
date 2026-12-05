const json = (body, status = 200, headers = {}) => new Response(JSON.stringify(body), {
  status,
  headers: { 'content-type': 'application/json; charset=utf-8', ...headers }
});

function corsHeaders(origin, env) {
  const allowed = env.ALLOWED_ORIGIN || 'https://rishavg445-beep.github.io';
  if (!origin || origin !== allowed) return {};
  return {
    'access-control-allow-origin': allowed,
    'access-control-allow-methods': 'GET,POST,DELETE,OPTIONS',
    'access-control-allow-headers': 'Content-Type,Authorization',
    'access-control-max-age': '86400',
    'vary': 'Origin'
  };
}

function authorized(request, env) {
  const expected = env.APP_ACCESS_TOKEN;
  const supplied = (request.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  return Boolean(expected && supplied && supplied === expected);
}

async function proxyShotstack(path, init, env, cors) {
  const stage = env.SHOTSTACK_ENV === 'v1' ? 'v1' : 'stage';
  const url = `https://api.shotstack.io/${path.replace('{stage}', stage)}`;
  const response = await fetch(url, {
    ...init,
    headers: {
      accept: 'application/json',
      'x-api-key': env.SHOTSTACK_API_KEY,
      ...(init?.headers || {})
    }
  });
  const body = await response.text();
  return new Response(body, {
    status: response.status,
    headers: { ...cors, 'content-type': response.headers.get('content-type') || 'application/json' }
  });
}

function validEdit(edit) {
  if (!edit || typeof edit !== 'object' || !edit.timeline || !Array.isArray(edit.timeline.tracks)) return false;
  const clips = edit.timeline.tracks.flatMap(track => Array.isArray(track.clips) ? track.clips : []);
  if (!clips.length || clips.length > 80) return false;
  return clips.every(clip => {
    if (!clip || !clip.asset || typeof clip.start !== 'number' || typeof clip.length !== 'number' || clip.start < 0 || clip.length <= 0) return false;
    if (clip.asset.type === 'html') return typeof clip.asset.html === 'string' && clip.asset.html.length < 12000;
    return typeof clip.asset.src === 'string' && clip.asset.src.startsWith('https://');
  });
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get('origin');
    const cors = corsHeaders(origin, env);
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    if (origin && Object.keys(cors).length === 0) return json({ error: 'Origin not allowed' }, 403);
    const url = new URL(request.url);
    if (url.pathname === '/health' && request.method === 'GET') return json({ ok: true, service: 'creator-studio-render-gateway' }, 200, cors);
    if (!authorized(request, env)) return json({ error: 'Unauthorized. Configure the app access token.' }, 401, cors);
    if (!env.SHOTSTACK_API_KEY) return json({ error: 'SHOTSTACK_API_KEY is not configured on the server.' }, 503, cors);

    if (url.pathname === '/api/ingest/upload' && request.method === 'POST') {
      const body = await request.text();
      if (body.length > 2000) return json({ error: 'Upload metadata is too large.' }, 413, cors);
      return proxyShotstack('ingest/{stage}/upload', { method: 'POST', body: body || '{}', headers: { 'content-type': 'application/json' } }, env, cors);
    }

    const sourceMatch = url.pathname.match(/^\/api\/ingest\/sources\/([a-zA-Z0-9-]+)$/);
    if (sourceMatch && ['GET', 'DELETE'].includes(request.method)) {
      return proxyShotstack(`ingest/{stage}/sources/${encodeURIComponent(sourceMatch[1])}`, { method: request.method }, env, cors);
    }

    if (url.pathname === '/api/render' && request.method === 'POST') {
      const length = Number(request.headers.get('content-length') || 0);
      if (length > 500000) return json({ error: 'Render manifest is too large.' }, 413, cors);
      let edit;
      try { edit = await request.json(); } catch { return json({ error: 'Expected a JSON edit manifest.' }, 400, cors); }
      if (!validEdit(edit)) return json({ error: 'Invalid edit manifest. Check clips, durations and HTTPS asset URLs.' }, 400, cors);
      return proxyShotstack('edit/{stage}/render', { method: 'POST', body: JSON.stringify(edit), headers: { 'content-type': 'application/json' } }, env, cors);
    }

    const renderMatch = url.pathname.match(/^\/api\/render\/([a-zA-Z0-9-]+)$/);
    if (renderMatch && request.method === 'GET') {
      return proxyShotstack(`edit/{stage}/render/${encodeURIComponent(renderMatch[1])}`, { method: 'GET' }, env, cors);
    }
    return json({ error: 'Not found' }, 404, cors);
  }
};