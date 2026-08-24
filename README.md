# Green Garden Web App

Single-user internal operations and landscaping management system for Green Garden Agricultural Co.

Responsive web application (React 18 + Vite) with **Progressive Web App** support, backed by **Supabase** (Postgres + Auth + Storage + Edge Functions). Built for the company's sole system user — the Proprietor/CEO.

> Scope, requirements, and use cases are documented in `Green_Garden_SRS_v2.0 o.md`.

---

## Feature highlights

- Inquiry & site-visit tracking
- Quotation creator (landscaping + rental templates) with versioning
- Project management with milestone + recurring billing configuration
- Procurement, supplier, inventory, and labour records
- Invoice / billing generator (milestone + recurring) with payment tracking
- **Mushak 6.3 VAT Chalan** generator (Bangladesh NBR form)
- DOCX export for quotations, invoices, and Mushak chalans via a server-side `generate-docx` Edge Function
- 30-minute idle auto-logout
- Mobile-first PWA (installable)

---

## Recent fixes (2026-08-24) — SRS traceability

All 8 **Critical** bugs fixed, plus selected **Major** (1, 5, 7) and **Minor** (1, 4):

**Critical**
- **C1 — Quotation edits persistence** (`QUO-002/005`): wired `InquiryModule` to `updateQuotationVersion`/`addQuotationVersion` with deep-copy; added `0005_quotation_builder_extras` columns for recipient/address/points/signature
- **C2 — Stock adjustment delta** (`INV-004`): `adjustment` now applies delta (`current + qty`) via atomic RPC `0006_inventory_atomic`; negative values correctly reduce stock
- **C3 — Invoice status** (`INVC-006`): `addPayment` now recomputes and persists `unpaid`/`partially-paid`/`paid` after each payment
- **C4 — Overpayment guard** (`INVC-006`): server validates `amount ≤ remaining` and UI clamps input to `max`; prevents ৳4.5B-style overflow
- **C5 — Cache poisoning** (`AUTH-001`/`INQ-001`): `useResource` defers hydration until `SIGNED_IN` and re-hydrates poisoned empty caches
- **C6 — Invisible new records** (`USA-004`): `handleCreateInquiry` now uses `nextInquiryId()` + `refresh()`, quotation create returns `id` directly
- **C7 — Version sort** (`QUO-005`): `listQuotations`/`getQuotation` now sort `asc` so `last = live` per `types.ts`
- **C8 — Auto-stock sync** (`PRC-004`/`INV-003`): `OperationsModule` → *Mark as Received* creates `addition` transactions; *Issue to Project* creates `deduction` with `project_id`

**Major (selected)**
- **M1 — Contract value VAT** (`PRJ-001`): `App.handleConvertToProject` now uses `subtotal + 5% VAT` as `contractValue`/`monthlyRate`
- **M5 — Project status/supervisor persistence** (`PRJ-005/006`, `INVC-001`): `ProjectsModule` now calls `updateProject` with rollback; supervisor supports free-text *Other*; milestone `invoiced`/`paid` now persisted via `updateProject`
- **M7 — Client PO UI** (`CPO-001`): `ProjectsModule` → *Record/Edit PO* modal wired to `upsertClientPO`

**Minor (selected)**
- **m1 — Milestone edit** (`PRJ-003/004`): *Edit Milestones* modal with add/delete, label/percentage edit, and 100% sum validation
- **m4 — Non-atomic writes** (`INV-001/002`, `INVC-004`): inventory via `adjust_inventory_stock` RPC (transactional); invoice creation rolls back orphan rows on child-insert failure

**Upcoming (deferred)**
- Remaining Majors: open signups + hardcoded fallback password + RLS `authenticated` broad access + pre-auth data fetch + stale milestone re-invoice + duplicate-per-period invoices + ৳0 invoices on project switch + export recipient/address mapping
- Remaining Minors: VAT display vs print drift, `total+vat` naming, `cancelled` PO display, tax period format, paisa wording, idle timer drift, etc.
- Full list in `Green_Garden_SRS_v2.0 o.md` §3.7 — tracked as GitHub issues

