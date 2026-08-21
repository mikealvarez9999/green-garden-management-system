// =============================================================================
// scripts/seed_admin.mjs
//
// Creates the single Green Garden admin user via the service-role key.
// Idempotent: running again is a no-op if the user already exists.
//
// Usage:
//   npm run seed:admin
//
// Environment (read from .env.local by node --env-file):
//   SUPABASE_SERVICE_ROLE_KEY  --  service-role secret  (required)
//   SEED_ADMIN_EMAIL           --  default admin email
//   SEED_ADMIN_PASSWORD        --  default admin password
// =============================================================================

import { createClient } from "@supabase/supabase-js";

const url = process.env.VITE_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const email = process.env.SEED_ADMIN_EMAIL ?? "admin@greengarden.local";
const password = process.env.SEED_ADMIN_PASSWORD ?? "ChangeMe123!";

if (!url || !serviceKey) {
  console.error(
    "[seed:admin] Missing VITE_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY.\n" +
      "Copy .env.local.example to .env.local and fill in the values from " +
      "your Supabase project Settings -> API.",
  );
  process.exit(1);
}

const admin = createClient(url, serviceKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

async function ensureUser() {
  // Check existing users by email; admin.listUsers paginates 50 per page,
  // but for a single-admin system we'll only ever have one or two.
  const { data: list, error: listErr } = await admin.auth.admin.listUsers({
    page: 1,
    perPage: 50,
  });
  if (listErr) throw listErr;

  const existing = list?.users?.find((u) => u.email === email);
  let userId;

  if (existing) {
    userId = existing.id;
    console.log(`[seed:admin] User "${email}" already exists (id=${userId}).`);
  } else {
    const { data: created, error: createErr } =
      await admin.auth.admin.createUser({
        email,
        password,
        email_confirm: true, // skip confirmation email
      });
    if (createErr) throw createErr;
    userId = created.user.id;
    console.log(`[seed:admin] Created user "${email}" (id=${userId}).`);
  }

  // Upsert the admin_users profile so RLS-gated queries have something to join.
  const { error: upsertErr } = await admin
    .from("admin_users")
    .upsert(
      { id: userId, email, full_name: "Green Garden Admin", role: "admin" },
      { onConflict: "id" },
    );
  if (upsertErr) throw upsertErr;
  console.log(`[seed:admin] admin_users row upserted for "${email}".`);

  console.log("\n[seed:admin] Done. You can now log in with:");
  console.log(`    email:    ${email}`);
  console.log(`    password: ${password}`);
}

ensureUser().catch((err) => {
  console.error("[seed:admin] FAILED:", err.message ?? err);
  process.exit(1);
});