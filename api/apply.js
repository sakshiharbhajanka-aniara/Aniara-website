// POST /api/apply (multipart form): saves the application and its CV, then emails the hiring inbox.
import { json, fail, readJobs, newId, saveApplication, saveCv, storeReady } from './_lib.js';

const MAX_CV = 4 * 1024 * 1024; // Vercel functions accept bodies up to 4.5 MB
const CV_TYPES = /\.(pdf|docx?|rtf|odt)$/i;
const s = (v, n) => String(v == null ? '' : v).trim().slice(0, n);
const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

async function email(app, file) {
  const key = process.env.RESEND_API_KEY, to = process.env.CAREERS_INBOX;
  if (!key || !to) return false;
  const rows = [['Role', app.role], ['Name', app.name], ['Email', app.email], ['Phone', app.phone], ['Preferred location', app.location], ['Link', app.link], ['Note', app.note]]
    .filter(r => r[1]).map(r => '<tr><td style="padding:4px 12px 4px 0;color:#6B6B68">' + r[0] + '</td><td style="padding:4px 0">' + esc(r[1]).replace(/\n/g, '<br>') + '</td></tr>').join('');
  const body = {
    from: process.env.CAREERS_FROM || 'Anaira Careers <onboarding@resend.dev>',
    to: to.split(',').map(x => x.trim()).filter(Boolean),
    reply_to: app.email,
    subject: 'Application: ' + app.role + ' — ' + app.name,
    html: '<p>New application on anaira careers.</p><table style="font:14px/1.5 sans-serif">' + rows + '</table><p style="color:#6B6B68;font-size:12px">ID ' + app.id + '. The CV is attached and also kept in the careers admin.</p>'
  };
  if (file) body.attachments = [{ filename: app.cv.name, content: Buffer.from(await file.arrayBuffer()).toString('base64') }];
  const r = await fetch('https://api.resend.com/emails', { method: 'POST', headers: { authorization: 'Bearer ' + key, 'content-type': 'application/json' }, body: JSON.stringify(body) });
  return r.ok;
}

export async function POST(request) {
  let f;
  try { f = await request.formData(); } catch (e) { return fail(400, 'The form could not be read. Please try again.'); }
  if (s(f.get('company'), 100)) return json({ ok: true }); // honeypot: bots fill the hidden field
  const app = {
    id: newId(),
    createdAt: new Date().toISOString(),
    status: 'new',
    jobSlug: s(f.get('job'), 100),
    role: s(f.get('role'), 160) || 'Open application',
    name: s(f.get('name'), 120),
    email: s(f.get('email'), 160),
    phone: s(f.get('phone'), 40),
    location: s(f.get('location'), 60),
    link: s(f.get('link'), 300),
    note: s(f.get('note'), 4000),
    consent: f.get('consent') === 'yes'
  };
  if (!app.name) return fail(400, 'Please add your name.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(app.email)) return fail(400, 'Please add a valid email address.');
  if (!app.consent) return fail(400, 'Please agree to us keeping your application.');
  if (app.jobSlug) {
    const job = (await readJobs()).find(j => j.slug === app.jobSlug);
    if (!job || job.status !== 'open') return fail(410, 'This role is no longer open.');
    app.role = job.title;
  }
  const file = f.get('cv');
  const hasFile = file && typeof file === 'object' && file.size > 0;
  if (!hasFile) return fail(400, 'Please attach your CV.');
  if (file.size > MAX_CV) return fail(413, 'Your CV is over 4 MB. Please send a smaller file.');
  if (!CV_TYPES.test(file.name || '')) return fail(415, 'Please send your CV as a PDF or Word file.');
  if (!storeReady()) return fail(503, 'Applications are not open on this site yet. Please email us instead.');
  app.cv = await saveCv(app.id, file);
  await saveApplication(app);
  let emailed = false;
  try { emailed = await email(app, file); } catch (e) { emailed = false; }
  if (emailed) { app.emailed = true; await saveApplication(app); }
  return json({ ok: true, id: app.id });
}
