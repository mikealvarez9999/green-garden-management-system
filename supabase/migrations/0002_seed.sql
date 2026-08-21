-- =============================================================================
-- 0002_seed.sql
-- Bulk-inserts every row from src/app/data/mockData.ts so the existing demo
-- dataset is available as soon as the app loads.
-- =============================================================================
-- Idempotent: every insert uses on conflict do nothing, so re-running is safe.
-- Run AFTER 0001_init.sql.
-- Source of truth: src/app/data/mockData.ts
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. inquiries
-- -----------------------------------------------------------------------------
insert into public.inquiries
  (id, client_name, contact_person, phone, email, contact_channel,
   requirement_notes, created_date, status, converted_project_id)
values
  ('INQ-004', 'Grameenphone Ltd',     'Farhana Islam',     '01711-223344', 'farhana.islam@grameenphone.com',    'email',    'Rooftop garden requirement for the Gulshan corporate office. Client wants low-maintenance native plants and a small seating area. Provided a rough BOQ.', '2026-06-28'::date, 'open', null),
  ('INQ-003', 'Uttara Group',         'Kamrul Hasan',      '01819-556677', 'kamrul.hasan@uttaragroup.com',      'phone',    'Monthly garden maintenance for residential compound in Uttara Sector 11.', '2026-05-10'::date, 'won', 'PRJ-003'),
  ('INQ-002', 'Aga Khan Foundation',  'Nasrin Chowdhury',  '01911-889900', 'n.chowdhury@akf-bd.org',            'referral', 'Landscape design for new office premises in Baridhara. Client to provide full BOQ.', '2026-04-02'::date, 'won', 'PRJ-002'),
  ('INQ-001', 'Sumitomo Corporation', 'Tanvir Ahmed',      '01611-334455', 'tanvir.ahmed@sumitomo-bd.com',      'email',    'Full landscaping for new factory premises in Savar, including boundary plantation.', '2026-02-15'::date, 'won', 'PRJ-001'),
  ('INQ-005', 'Dhaka City Corporation (North)', 'Md. Shahidul Islam', '01755-112233', 'shahidul.islam@dncc.gov.bd', 'phone',    'Median plantation, quote requested but not pursued further.', '2026-03-01'::date, 'lost', null)
on conflict (id) do nothing;

-- -----------------------------------------------------------------------------
-- 2. site_visits  (nested on Inquiry)
-- -----------------------------------------------------------------------------
insert into public.site_visits (inquiry_id, visit_date, notes) values
  ('INQ-004', '2026-07-02'::date, 'Roof area approx. 1,800 sq ft. Drainage present. Load capacity to be confirmed with client''s structural team.'),
  ('INQ-002', '2026-04-06'::date, 'Site cleared, ready for design work. Client wants shaded walkway.'),
  ('INQ-001', '2026-02-20'::date, 'Large open site, approx. 3 acres. Soil sample taken.')
on conflict do nothing;

-- -----------------------------------------------------------------------------
-- 3. quotations
-- -----------------------------------------------------------------------------
insert into public.quotations (id, inquiry_id, template) values
  ('QUO-001', 'INQ-001', 'landscaping'),
  ('QUO-002', 'INQ-002', 'landscaping'),
  ('QUO-003', 'INQ-003', 'maintenance'),
  ('QUO-004', 'INQ-004', 'landscaping')
on conflict (id) do nothing;

