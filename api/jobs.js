// GET  /api/jobs            → open roles (public)
// GET  /api/jobs?all=1      → every role, drafts and closed too (admin)
// POST /api/jobs            → create or update a role by slug (admin)
// DELETE /api/jobs?slug=…   → remove a role (admin)
import { json, fail, isAdmin, readJobs, writeJobs, cleanJob, storeReady } from './_lib.js';

export async function GET(request) {
  const url = new URL(request.url);
  const jobs = await readJobs();
  if (url.searchParams.get('all')) {
    if (!isAdmin(request)) return fail(401, 'Wrong admin password.');
    return json({ ok: true, jobs, store: storeReady() });
  }
  const open = jobs.filter(j => j.status === 'open');
  return json({ ok: true, jobs: open }, 200, { 'cache-control': 'public, max-age=0, s-maxage=30, stale-while-revalidate=300' });
}

export async function POST(request) {
  if (!isAdmin(request)) return fail(401, 'Wrong admin password.');
  if (!storeReady()) return fail(503, 'Storage is not connected yet. Connect a Vercel Blob store to this project.');
  let body;
  try { body = await request.json(); } catch (e) { return fail(400, 'Send the role as JSON.'); }
  const job = cleanJob(body);
  if (!job.title || !job.slug) return fail(400, 'A role needs a title.');
  const jobs = await readJobs();
  const was = body.originalSlug && body.originalSlug !== job.slug ? body.originalSlug : job.slug;
  if (was !== job.slug && jobs.some(j => j.slug === job.slug)) return fail(409, 'Another role already uses that link.');
  const i = jobs.findIndex(j => j.slug === was);
  if (i >= 0) jobs[i] = job; else jobs.unshift(job);
  await writeJobs(jobs);
  return json({ ok: true, job });
}

export async function DELETE(request) {
  if (!isAdmin(request)) return fail(401, 'Wrong admin password.');
  if (!storeReady()) return fail(503, 'Storage is not connected yet.');
  const slug = new URL(request.url).searchParams.get('slug');
  const jobs = await readJobs();
  const next = jobs.filter(j => j.slug !== slug);
  if (next.length === jobs.length) return fail(404, 'No role with that link.');
  await writeJobs(next);
  return json({ ok: true });
}
