# Anaira Website

`index.html` is the single-file Anaira site: the homepage plus inner pages on hash routes (`#/about`, `#/team`, `#/values`, `#/products/<name>`, `#/solutions`, `#/contact`, the legal pages) and Careers (`#/values?s=openings`, `#/careers/<role>`, `#/careers/apply`).

Open `index.html` in a browser to preview it. There is no build step. Without the API, Careers shows the built-in list of roles and the apply form doesn't send anything.

## Careers backend (Vercel)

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