-- -----------------------------------------------------------------------------
-- 4. quotation_versions
-- -----------------------------------------------------------------------------
with v(version_id, quotation_id, version_no, created_date, terms_notes, status) as (
  values
    (uuid_generate_v4(), 'QUO-001', 1, '2026-02-22'::date, '50% advance, 25% at 50% completion, 25% within 7 working days of final bill.', 'accepted'),
    (uuid_generate_v4(), 'QUO-002', 1, '2026-04-08'::date, 'Initial proposal.',                                                  'rejected'),
    (uuid_generate_v4(), 'QUO-002', 2, '2026-04-15'::date, 'Revised after client requested reconsideration; reduced walkway coverage.', 'accepted'),
    (uuid_generate_v4(), 'QUO-003', 1, '2026-05-12'::date, 'Monthly recurring billing, payable within 7 days of invoice.',        'accepted'),
    (uuid_generate_v4(), 'QUO-004', 1, '2026-07-04'::date, 'Awaiting client response.',                                          'sent')
)
insert into public.quotation_versions (id, quotation_id, version, created_date, terms_notes, status)
select version_id, quotation_id, version_no, created_date, terms_notes, status from v
on conflict do nothing;

-- -----------------------------------------------------------------------------
-- 5. quotation_line_items
-- -----------------------------------------------------------------------------
-- Pulled by version (the L1/L2/L3 ids in mockData are scoped to a version).
-- We rely on version ordering + description matching to attach rows to versions.
insert into public.quotation_line_items (version_id, description, quantity, rate, amount)
select qv.id, li.description, li.quantity, li.rate, li.quantity * li.rate
from (values
  ('QUO-001', 1, 'Boundary plantation (Neem, Mahogany saplings)', 200::numeric,  450::numeric),
  ('QUO-001', 1, 'Lawn preparation and turfing',                   1::numeric, 850000::numeric),
  ('QUO-001', 1, 'Irrigation line installation',                   1::numeric, 320000::numeric),
  ('QUO-002', 1, 'Landscape design and shaded walkway',            1::numeric, 1200000::numeric),
  ('QUO-002', 2, 'Landscape design and shaded walkway (revised scope)', 1::numeric, 980000::numeric),
  ('QUO-003', 1, 'Monthly garden maintenance - Uttara Sector 11 compound', 1::numeric, 45000::numeric),
  ('QUO-004', 1, 'Rooftop garden - native plants, seating area',   1::numeric, 620000::numeric)
) as li(quotation_id, version_no, description, quantity, rate)
join public.quotation_versions qv
  on qv.quotation_id = li.quotation_id
 and qv.version = li.version_no
on conflict do nothing;

-- -----------------------------------------------------------------------------
-- 6. projects
-- -----------------------------------------------------------------------------
insert into public.projects
  (id, name, client, location, billing_type, status, progress,
   contract_value, monthly_rate, supervisor, start_date,
   source_inquiry_id, source_quotation_id, milestones, client_po)
values
  ('PRJ-001', 'Sumitomo Factory Landscaping',          'Sumitomo Corporation', 'Savar, Dhaka',     'one-time', 'in-progress', 65, 1460000, null,     'Abdul Karim',    '2026-03-01'::date, 'INQ-001', 'QUO-001',
    '[{"id":"M1","label":"Advance","percentage":50,"status":"paid"},{"id":"M2","label":"50% Completion","percentage":25,"status":"invoiced"},{"id":"M3","label":"Final Bill","percentage":25,"status":"pending"}]'::jsonb,
    '{"poNumber":"SUM-PO-2026-014","date":"2026-02-26","fileAttached":true}'::jsonb),
  ('PRJ-002', 'Aga Khan Foundation Office Landscape', 'Aga Khan Foundation',  'Baridhara, Dhaka',  'one-time', 'in-progress', 30,  980000, null,     'Rafiqul Islam',  '2026-04-20'::date, 'INQ-002', 'QUO-002',
    '[{"id":"M1","label":"Advance","percentage":50,"status":"paid"},{"id":"M2","label":"50% Completion","percentage":25,"status":"pending"},{"id":"M3","label":"Final Bill","percentage":25,"status":"pending"}]'::jsonb,
    '{"poNumber":"AKF-2026-0091","date":"2026-04-18","fileAttached":true}'::jsonb),
  ('PRJ-003', 'Uttara Sector 11 Garden Maintenance',   'Uttara Group',         'Uttara, Dhaka',     'recurring','in-progress',  0,       0, 45000, 'Jashim Uddin',   '2026-05-15'::date, 'INQ-003', 'QUO-003',
    '[]'::jsonb,
    '{}'::jsonb)
