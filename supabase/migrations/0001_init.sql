-- =============================================================================
-- 0001_init.sql
-- Green Garden Management System - canonical schema
-- =============================================================================
-- Run order:
--   1. Drop any existing tables (idempotent dev) -- see ggmigrations schema below
--   2. Apply this file via `supabase db push` OR paste into SQL editor
-- Source of truth: src/app/types.ts
-- =============================================================================
-- Conventions:
--   * Human-readable IDs (e.g. INQ-001, PRJ-001) are `text` PKs.
--   * Auto-generated join rows use `uuid` PKs with `uuid_generate_v4()`.
--   * JSONB for nested aggregates (milestones, line_items, payments).
--   * Status columns carry CHECK constraints matching the TS unions.
--   * RLS is enabled on every table; "auth_all" policy grants the
--     single-admin user full CRUD via the `authenticated` role.
--   * `updated_at` triggers fire on every UPDATE; touch() helper in Phase 4
--     queries can rely on this for optimistic concurrency.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 0. Required extensions
-- -----------------------------------------------------------------------------
create extension if not exists "uuid-ossp";
create extension if not exists "pgcrypto";

-- -----------------------------------------------------------------------------
-- 1. admin_users  (links auth.users -> app profile)
-- -----------------------------------------------------------------------------
create table if not exists public.admin_users (
  id          uuid primary key references auth.users(id) on delete cascade,
  email       text not null unique,
  full_name   text,
  role        text not null default 'admin' check (role in ('admin','viewer')),
  is_active   boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- 2. inquiries
-- -----------------------------------------------------------------------------
create table if not exists public.inquiries (
  id                  text primary key,
  client_name         text not null,
  contact_person      text not null default '',
  phone               text not null default '',
  email               text not null default '',
  contact_channel     text not null default 'phone'
                      check (contact_channel in ('phone','email','referral')),
  requirement_notes   text not null default '',
  created_date        date not null default current_date,
  status              text not null default 'open'
                      check (status in ('open','qualified','quoted','won','lost','dropped')),
  converted_project_id text,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

create index if not exists inquiries_status_idx      on public.inquiries(status);
create index if not exists inquiries_created_date_idx on public.inquiries(created_date desc);

-- -----------------------------------------------------------------------------
-- 3. site_visits  (1:N -> inquiries)
-- -----------------------------------------------------------------------------
create table if not exists public.site_visits (
  id          uuid primary key default uuid_generate_v4(),
  inquiry_id  text not null references public.inquiries(id) on delete cascade,
  visit_date  date not null,
  notes       text not null default '',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index if not exists site_visits_inquiry_id_idx on public.site_visits(inquiry_id);

-- -----------------------------------------------------------------------------
-- 4. quotations  (1:N -> inquiries)
-- -----------------------------------------------------------------------------
create table if not exists public.quotations (
  id          text primary key,
  inquiry_id  text not null references public.inquiries(id) on delete cascade,
  template    text not null default 'landscaping'
              check (template in ('landscaping','maintenance','rental','consultancy')),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index if not exists quotations_inquiry_id_idx on public.quotations(inquiry_id);

-- -----------------------------------------------------------------------------
-- 5. quotation_versions  (1:N -> quotations)
-- -----------------------------------------------------------------------------
create table if not exists public.quotation_versions (
  id            uuid primary key default uuid_generate_v4(),
  quotation_id  text not null references public.quotations(id) on delete cascade,
  version       integer not null check (version > 0),
  created_date  date not null default current_date,
  terms_notes   text not null default '',
  status        text not null default 'draft'
                check (status in ('draft','sent','accepted','rejected')),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (quotation_id, version)
);

create index if not exists quotation_versions_quotation_id_idx
  on public.quotation_versions(quotation_id);

-- -----------------------------------------------------------------------------
-- 6. quotation_line_items  (1:N -> quotation_versions)
-- -----------------------------------------------------------------------------
create table if not exists public.quotation_line_items (
  id           uuid primary key default uuid_generate_v4(),
  version_id   uuid not null references public.quotation_versions(id) on delete cascade,
  description  text not null,
  quantity     numeric not null default 1 check (quantity >= 0),
  rate         numeric not null default 0 check (rate >= 0),
  amount       numeric not null default 0,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create index if not exists quotation_line_items_version_id_idx
  on public.quotation_line_items(version_id);

-- -----------------------------------------------------------------------------
-- 7. projects
-- -----------------------------------------------------------------------------
create table if not exists public.projects (
  id                  text primary key,
  name                text not null,
  client              text not null,
  location            text not null default '',
  billing_type        text not null default 'one-time'
                      check (billing_type in ('one-time','recurring')),
  status              text not null default 'planning'
                      check (status in ('planning','in-progress','on-hold','completed','cancelled')),
  progress            integer not null default 0 check (progress between 0 and 100),
  contract_value      numeric not null default 0,
  monthly_rate        numeric,
  supervisor          text not null default '',
  start_date          date not null default current_date,
  source_inquiry_id   text,
  source_quotation_id text,
  milestones          jsonb not null default '[]'::jsonb,
  client_po           jsonb not null default '{}'::jsonb,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

create index if not exists projects_status_idx     on public.projects(status);
create index if not exists projects_start_date_idx on public.projects(start_date desc);

-- -----------------------------------------------------------------------------
-- 8. client_purchase_orders  (1:N -> projects)
-- -----------------------------------------------------------------------------
create table if not exists public.client_purchase_orders (
  id              uuid primary key default uuid_generate_v4(),
  project_id      text not null references public.projects(id) on delete cascade,
  po_number       text not null,
  po_date         date not null,
  attachment_url  text,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create index if not exists client_purchase_orders_project_id_idx
  on public.client_purchase_orders(project_id);

-- -----------------------------------------------------------------------------
-- 9. inventory_items
-- -----------------------------------------------------------------------------
create table if not exists public.inventory_items (
  id              text primary key,
  name            text not null,
  category        text not null default '',
  unit            text not null default 'pcs',
  current_stock   numeric not null default 0 check (current_stock >= 0),
  reorder_level   numeric not null default 0 check (reorder_level >= 0),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create index if not exists inventory_items_category_idx on public.inventory_items(category);

-- -----------------------------------------------------------------------------
-- 10. inventory_transactions  (1:N -> inventory_items)
-- -----------------------------------------------------------------------------
create table if not exists public.inventory_transactions (
  id          uuid primary key default uuid_generate_v4(),
  item_id     text not null references public.inventory_items(id) on delete cascade,
  type        text not null check (type in ('addition','deduction','adjustment')),
  quantity    numeric not null,
  txn_date    date not null default current_date,
  reason      text not null default '',
  project_id  text references public.projects(id) on delete set null,
  spo_id      text,  -- FK added after supplier_purchase_orders is created (see below)
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index if not exists inventory_transactions_item_id_idx
  on public.inventory_transactions(item_id);
create index if not exists inventory_transactions_project_id_idx
  on public.inventory_transactions(project_id);

-- -----------------------------------------------------------------------------
-- 11. suppliers
-- -----------------------------------------------------------------------------
create table if not exists public.suppliers (
  id              text primary key,
  name            text not null,
  contact_person  text not null default '',
  phone           text not null default '',
  email           text not null default '',
  address         text not null default '',
  categories      text[] not null default '{}',
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- 12. procurement_requests  (1:N -> projects)
-- -----------------------------------------------------------------------------
create table if not exists public.procurement_requests (
  id            text primary key,
  project_id    text not null references public.projects(id) on delete cascade,
  materials     jsonb not null default '[]'::jsonb,
  request_date  date not null default current_date,
  status        text not null default 'pending'
                check (status in ('pending','ordered','fulfilled')),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create index if not exists procurement_requests_project_id_idx
  on public.procurement_requests(project_id);

-- -----------------------------------------------------------------------------
-- 13. supplier_purchase_orders  (1:N -> procurement_requests, N:1 -> suppliers)
-- -----------------------------------------------------------------------------
create table if not exists public.supplier_purchase_orders (
  id                       text primary key,
  procurement_request_id   text not null references public.procurement_requests(id) on delete cascade,
  supplier_id              text not null references public.suppliers(id) on delete restrict,
  items                    jsonb not null default '[]'::jsonb,
  cost                     numeric not null default 0 check (cost >= 0),
  order_date               date not null default current_date,
  status                   text not null default 'ordered'
                           check (status in ('ordered','partially-received','received','cancelled')),
  created_at               timestamptz not null default now(),
  updated_at               timestamptz not null default now()
);

create index if not exists supplier_purchase_orders_pr_id_idx
  on public.supplier_purchase_orders(procurement_request_id);
create index if not exists supplier_purchase_orders_supplier_id_idx
  on public.supplier_purchase_orders(supplier_id);

-- Deferred FK: inventory_transactions.spo_id -> supplier_purchase_orders.id
-- (couldn't be declared inline because supplier_purchase_orders didn't exist yet).
alter table public.inventory_transactions
  add constraint inventory_transactions_spo_id_fkey
  foreign key (spo_id) references public.supplier_purchase_orders(id) on delete set null;
create index if not exists inventory_transactions_spo_id_idx
  on public.inventory_transactions(spo_id);

-- -----------------------------------------------------------------------------
-- 14. labour_assignments  (1:N -> projects)
-- -----------------------------------------------------------------------------
create table if not exists public.labour_assignments (
  id            uuid primary key default uuid_generate_v4(),
  project_id    text not null references public.projects(id) on delete cascade,
  worker_type   text not null,
  count         integer not null default 1 check (count > 0),
  assigned_date date not null default current_date,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create index if not exists labour_assignments_project_id_idx
  on public.labour_assignments(project_id);

-- -----------------------------------------------------------------------------
-- 15. invoices
-- -----------------------------------------------------------------------------
create table if not exists public.invoices (
  id              text primary key,
  project_id      text not null references public.projects(id) on delete restrict,
  type            text not null default 'milestone'
                  check (type in ('milestone','recurring')),
  milestone_id    text,
  billing_period  text,
  base_amount     numeric not null default 0 check (base_amount >= 0),
  total_amount    numeric not null default 0 check (total_amount >= 0),
  status          text not null default 'unpaid'
                  check (status in ('unpaid','partially-paid','paid')),
  issue_date      date not null default current_date,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create index if not exists invoices_project_id_idx on public.invoices(project_id);
create index if not exists invoices_status_idx     on public.invoices(status);
create index if not exists invoices_issue_date_idx on public.invoices(issue_date desc);

-- -----------------------------------------------------------------------------
-- 16. invoice_ad_hoc_line_items  (1:N -> invoices)
-- -----------------------------------------------------------------------------
create table if not exists public.invoice_ad_hoc_line_items (
  id           uuid primary key default uuid_generate_v4(),
  invoice_id   text not null references public.invoices(id) on delete cascade,
  description  text not null,
  amount       numeric not null default 0 check (amount >= 0),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create index if not exists invoice_ad_hoc_line_items_invoice_id_idx
  on public.invoice_ad_hoc_line_items(invoice_id);

-- -----------------------------------------------------------------------------
-- 17. invoice_payments  (1:N -> invoices)
-- -----------------------------------------------------------------------------
create table if not exists public.invoice_payments (
  id            uuid primary key default uuid_generate_v4(),
  invoice_id    text not null references public.invoices(id) on delete cascade,
  amount        numeric not null check (amount > 0),
  payment_date  date not null default current_date,
  notes         text not null default '',
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create index if not exists invoice_payments_invoice_id_idx
  on public.invoice_payments(invoice_id);

-- -----------------------------------------------------------------------------
-- 18. mushak_chalans  (BD National Board of Revenue chalan)
-- -----------------------------------------------------------------------------
create table if not exists public.mushak_chalans (
  id          text primary key,
  chalan_date date not null default current_date,
  client_name text not null,
  description text not null,
  amount      numeric not null default 0 check (amount >= 0),
  vat_amount  numeric not null default 0 check (vat_amount >= 0),
  invoice_id  text references public.invoices(id) on delete set null,
  notes       text not null default '',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index if not exists mushak_chalans_chalan_date_idx
  on public.mushak_chalans(chalan_date desc);

-- =============================================================================
-- updated_at trigger function
-- =============================================================================
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- Attach trigger to every table that has an updated_at column.
do $$
declare
  t record;
begin
  for t in
    select c.table_name
    from information_schema.columns c
    where c.table_schema = 'public'
      and c.column_name = 'updated_at'
      and c.table_name not in ('schema_migrations')  -- if you ever create one
  loop
    execute format(
      'drop trigger if exists trg_%I_set_updated_at on public.%I;
       create trigger trg_%I_set_updated_at
         before update on public.%I
         for each row execute function public.set_updated_at();',
      t.table_name, t.table_name, t.table_name, t.table_name
    );
  end loop;
end;
$$;

-- =============================================================================
-- Row Level Security
-- =============================================================================
-- Single-admin gate. Every authenticated user gets full CRUD on every table.
-- Tighten later if you ever add Site Supervisors or a client portal.
-- =============================================================================

do $$
declare
  t record;
begin
  for t in
    select c.table_name
    from information_schema.tables c
    where c.table_schema = 'public'
      and c.table_type = 'BASE TABLE'
      and c.table_name not in ('schema_migrations')
  loop
    execute format('alter table public.%I enable row level security;', t.table_name);

    -- Drop a previous "auth_all" so this migration is idempotent.
    execute format(
      'drop policy if exists auth_all on public.%I;',
      t.table_name
    );

    execute format(
      'create policy auth_all on public.%I
        for all
        to authenticated
        using (true)
        with check (true);',
      t.table_name
    );
  end loop;
end;
$$;

-- =============================================================================
-- Storage bucket for templates (created in 0003_storage.sql, but RLS lives here
-- so it's discoverable next to the table policies).
-- =============================================================================
-- The "templates" bucket is private; only the service-role key can read it.
-- The Edge Function in Phase 7 uses the service-role client to fetch the
-- .docx binary before rendering with docxtemplater.

-- =============================================================================
-- Done.
-- =============================================================================