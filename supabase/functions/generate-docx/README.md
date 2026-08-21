# `generate-docx` Edge Function

Renders a `.docx` template by substituting placeholders with caller-supplied
data, then streams the resulting `.docx` back as a binary download.

## Deploy

```bash
npx supabase functions deploy generate-docx --project-ref uskmvgrdispjkknprtih
```

The Supabase runtime injects `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and
`SUPABASE_SERVICE_ROLE_KEY` automatically — no `.env` upload needed.

## Local test

```bash
npx supabase functions serve generate-docx --no-verify-jwt
# then in another shell:
curl -X POST http://localhost:54321/functions/v1/generate-docx \
  -H "Authorization: Bearer <access-token>" \
  -H "Content-Type: application/json" \
  -d '{"templateId":"landscaping","data":{"client_name":"Test","date":"2026-08-22"}}' \
  --output test.docx
```

## API

### Request

| Field        | Type     | Required | Notes                                              |
| ------------ | -------- | -------- | -------------------------------------------------- |
| `templateId` | `string` | Yes      | One of: `landscaping`, `rental`, `letterhead`.     |
| `filename`   | `string` | No       | Defaults to `<templateId>.docx`. Must end `.docx`. |
| `data`       | `object` | Yes      | Placeholders keyed by name. Missing keys → empty.  |

### Response

- **200 OK** — `application/vnd.openxmlformats-officedocument.wordprocessingml.document` (binary `.docx`)
- **400** — bad request shape
- **401** — missing or invalid JWT
- **404** — template not found in Storage
- **500** — render error

## How it works

1. CORS preflight (`OPTIONS`) is short-circuited.
2. The caller's JWT is verified against `auth.getUser()` on a user-scoped
   Supabase client. Only authenticated users can render.
3. `templateId` is mapped to an object path inside the private `templates`
   Storage bucket (see `TEMPLATE_PATHS` in `index.ts`).
4. A **service-role** client (bypasses RLS — bucket is private) downloads the
   template bytes.
5. `docxtemplater` (PizZip + DOCX templater) substitutes placeholders and
   re-zips the document.
6. The resulting bytes are returned with `Content-Disposition: attachment` so
   the browser triggers a download.

## Phase plan

- **Phase 7** (this): core function + 3 placeholder template IDs.
- **Phase 8**: register remaining template IDs (invoice, mushak, chalan) and
  upload the matching `.docx` files.
- **Phase 9**: frontend "Export DOCX" buttons call this function via
  `supabase.functions.invoke('generate-docx', { body: {...} })`.