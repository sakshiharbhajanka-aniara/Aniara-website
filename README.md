# Anaira Website

Framer is the source of truth for the website. https://anaira-website.vercel.app shows the Framer preview (branch "revamp 2027") through the rewrites in `vercel.json`, so it always matches Framer. There is nothing to copy or deploy here after a Framer change: publish the Framer branch preview and refresh.

**Final version for launch:** Framer version `4a0b0056f`, branch "revamp 2027", saved on 31 December 2026. 27 pages, for desktop, tablet and phone. It is not on www.anaira.ai yet. Later changes in Framer show on the Vercel link without a new commit.

`prototype.html` (at `/prototype`) is the earlier single-file prototype, frozen on 31 December 2026. It is kept for reference and no longer updated.

The site is not indexed by search engines from here. The live site is www.anaira.ai.

## Careers backend of the old prototype (Vercel)

Only `/prototype` uses this. On the website, job applications go through the Framer form.


| Path | What it does |
|---|---|
| `GET /api/jobs` | Open roles (public) |
| `GET /api/jobs?all=1` | Every role, including drafts and closed ones (admin) |
| `POST /api/jobs` / `DELETE /api/jobs?slug=` | Add, edit or remove a role (admin) |
| `POST /api/apply` | Apply form (multipart). Saves the application and CV, then emails the hiring inbox |
| `GET /api/applications` | List applications (admin); add `?cv=<id>` to download a CV |
| `PATCH` / `DELETE /api/applications?id=` | Change an application's status or notes, or delete it (admin) |
| `/admin` | Careers admin: roles and applications |

Roles, applications and CVs are kept in a **private Vercel Blob store**. On first use the roles are seeded from `data/jobs-seed.json`, which holds the 10 roles from anaira.ai/careers.

### Environment variables (Vercel › Project › Settings › Environment Variables)

| Name | Needed | Value |
|---|---|---|
| `BLOB_READ_WRITE_TOKEN` | yes | Added for you when you connect a Blob store (Storage › Create › Blob, access **Private**) |
| `ADMIN_PASSWORD` | yes | The password for `/admin` |
| `RESEND_API_KEY` | for email | API key from resend.com |
| `CAREERS_INBOX` | for email | Where applications go, e.g. `careers@anaira.ai` (comma-separate several) |
| `CAREERS_FROM` | optional | Sender, e.g. `Anaira Careers <careers@anaira.ai>`; the domain must be verified in Resend |

Without the email variables, applications are still saved and can be seen in `/admin`. CVs can be up to 4 MB, because Vercel functions accept request bodies of up to 4.5 MB.