on conflict (id) do nothing;

-- -----------------------------------------------------------------------------
-- 7. client_purchase_orders
-- -----------------------------------------------------------------------------
insert into public.client_purchase_orders (project_id, po_number, po_date, attachment_url) values
  ('PRJ-001', 'SUM-PO-2026-014', '2026-02-26'::date, null),
  ('PRJ-002', 'AKF-2026-0091',   '2026-04-18'::date, null)
on conflict do nothing;

-- -----------------------------------------------------------------------------
-- 8. suppliers
-- -----------------------------------------------------------------------------
insert into public.suppliers (id, name, contact_person, phone, categories) values
  ('SUP-001', 'Green Nursery & Saplings',    'Md. Yusuf',     '01712-445566', ARRAY['Plants','Saplings']),
  ('SUP-002', 'Bengal Irrigation Supplies',  'Selim Reza',    '01812-778899', ARRAY['Irrigation','Piping']),
  ('SUP-003', 'Dhaka Landscape Materials',   'Anwar Hossain', '01912-334422', ARRAY['Paving','Hardscape'])
on conflict (id) do nothing;

-- -----------------------------------------------------------------------------
-- 9. procurement_requests
-- -----------------------------------------------------------------------------
insert into public.procurement_requests (id, project_id, materials, request_date, status) values
  ('PRC-001', 'PRJ-001',
    '[{"name":"Neem saplings","quantity":"120 units"},{"name":"Mahogany saplings","quantity":"80 units"},{"name":"Irrigation pipe (2 inch)","quantity":"300 m"}]'::jsonb,
    '2026-03-03'::date, 'fulfilled'),
  ('PRC-002', 'PRJ-002',
    '[{"name":"Paver blocks","quantity":"600 sq ft"},{"name":"Ornamental shrubs","quantity":"150 units"}]'::jsonb,
    '2026-04-25'::date, 'ordered')
on conflict (id) do nothing;

-- -----------------------------------------------------------------------------
-- 10. supplier_purchase_orders
-- -----------------------------------------------------------------------------
insert into public.supplier_purchase_orders
  (id, procurement_request_id, supplier_id, items, cost, order_date, status)
values
  ('SPO-001', 'PRC-001', 'SUP-001',
    '[{"name":"Neem saplings","quantity":"120 units"},{"name":"Mahogany saplings","quantity":"80 units"}]'::jsonb,
    90000, '2026-03-04'::date, 'received'),
  ('SPO-002', 'PRC-001', 'SUP-002',
    '[{"name":"Irrigation pipe (2 inch)","quantity":"300 m"}]'::jsonb,
    135000, '2026-03-05'::date, 'received'),
  ('SPO-003', 'PRC-002', 'SUP-003',
    '[{"name":"Paver blocks","quantity":"600 sq ft"}]'::jsonb,
    210000, '2026-04-26'::date, 'partially-received')
on conflict (id) do nothing;

-- -----------------------------------------------------------------------------
-- 11. inventory_items
-- -----------------------------------------------------------------------------
insert into public.inventory_items (id, name, category, unit, current_stock, reorder_level) values
  ('INV-001', 'Neem Saplings',          'Plants',      'unit',   40,  20),
  ('INV-002', 'Irrigation Pipe (2 inch)','Hardware',    'meter', 150,  50),
  ('INV-003', 'Paver Blocks',           'Hardscape',   'sq ft', 300, 100),
  ('INV-004', 'Garden Soil (Premium)',  'Consumables', 'bag',    18,  25)
on conflict (id) do nothing;

-- -----------------------------------------------------------------------------
-- 12. inventory_transactions
-- -----------------------------------------------------------------------------
insert into public.inventory_transactions
  (item_id, type, quantity, txn_date, reason, project_id, spo_id)