Migrations added: `0005_quotation_builder_extras.sql`, `0006_inventory_atomic.sql` — apply with `supabase db push` before deploying.

---

## Tech stack

| Layer    | Choice                                                   |
| -------- | -------------------------------------------------------- |
| Frontend | React 18.3 · Vite 6 · TypeScript 5 · Tailwind 4 · Radix UI · MUI · `react-router` 7 |
| Backend  | Supabase (Postgres 15+ · Auth · Storage · Edge Functions) |
| Edge Fn  | Deno · `docxtemplater` · `pizzip`                        |
| Hosting  | Vercel (static SPA)                                      |

---

## Local development

### Prerequisites

- **Node.js** ≥ 22.19 (needed for native `--env-file=.env.local`)
- **npm** ≥ 11
- A Supabase project (free tier is sufficient)

### First-time setup

```bash
npm install
cp .env.local.example .env.local   # fill in the values below
npm run seed:admin                 # creates the sole admin user
npm run templates:prepare          # uploads the 5 .docx templates to Storage
npm run dev                        # http://localhost:5173
```

### Available scripts

| Script | What it does |
| ------ | ------------ |
| `npm run dev` | Vite dev server with HMR + PWA enabled |
| `npm run build` | Type-checks then bundles to `dist/` |
| `npm run preview` | Serves the production build locally on `:4173` |
| `npm run start` | Same as preview, but bound to `0.0.0.0` |
| `npm run typecheck` | TypeScript only, no emit |
| `npm run seed:admin` | Creates/updates the single admin user from `SEED_ADMIN_EMAIL` + `SEED_ADMIN_PASSWORD` |
| `npm run templates:prepare` | Uploads the 5 hand-maintained `.docx` templates to the `templates` Storage bucket (never generates) |
| `npm run templates:prepare:local` | Validates templates locally without uploading |
| `npm run supabase:functions:deploy` | Deploys the `generate-docx` Edge Function |

---

## Environment variables

All client-side variables must be prefixed with `VITE_`. Never put the service-role key in the client bundle.

### `.env.local` (used by Vite **and** the Node scripts)

| Variable | Where it ships | Purpose |
| -------- | -------------- | ------- |
| `VITE_SUPABASE_URL` | Client | Public Supabase project URL |
| `VITE_SUPABASE_ANON_KEY` | Client | Anonymous (publishable) key — RLS-enforced |
| `SUPABASE_URL` | Node scripts | Same URL, read by `seed:admin` and `templates:prepare` |
| `SUPABASE_SERVICE_ROLE_KEY` | Node scripts | Service-role key — **server-side only**; bypasses RLS for setup tasks |
| `SEED_ADMIN_EMAIL` | Node scripts | Email of the single admin user (`ADMIN_EMAIL` also accepted as alias) |
| `SEED_ADMIN_PASSWORD` | Node scripts | Password for the admin user (≥ 12 chars) |

### Vercel project settings (production)

Add the two **client-safe** vars to the Vercel project (Settings → Environment Variables). **Do not** add the service-role key here.

| Name | Environment |
| ---- | ----------- |
| `VITE_SUPABASE_URL` | Production · Preview · Development |
| `VITE_SUPABASE_ANON_KEY` | Production · Preview · Development |

### Supabase Edge Function env

The Edge Function reads these (auto-injected by the Supabase runtime; nothing to configure manually):

- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`

---

## Project structure

```
.
├── index.html                 # Vite entry
├── vercel.json                # SPA rewrites + caching + security headers
├── vite.config.ts             # Vite + Tailwind + PWA plugin
├── public/                    # static assets (PWA icons, favicon)
├── scripts/
│   ├── seed_admin.mjs         # creates the sole admin user
│   └── prepare_templates.mjs  # uploads 5 hand-maintained .docx templates (never generates)
├── src/
│   ├── main.tsx               # React root
│   ├── app/
│   │   ├── App.tsx            # top-level router + auth gate
│   │   ├── AppChrome.tsx      # shared chrome (nav, status pill, etc.)
│   │   ├── components/ui/     # Radix + shadcn-style primitives
│   │   ├── lib/
│   │   │   ├── supabase.ts    # browser client
│   │   │   ├── useResource.ts # useSyncExternalStore cache
│   │   │   ├── queries/       # typed CRUD against Postgres
│   │   │   ├── docExport.ts   # invoke('generate-docx') + browser download
│   │   │   └── templates.ts   # docxtemplater payload builders
│   │   ├── auth/              # AuthContext, AuthGate, useIdleLogout
│   │   ├── InquiryModule.tsx
│   │   ├── ProjectsModule.tsx
│   │   ├── OperationsModule.tsx
│   │   ├── BillingModule.tsx
│   │   └── types.ts
│   └── styles/
└── supabase/
    ├── migrations/            # SQL migrations (apply via supabase db push)
    └── functions/
        ├── _shared/cors.ts
        └── generate-docx/     # DOCX rendering Edge Function
            ├── index.ts
            ├── deno.json
            └── README.md
```

---

## Deployment

### 1. Apply migrations & deploy the Edge Function

```bash
# one-time: link the local repo to your Supabase project
supabase login
supabase link --project-ref <your-project-ref>

# apply DB migrations (includes 0005_quotation_builder_extras + 0006_inventory_atomic)
supabase db push

# deploy (requires JWT verification — gateway must forward Authorization)
npm run supabase:functions:deploy

# seed the admin user + upload the 5 templates
npm run seed:admin
npm run templates:prepare
```

### 2. Deploy the web app to Vercel

#### Option A — Git integration (recommended)

1. Push this repo to GitHub.
2. On Vercel, **Add New Project → Import** the repo.
3. Vercel auto-detects the framework as **Vite**.
4. Set the two env vars (see table above).
5. Click **Deploy**. Subsequent pushes to `main` auto-deploy.

#### Option B — Vercel CLI

```bash
npm i -g vercel
vercel link
vercel env add VITE_SUPABASE_URL production
vercel env add VITE_SUPABASE_ANON_KEY production
vercel --prod
```

The included `vercel.json` configures:

- SPA rewrites — every non-asset path falls back to `/index.html`
- Long-cache headers for hashed `assets/*` (immutable)
- `sw.js` served with `must-revalidate` so PWA updates take effect immediately
- Baseline security headers: `X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options`

### 3. Smoke-test on the deployed URL

1. Sign in with the admin credentials.
2. Open an Inquiry → create a Quotation → click **Download as DOCX** — confirm a filled `.docx` downloads.
3. Open a Project → create an Invoice → click **Download as DOCX** on the invoice detail.
4. Open the Mushak tab → create a chalan → click **Download as DOCX** on the preview.
5. From a phone on the same LAN, install the PWA (browser → "Add to Home Screen").

---

## PWA notes

- Service worker is generated by `vite-plugin-pwa` (Workbox).
- `dev-dist/sw.js` is the dev SW — production SW lives under `dist/sw.js` after `npm run build`.
- Icons live in `public/` (`pwa-192.svg`, `pwa-512.svg`).
- The first online load installs the SW; subsequent loads are served from cache.

---

## Troubleshooting

| Symptom | Likely cause |
| ------- | ------------ |
| `Missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY` | `.env.local` missing or vars not prefixed |
| Download button shows "Could not download template …" | Templates not uploaded — run `npm run templates:prepare` |
| Download button returns `401` | Admin user not seeded, or the user's session expired (sign in again) |
| Edge Function returns `404 Unknown templateId` | `templateId` mismatch between `templates.ts` and the Edge Function's `TEMPLATE_PATHS` |
| PWA install prompt never appears | Already installed, or browser doesn't support PWA (Firefox desktop) |

---

## License

Internal — Green Garden Agricultural Co. © 2026. Not for redistribution.
