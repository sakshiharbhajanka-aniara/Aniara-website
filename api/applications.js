// Admin only.
// GET    /api/applications              → every application, newest first
// GET    /api/applications?cv=<id>      → download that application's CV
// PATCH  /api/applications?id=<id>      → { status, notes }
// DELETE /api/applications?id=<id>      → remove the application and its CV
import { json, fail, isAdmin, listApplications, readApplication, saveApplication, readCv, deleteApplication, storeReady } from './_lib.js';

const STATUSES = ['new', 'reviewing', 'interview', 'offer', 'hired', 'rejected'];

export async function GET(request) {
  if (!isAdmin(request)) return fail(401, 'Wrong admin password.');
  if (!storeReady()) return json({ ok: true, applications: [], store: false });
  const id = new URL(request.url).searchParams.get('cv');
  if (id) {
    const app = await readApplication(id);
    if (!app || !app.cv) return fail(404, 'No CV for that application.');
    const r = await readCv(app.cv.pathname);
    if (!r || r.statusCode !== 200) return fail(404, 'The CV file is missing.');
    return new Response(r.stream, { headers: { 'content-type': app.cv.type || 'application/octet-stream', 'content-disposition': 'attachment; filename="' + app.cv.name.replace(/"/g, '') + '"', 'cache-control': 'no-store' } });
  }
  return json({ ok: true, applications: await listApplications(), store: true });
}

export async function PATCH(request) {
  if (!isAdmin(request)) return fail(401, 'Wrong admin password.');
  const id = new URL(request.url).searchParams.get('id');
  const app = id && await readApplication(id);
  if (!app) return fail(404, 'No application with that ID.');
  let body;
  try { body = await request.json(); } catch (e) { return fail(400, 'Send the change as JSON.'); }
  if (body.status && STATUSES.includes(body.status)) app.status = body.status;
  if (typeof body.notes === 'string') app.notes = body.notes.slice(0, 4000);
  app.updatedAt = new Date().toISOString();
  await saveApplication(app);
  return json({ ok: true, application: app });
}

export async function DELETE(request) {
  if (!isAdmin(request)) return fail(401, 'Wrong admin password.');
  const id = new URL(request.url).searchParams.get('id');
  const app = id && await readApplication(id);
  if (!app) return fail(404, 'No application with that ID.');
  await deleteApplication(app);
  return json({ ok: true });
}