values
  ('INV-001', 'addition',    120, '2026-03-04'::date, 'Received from Green Nursery & Saplings (SPO-001)', 'PRJ-001', 'SPO-001'),
  ('INV-001', 'deduction',    80, '2026-03-10'::date, 'Issued to PRJ-001',                                  'PRJ-001', null),
  ('INV-002', 'addition',    300, '2026-03-05'::date, 'Received from Bengal Irrigation Supplies (SPO-002)','PRJ-001', 'SPO-002'),
  ('INV-002', 'deduction',   150, '2026-03-12'::date, 'Issued to PRJ-001',                                  'PRJ-001', null),
  ('INV-003', 'addition',    300, '2026-04-27'::date, 'Partial delivery from Dhaka Landscape Materials (SPO-003)', 'PRJ-002', 'SPO-003'),
  ('INV-004', 'adjustment',   -4, '2026-06-01'::date, 'Damaged bags removed during monsoon storage check',  null,     null)
on conflict do nothing;

-- -----------------------------------------------------------------------------
-- 13. labour_assignments
-- -----------------------------------------------------------------------------
insert into public.labour_assignments (project_id, worker_type, count, assigned_date) values
  ('PRJ-001', 'General labourer', 8, '2026-03-01'::date),
  ('PRJ-001', 'Mason',            2, '2026-03-15'::date),
  ('PRJ-002', 'General labourer', 5, '2026-04-20'::date)
on conflict do nothing;

-- -----------------------------------------------------------------------------
-- 14. invoices
-- -----------------------------------------------------------------------------
insert into public.invoices
  (id, project_id, type, milestone_id, billing_period, base_amount, total_amount, status, issue_date)
values
  ('INVC-001', 'PRJ-001', 'milestone',  'M1', null,       730000, 730000, 'paid',           '2026-03-01'::date),
  ('INVC-002', 'PRJ-001', 'milestone',  'M2', null,       365000, 383000, 'partially-paid', '2026-06-15'::date),
  ('INVC-003', 'PRJ-002', 'milestone',  'M1', null,       490000, 490000, 'paid',           '2026-04-20'::date),
  ('INVC-004', 'PRJ-003', 'recurring',  null,'June 2026',  45000,  45000, 'paid',           '2026-06-30'::date),
  ('INVC-005', 'PRJ-003', 'recurring',  null,'July 2026',  45000,  51000, 'unpaid',         '2026-07-31'::date)
on conflict (id) do nothing;

-- -----------------------------------------------------------------------------
-- 15. invoice_ad_hoc_line_items
-- -----------------------------------------------------------------------------
insert into public.invoice_ad_hoc_line_items (invoice_id, description, amount) values
  ('INVC-002', 'Additional soil levelling (client requested)', 18000),
  ('INVC-005', 'Storm damage cleanup',                          6000)
on conflict do nothing;

-- -----------------------------------------------------------------------------
-- 16. invoice_payments
-- -----------------------------------------------------------------------------
insert into public.invoice_payments (invoice_id, amount, payment_date) values
  ('INVC-001', 730000, '2026-03-02'::date),
  ('INVC-002', 200000, '2026-06-20'::date),
  ('INVC-003', 490000, '2026-04-22'::date),
  ('INVC-004',  45000, '2026-07-02'::date)
on conflict do nothing;

-- -----------------------------------------------------------------------------
-- 17. mushak_chalans
-- -----------------------------------------------------------------------------
insert into public.mushak_chalans
  (id, chalan_date, client_name, description, amount, vat_amount, invoice_id)
values
  ('MSK-001', '2026-03-02'::date, 'Sumitomo Corporation', 'Advance payment - landscaping services', 730000, 109500, 'INVC-001'),
  ('MSK-002', '2026-04-22'::date, 'Aga Khan Foundation',  'Advance payment - landscaping services', 490000,  73500, 'INVC-003')
on conflict (id) do nothing;

-- =============================================================================
-- Done.
-- =============================================================================