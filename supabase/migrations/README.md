# Supabase migrations

Run these in order, either via the Supabase CLI (`supabase db push`) or by
pasting each file into the SQL editor at https://supabase.com/dashboard.

| File | Purpose | Idempotent? |
|---|---|---|
| `0001_init.sql` | All 17 tables (matches `src/app/types.ts`), FKs, CHECK constraints, indexes, `updated_at` triggers, RLS + `auth_all` policy | Yes — `create … if not exists`, `drop policy if exists` |
| `0002_seed.sql` | Bulk-inserts `mockData.ts` rows so existing demos keep working from day one | Yes — `on conflict do nothing` |
| `0003_storage.sql` | Creates the private `templates` Storage bucket and uploads the three .docx letterhead templates | Yes — `on conflict do nothing` |

## First-time setup (clean slate)

If you already created tables from the schema dump, run this first to drop everything:

```sql
-- Run once in SQL editor:
do $$
declare r record;
begin
  for r in select tablename from pg_tables where schemaname = 'public' loop
    execute format('drop table if exists public.%I cascade;', r.tablename);
  end loop;
end $$;
```

Then apply `0001_init.sql`, `0002_seed.sql`, `0003_storage.sql` in order.

## After applying

Create the admin user via the Node script in `scripts/seed_admin.mjs` (Phase 3).
This is the only safe way to register the single admin against `auth.users` from
outside the SQL editor.
