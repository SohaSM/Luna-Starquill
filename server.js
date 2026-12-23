const http = require('node:http'), fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const { Pool } = require('pg');

const { DATABASE_URL, SESSION_SECRET, ADMIN_PASSWORD = '', PORT = 3000 } = process.env;
if (!DATABASE_URL || !SESSION_SECRET) throw new Error('DATABASE_URL and SESSION_SECRET must be set');
const canSignIn = ADMIN_PASSWORD.length >= 12;
if (!canSignIn) console.error('ADMIN_PASSWORD needs at least 12 characters. Admin sign in is off.');

const pool = new Pool({ connectionString: DATABASE_URL, connectionTimeoutMillis: 10000 });
pool.on('error', e => console.error('Database connection lost:', e.message));
let ready;
const query = async (sql, values) => {
  ready ??= pool.query(`create table if not exists messages (
    id bigint generated always as identity primary key,
    created_at timestamptz not null default now(),
    name text not null,
    body text not null,
    is_read boolean not null default false)`).catch(e => { ready = undefined; throw e });
  await ready;
  return (await pool.query(sql, values)).rows;
};

// Only these files are public. Nothing else in the repository is served.
const page = f => fs.readFileSync(path.join(__dirname, f));
const pages = { '/': page('index.html'), '/admin.html': page('admin.html') };
pages['/index.html'] = pages['/'];

// The animated backgrounds app.
const assets = {};
for (const [name, type] of [
  ['app.html', 'text/html; charset=utf-8'], ['app.js', 'text/javascript; charset=utf-8'], ['scenes.js', 'text/javascript; charset=utf-8'],
  ['app.webmanifest', 'application/manifest+json'], ['icons/icon180.png', 'image/png'], ['icons/icon192.png', 'image/png'], ['icons/icon512.png', 'image/png'],
]) assets['/backgrounds/' + (name === 'app.html' ? '' : name)] = { type, body: page('google-backgrounds/' + name) };

// The sign-in cookie is an expiry time plus a signature. Changing the password signs everyone out.
const HOURS = 12;
const sha = s => crypto.createHash('sha256').update(s).digest();
const same = (a, b) => crypto.timingSafeEqual(sha(a), sha(b));
const sign = s => crypto.createHmac('sha256', SESSION_SECRET + '\n' + ADMIN_PASSWORD).update(s).digest('base64url');
const cookie = (value, age) => `admin=${value}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${age}`;
const signedIn = req => {
  const [, expires, sig] = /(?:^|;\s*)admin=(\d+)\.([\w-]+)/.exec(req.headers.cookie || '') || [];
  return canSignIn && !!sig && same(sig, sign(expires)) && Number(expires) > Date.now();
};

// Limits for the whole site, so nobody can flood the database or keep guessing the password.
const limiter = (max, ms) => { let n = 0, reset = 0; return { full: () => { if (Date.now() > reset) { n = 0; reset = Date.now() + ms } return n >= max }, add: () => n++ } };
const sends = limiter(100, 3600e3), badLogins = limiter(100, 900e3);

const stop = (status, message) => Object.assign(new Error(message), { status });
const readJson = async req => {
  if (!/^application\/json\b/.test(req.headers['content-type'] || '')) throw stop(415, 'Send JSON');
  const parts = []; let size = 0;
  for await (const c of req) { if ((size += c.length) > 16384) throw stop(413, 'Too long'); parts.push(c) }
  let v; try { v = JSON.parse(Buffer.concat(parts)) } catch { throw stop(400, 'Bad JSON') }
  if (!v || typeof v !== 'object') throw stop(400, 'Bad JSON');
  return v;
};
const text = (v, max) => { if (typeof v !== 'string') throw stop(400, 'Text expected'); v = v.replaceAll('\0', '').trim(); if (v.length > max) throw stop(400, 'Too long'); return v };

const api = async (req, url) => {
  const route = req.method + ' ' + url.pathname;
  if (route === 'POST /api/messages') {
    const b = await readJson(req), name = text(b.name, 40), body = text(b.body, 1500);
    if (!body) throw stop(400, 'Empty message');
    if (sends.full()) throw stop(429, 'Too many messages');
    sends.add();
    await query('insert into messages (name, body) values ($1, $2)', [name, body]);
    return { status: 201, data: {} };
  }
  if (route === 'POST /api/login') {
    const { password } = await readJson(req);
    if (!canSignIn) throw stop(503, 'Sign in is off');
    if (badLogins.full()) throw stop(429, 'Too many tries');
    if (typeof password !== 'string' || !same(password, ADMIN_PASSWORD)) { badLogins.add(); throw stop(401, 'Wrong password') }
    const expires = String(Date.now() + HOURS * 3600e3);
    return { data: {}, cookie: cookie(expires + '.' + sign(expires), HOURS * 3600) };
  }
  if (route === 'POST /api/logout') return { data: {}, cookie: cookie('', 0) };

  if (!signedIn(req)) throw stop(401, 'Sign in first');
  if (route === 'GET /api/messages') {
    const before = url.searchParams.get('before');
    if (before !== null && !/^\d{1,18}$/.test(before)) throw stop(400, 'Bad id');
    return { data: await query('select * from messages where $1::bigint is null or id < $1 order by id desc limit 100', [before]) };
  }
  const id = /^\/api\/messages\/(\d{1,18})$/.exec(url.pathname)?.[1];
  let rows;
  if (id && req.method === 'PATCH') {
    const { is_read } = await readJson(req);
    if (typeof is_read !== 'boolean') throw stop(400, 'Bad value');
    rows = await query('update messages set is_read = $2 where id = $1 returning id', [id, is_read]);
  } else if (id && req.method === 'DELETE') rows = await query('delete from messages where id = $1 returning id', [id]);
  if (!rows?.length) throw stop(404, 'Not found');
  return { data: {} };
};

const server = http.createServer(async (req, res) => {
  const headers = { 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "frame-ancestors 'none'", 'Referrer-Policy': 'same-origin' };
  const send = (status, type, body, extra) => { res.writeHead(status, { ...headers, 'Content-Type': type, ...extra }); res.end(req.method === 'HEAD' ? undefined : body) };
  try {
    const url = new URL('http://site' + req.url);
    if (url.pathname.startsWith('/api/')) {
      const r = await api(req, url);
      return send(r.status || 200, 'application/json', JSON.stringify(r.data), { 'Cache-Control': 'no-store', ...(r.cookie && { 'Set-Cookie': r.cookie }) });
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') return send(405, 'text/plain', 'Not allowed');
    if (url.pathname === '/healthz') return send(200, 'text/plain', 'ok');
    if (Object.hasOwn(pages, url.pathname)) return send(200, 'text/html; charset=utf-8', pages[url.pathname], { 'Cache-Control': 'no-cache' });
    if (url.pathname === '/backgrounds') return send(301, 'text/plain', '', { Location: '/backgrounds/' });
    if (Object.hasOwn(assets, url.pathname)) return send(200, assets[url.pathname].type, assets[url.pathname].body, { 'Cache-Control': 'no-cache' });
    send(404, 'text/plain', 'Page not found');
  } catch (e) {
    if (!e.status) console.error(e);
    send(e.status || 500, 'application/json', JSON.stringify({ error: e.status ? e.message : 'Something went wrong' }), { 'Cache-Control': 'no-store', ...(e.status === 413 && { Connection: 'close' }) });
  }
});
server.listen(PORT, () => console.log('Listening on ' + PORT));
process.on('SIGTERM', () => { server.close(() => pool.end()); server.closeIdleConnections() });
