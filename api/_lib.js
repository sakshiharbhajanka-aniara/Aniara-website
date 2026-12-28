// Shared helpers for the careers API: storage in Vercel Blob, admin check, JSON replies.
import { put, get, list, del } from '@vercel/blob';
import { timingSafeEqual, randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';

export const ACCESS = process.env.BLOB_ACCESS === 'public' ? 'public' : 'private';
const JOBS = 'careers/jobs.json';
const APPS = 'careers/applications/';
const CVS = 'careers/cv/';

export const json = (data, status = 200, headers = {}) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers } });

export const fail = (status, error) => json({ ok: false, error }, status);

export function isAdmin(request) {
  const want = process.env.ADMIN_PASSWORD || '';
  const got = (request.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (!want || !got) return false;
  const a = Buffer.from(want), b = Buffer.from(got);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function storeReady() {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID);
}

async function readText(pathname) {
  const r = await get(pathname, { access: ACCESS, useCache: false });
  if (!r || r.statusCode !== 200) return null;
  return await new Response(r.stream).text();
}

async function seed() {
  const raw = await readFile(new URL('../data/jobs-seed.json', import.meta.url), 'utf8');
  return JSON.parse(raw);
}

export async function readJobs() {
  if (!storeReady()) return seed();
  try {
    const t = await readText(JOBS);
    if (t) return JSON.parse(t);
  } catch (e) {
    if (!/not found/i.test(String(e && e.message))) throw e;
  }
  const jobs = await seed();
  await writeJobs(jobs);
  return jobs;
}

export async function writeJobs(jobs) {
  await put(JOBS, JSON.stringify(jobs, null, 2), { access: ACCESS, addRandomSuffix: false, allowOverwrite: true, contentType: 'application/json' });
}

export const slugify = s => String(s || '').toLowerCase().normalize('NFKD').replace(/[^\w\s-]/g, '').trim().replace(/[\s_]+/g, '-').replace(/-+/g, '-').slice(0, 80);

const str = (v, n = 400) => String(v == null ? '' : v).trim().slice(0, n);
const arr = v => (Array.isArray(v) ? v : String(v || '').split('\n')).map(x => str(x, 300)).filter(Boolean).slice(0, 30);

export function cleanJob(j) {
  const title = str(j.title, 140);
  return {
    slug: slugify(j.slug || title),
    title,
    team: str(j.team, 60),
    locations: arr(Array.isArray(j.locations) ? j.locations : String(j.locations || '').split(/[,·]/)),
    experience: str(j.experience, 40),
    openings: Math.max(1, Math.min(99, parseInt(j.openings, 10) || 1)),
    posted: /^\d{4}-\d{2}-\d{2}$/.test(j.posted || '') ? j.posted : new Date().toISOString().slice(0, 10),
    status: ['open', 'closed', 'draft'].includes(j.status) ? j.status : 'open',
    about: str(j.about, 2000),
    responsibilities: arr(j.responsibilities),
    skills: arr(j.skills),
    preferred: arr(j.preferred)
  };
}

export const newId = () => new Date().toISOString().replace(/[-:T.Z]/g, '').slice(0, 14) + '-' + randomUUID().slice(0, 8);

export async function saveApplication(app) {
  await put(APPS + app.id + '.json', JSON.stringify(app, null, 2), { access: ACCESS, addRandomSuffix: false, allowOverwrite: true, contentType: 'application/json' });
}

export async function saveCv(id, file) {
  const name = (file.name || 'cv').replace(/[^\w.\- ]/g, '').slice(-80) || 'cv';
  const r = await put(CVS + id + '/' + name, file, { access: ACCESS, addRandomSuffix: false, contentType: file.type || 'application/octet-stream' });
  return { pathname: r.pathname, name, size: file.size, type: file.type };
}

export async function readCv(pathname) {
  if (!pathname.startsWith(CVS)) return null;
  return await get(pathname, { access: ACCESS, useCache: false });
}

export async function listApplications() {
  const out = [];
  let cursor;
  do {
    const r = await list({ prefix: APPS, cursor, limit: 1000 });
    out.push(...r.blobs);
    cursor = r.hasMore ? r.cursor : undefined;
  } while (cursor);
  const apps = await Promise.all(out.map(async b => { try { return JSON.parse(await readText(b.pathname)); } catch (e) { return null; } }));
  return apps.filter(Boolean).sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
}

export async function readApplication(id) {
  if (!/^[\w-]+$/.test(id)) return null;
  const t = await readText(APPS + id + '.json');
  return t ? JSON.parse(t) : null;
}

export async function deleteApplication(app) {
  const paths = [APPS + app.id + '.json'];
  if (app.cv && app.cv.pathname) paths.push(app.cv.pathname);
  await del(paths);
}
