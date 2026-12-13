# Supabase Database Alignment Audit

**Audit date:** 2026-12-11
**Branch inspected:** `fix-order-not-found`
**Access mode:** Repository inspection plus user-supplied read-only Supabase
schema metadata; no database rows were queried or changed by this audit.

## Executive summary

The application has eight directly accessed public tables and six report RPC
functions. All table queries and RPC calls found in the application use the
server-only `supabaseAdmin` service-role client. The anon-key browser/server
clients are used for Supabase Auth/session operations, not table queries.

There is no complete schema source in the repository. Live metadata for
columns, constraints, RLS, and policy definitions has been supplied from the
Supabase SQL Editor; indexes are still pending and the attempted row counts
returned `NULL`. The repo contains:

- `sql/wholesale.sql`: explicitly marked reference schema, defining
  `wholesale_members`, `wholesale_fee_payments`, and the `orders.price_type`
  definition only.
- `sql/admin_reports.sql`: six report function definitions and grants. It
  references `orders` and `order_items` but does not define those tables.
- `README.md`: says the report SQL must be installed manually.

Consequently, live columns, constraints, and RLS states/policies can be
compared, but indexes, actual row counts, and unused columns/tables cannot yet
be confirmed. The read-only SQL checklist below is included
here so the remaining live-schema checks can be run in the Supabase SQL Editor.

The live schema showed that admin order detail, status-update, and WhatsApp
handlers selected `orders.courier` and `orders.tracking_number`, neither of
which exists in the supplied column list. Those unsupported selections have
now been removed from the relevant API queries; the UI's dispatch message is
built from the dialog inputs and does not require persisted courier fields.
The live schema also confirms `orders.order_no` is unique; the cart's
one-second generator collision can therefore make duplicate order inserts
fail, not create ambiguous lookups.

## 1. Schema sources and live-schema availability

### Sources found

| Source | What it establishes | Limitations |
|---|---|---|
| `sql/wholesale.sql` | `wholesale_members` column definitions, primary/foreign keys and RLS enabled; `wholesale_fee_payments` definitions and keys; `orders.price_type` is text, non-null, default `retail`, constrained to `retail`/`wholesale`. | File says it is reference-only and not to run it. It defines no policies and is not a full database dump. |
| `sql/admin_reports.sql` | Defines `report_sales(date,date,text)`, `report_products(date,date,integer)`, `report_categories(date,date)`, `report_operations(date,date)`, `report_customers(date,date)`, and `report_customers_full_phones(date,date)`. It documents/report-queries columns on `orders` and `order_items`; grants execution to `service_role`, revoking it from `PUBLIC`, `anon`, and `authenticated`. | It is function SQL, not table DDL. It cannot establish the complete table schemas, policies, or indexes. |
| `README.md` | Documents that the reports SQL must be installed manually in the Supabase SQL Editor. | No other core-schema documentation found. |

No `supabase/migrations` directory, `schema.sql`, or generated database types
(`database.types.ts` or equivalent) were found.

### Live schema

The Supabase CLI is not installed globally or in `node_modules/.bin`, so I did
not run `npx supabase projects list`, `gen types`, or `db dump`: invoking `npx`
could install a package, contrary to the request to use an already-installed
CLI. No login, project linking, or remote schema access was attempted.

The user supplied live SQL Editor results for queries 1 (columns), 2
(constraints), 4 (RLS/policies), and 5 (row counts). These revealed one
confirmed application/schema mismatch: the original admin detail,
status-update, and WhatsApp API selections included `orders.courier` and
`orders.tracking_number`, but those columns are absent from the live column
list. The code queries were subsequently narrowed to live-defined columns.
The results also confirm that `orders.order_no` is `varchar NOT NULL` with a
unique constraint, resolving the uniqueness concern for order-number lookups.
All eight listed tables have RLS enabled. Only `testimonials` has a policy in
the results: permissive `SELECT USING (true)` for `anon` and `authenticated`.
The row-count query returned `NULL` for every table, which does not mean the
tables are empty. Query 3 (indexes) is still pending.

The supplied constraint query returned null referenced-table/column fields
for foreign keys because its `constraint_column_usage` join matched the
referenced table name to the referencing table name. The existence of the
listed FKs is still shown, but their targets need a corrected query (below).
The column query also omitted identity metadata, so a null `column_default`
does not prove a generated ID is missing.

### Read-only SQL checklist for the Supabase SQL Editor

Run these `SELECT` statements in the SQL Editor. They return schema metadata,
policy definitions, and aggregate counts only; they do not return table rows
or change data.

```sql
-- 1. Public columns, types, nullability, and defaults.
SELECT
  table_name,
  column_name,
  ordinal_position,
  data_type,
  udt_name,
  is_nullable,
  column_default,
  is_identity,
  identity_generation
FROM information_schema.columns
WHERE table_schema = 'public'
ORDER BY table_name, ordinal_position;

-- 2. Primary keys, unique constraints, and foreign keys.
SELECT
  tc.table_name,
  tc.constraint_name,
  tc.constraint_type,
  kcu.column_name,
  kcu.ordinal_position,
  ccu.table_name AS referenced_table,
  ccu.column_name AS referenced_column
FROM information_schema.table_constraints AS tc
LEFT JOIN information_schema.key_column_usage AS kcu
  ON kcu.constraint_catalog = tc.constraint_catalog
  AND kcu.constraint_schema = tc.constraint_schema
  AND kcu.constraint_name = tc.constraint_name
  AND kcu.table_name = tc.table_name
LEFT JOIN information_schema.constraint_column_usage AS ccu
  ON ccu.constraint_catalog = tc.constraint_catalog
  AND ccu.constraint_schema = tc.constraint_schema
  AND ccu.constraint_name = tc.constraint_name
  AND ccu.constraint_name = kcu.constraint_name
WHERE tc.constraint_schema = 'public'
  AND tc.constraint_type IN ('PRIMARY KEY', 'UNIQUE', 'FOREIGN KEY')
ORDER BY tc.table_name, tc.constraint_name, kcu.ordinal_position;

-- 3. Public indexes, including their indexed columns/expressions and predicates.
SELECT schemaname, tablename, indexname, indexdef
FROM pg_indexes
WHERE schemaname = 'public'
ORDER BY tablename, indexname;

-- 4. RLS enablement and policies for public tables.
SELECT
  t.schemaname,
  t.tablename,
  t.rowsecurity,
  p.policyname,
  p.permissive,
  p.roles,
  p.cmd,
  p.qual,
  p.with_check
FROM pg_tables AS t
LEFT JOIN pg_policies AS p
  ON p.schemaname = t.schemaname
  AND p.tablename = t.tablename
WHERE t.schemaname = 'public'
ORDER BY t.tablename, p.policyname;

-- 5. Exact aggregate row counts for this project's eight public tables.
--    Returns counts only, never table contents.
SELECT 'order_items' AS table_name, count(*) AS row_count FROM public.order_items
UNION ALL SELECT 'orders', count(*) FROM public.orders
UNION ALL SELECT 'profiles', count(*) FROM public.profiles
UNION ALL SELECT 'site_settings', count(*) FROM public.site_settings
UNION ALL SELECT 'testimonials', count(*) FROM public.testimonials
UNION ALL SELECT 'theme_schedule', count(*) FROM public.theme_schedule
UNION ALL SELECT 'wholesale_fee_payments', count(*) FROM public.wholesale_fee_payments
UNION ALL SELECT 'wholesale_members', count(*) FROM public.wholesale_members
ORDER BY table_name;
```

The earlier XML-based row-count query returned `NULL` for every table because
its XML extraction did not match the result structure; it did not establish
that the tables are empty. The replacement query above avoids that extraction.
Do not paste any table data.

## 2. Database clients and access model

| Client | Definition | Use found |
|---|---|---|
| Browser anon client | `lib/supabase.ts` uses `createBrowserClient` with the public URL and anon key. | Supabase Auth sign-in/out/session state only; no `.from()` or `.rpc()` table operations found from the browser client. |
| Server session client | `lib/supabase-server.ts` and `utils/supabase/middleware.ts` use `createServerClient` with the public URL/anon key and cookies. | `auth.getUser()` for identity/session checks; no table access found. |
| Service-role client | `lib/supabase-admin.ts` creates `supabaseAdmin` using `SUPABASE_SERVICE_ROLE_KEY`. | Every direct table query, mutation, and report RPC listed below. Server handlers perform their own user/admin checks and, for customer orders, an explicit `user_id` filter. Service-role calls normally bypass RLS; verify if any table uses `FORCE ROW LEVEL SECURITY`. |

`requireUser()` and `requireAdmin()` authenticate with the server session
client. Their presence does not change the fact that the subsequent table
operation uses the service-role client. No direct table use was found under
`components`, `context`, or `app/account`/`app/admin` pages; those surfaces use
server API routes and/or Auth.

## 3. Database access inventory

All entries below are service-role operations unless marked otherwise. “Select”
lists the columns requested; `*` means the code requests all columns. The
explicit `.eq`, `.in`, `.gte`, `.is`, ordering, pagination, and mutation fields
are recorded so they can be checked against the live schema.
No `.ilike()` calls were found in the inspected database-access scope.

### `orders`

| File / operation | Select, payload, filters, order |
|---|---|
| `app/api/orders/route.ts:22-27` GET | Selects `order_no, customer_name, phone, grand_total, status, created_at, confirmation_opened_at, price_type`; orders by `created_at DESC`. |
| `app/api/orders/route.ts:245-263` POST | Inserts `order_no, customer_name, phone, address, pincode, user_id, subtotal, shipping, grand_total, price_type, status`. `created_at` is omitted and relies on a database default. |
| `app/api/account/orders/route.ts:29-37` GET | Selects `order_no, status, grand_total, created_at` with exact count; filters `user_id = authenticated user`; orders `created_at DESC`; paginates with `.range(...)`. |
| `app/api/account/orders/[orderNo]/route.ts:26-38` GET | Selects `order_no, status, created_at, subtotal, shipping, grand_total, customer_name, phone, address, pincode, customer_update`; filters both `order_no = route param` and `user_id = authenticated user`; `.maybeSingle()`. |
| `app/api/order-details/[orderNo]/route.ts:21-38` GET | Selects `order_no, customer_name, phone, address, pincode, subtotal, shipping, grand_total, status, created_at, confirmation_opened_at, user_id, customer_update, courier, tracking_number, price_type`; filters `order_no = route param`; `.maybeSingle()`. |
| `app/api/order-status/route.ts:29-39` PATCH pre-read | Selects `status`; filters `order_no`; `.single()`. |
| `app/api/order-status/route.ts:64-78` PATCH update | Updates `status, updated_at`; filters `order_no`; returns order detail columns including `courier, tracking_number, price_type`. |
| `app/api/track-order/route.ts:86-105` POST | Selects `order_no, phone, status, created_at, subtotal, shipping, grand_total`; filters `order_no`; `.maybeSingle()`. Tracking validation normalizes input to uppercase and accepts `NH` followed by 14–18 digits. |
| `app/api/dashboard/route.ts:48-62` GET | Selects `order_no, customer_name, phone, grand_total, status, created_at`; orders `created_at DESC`; limits to 100. |
| `app/api/export/orders/route.ts:16-20` GET | Selects `order_no, customer_name, phone, status, grand_total, created_at`; orders `created_at DESC`. |
| `app/api/invoice/[orderNo]/route.ts:107-121` GET | Selects `*`; filters `order_no`; `.single()`. |
| `app/api/gst-invoice/[orderNo]/route.ts:386-402` GET | Selects `*`; filters `order_no`; `.single()`. |
| `app/api/admin/wholesale/[userId]/route.ts:64-72` GET | Selects `order_no, created_at, grand_total`; filters `user_id` and `price_type = 'wholesale'`; orders `created_at DESC`. |
| `app/api/admin/orders/[orderNo]/customer-update/route.ts:46-54` PUT | Updates `customer_update`; filters `order_no`; returns `order_no, customer_update`; `.maybeSingle()`. |
| `app/api/admin/orders/[orderNo]/whatsapp/route.ts:17-29` POST helper | Updates `confirmation_opened_at`; filters `order_no` and `confirmation_opened_at IS NULL`; returns `confirmation_opened_at`; `.maybeSingle()`. If no row was updated, it re-reads `confirmation_opened_at` filtered by `order_no`. |
| `app/api/admin/orders/[orderNo]/whatsapp/route.ts:90-108` GET | Selects `order_no, status, phone, customer_name, subtotal, shipping, grand_total, address, pincode, courier, tracking_number, price_type`; filters `order_no`; `.maybeSingle()`. |
| `app/api/admin/reports/[report]/route.ts` and `app/api/admin/reports/export/route.ts` | RPC reports read `orders` in SQL; see the RPC inventory below and `sql/admin_reports.sql`. |

### `order_items`

| File / operation | Select, payload, filters, order |
|---|---|
| `app/api/orders/route.ts:164-224,271-281` POST | Constructs and inserts `order_no, product_name, quantity, price, amount, product_id, category`. |
| `app/api/account/orders/route.ts:46-57` GET | Selects `order_no, quantity`; filters `.in('order_no', orderNumbers)` to calculate per-order item counts. |
| `app/api/account/orders/[orderNo]/route.ts:43-50` GET | Selects `product_name, quantity, price, amount`; filters `order_no`; orders by `id ASC`. |
| `app/api/order-details/[orderNo]/route.ts:45-53` GET | Selects `product_name, quantity, price, amount`; filters `order_no`; orders by `id ASC`. |
| `app/api/track-order/route.ts:133-145` POST | Selects `product_name, quantity, price, amount`; filters `order_no`; orders by `id ASC`. |
| `app/api/export/orders/route.ts:21-24` GET | Selects `order_no, product_name, quantity, price, amount`; orders by `order_no`. |
| `app/api/invoice/[orderNo]/route.ts:124-128` GET | Selects `*`; filters `order_no`; orders by `id`. |
| `app/api/gst-invoice/[orderNo]/route.ts:417-420` GET | Selects `*`; filters `order_no`; orders by `id`. |
| `app/api/admin/orders/[orderNo]/whatsapp/route.ts:122-126` GET | Selects `product_name, quantity, amount`; filters `order_no`; orders by `id ASC`. |
| `app/api/admin/reports/[report]/route.ts`, `app/api/admin/reports/export/route.ts` | Report RPC SQL joins on `order_no` and reads `quantity`, `amount`, `category`, `product_name`, and `product_id`; see below. |

### Other tables

| Table | Files and access details |
|---|---|
| `profiles` | `app/api/account/profile/route.ts:27-34` GET selects `id, full_name, phone, address, pincode, created_at, updated_at`, filters `id = authenticated user`, `.maybeSingle()`. Lines 118-136 upsert those profile fields plus `updated_at`, with `onConflict: 'id'`, and returns the same columns. `app/api/account/delete/route.ts:41-45` deletes a profile filtered by `id`. |
| `wholesale_members` | `lib/wholesale.ts:36-40` selects `status, valid_until`, filters `user_id`. `app/api/wholesale/request/route.ts:20-25,118-150` reads `status`; updates `business_name, gstin, phone, city, note, status, updated_at` filtered by `user_id` and `status`; or inserts `user_id` plus those request fields. `app/api/admin/wholesale/route.ts:7-22` selects `user_id, status, business_name, city, phone, valid_until, fee_amount, fee_reference, fee_paid_at, created_at`, orders `created_at DESC`, paginates. `app/api/admin/wholesale/count/route.ts:13-16` counts `user_id` filtered by `status`. `app/api/admin/wholesale/[userId]/route.ts:31-44,143-153` reads member fields and updates `admin_notes, updated_at` filtered by `user_id`. `app/api/admin/wholesale/[userId]/action/route.ts:103-137,245-264` reads `user_id, status, business_name, valid_until`; revoke/reinstate updates `status, updated_at`; activate/renew updates `status, fee_amount, fee_reference, fee_paid_at, valid_from, valid_until, approved_by, approved_at, updated_at`, filtered by `user_id` and current `status`. |
| `wholesale_fee_payments` | `app/api/admin/wholesale/[userId]/route.ts:57-63` selects `id, amount, reference, paid_at, valid_until, recorded_by, business_name`, filters `user_id`, orders `paid_at DESC`. `app/api/admin/wholesale/[userId]/action/route.ts:228-242` inserts `user_id, business_name, amount, reference, paid_at, valid_until, recorded_by`; selects `id`. Lines 266-270 delete a failed payment by `id`. |
| `site_settings` | `lib/themeConfig.ts:136-140` selects `value`, filters `key = 'theme'`, `.maybeSingle()`. `app/api/admin/theme/route.ts:90-96` selects `key, value, updated_at, updated_by`, same key filter. Lines 198-219 upsert those four fields, with a JSON settings object in `value`, `onConflict: 'key'`, then `.single()`. |
| `theme_schedule` | `lib/themeConfig.ts:141-145` selects `theme, start_date, end_date, greeting`, filters `end_date >= yesterday`, orders `start_date DESC`. `app/api/admin/theme/route.ts:37-45` and `app/api/admin/theme/schedule/route.ts:38-41` select `id, theme, start_date, end_date, greeting, created_by, created_at`, order by `created_at DESC, id DESC`, paginate; insert `theme, start_date, end_date, greeting, created_by`. `app/api/admin/theme/schedule/[id]/route.ts:39-46,69-76` updates `theme, start_date, end_date, greeting` or deletes, both filtered by `id`. |
| `testimonials` | `app/api/testimonials/route.ts:20-26` selects `id, customer_name, customer_location, product_name, rating, review, created_at`, orders `created_at DESC`. Lines 67-81 inserts `customer_name, customer_location, product_name, rating, review` and returns those columns. Lines 115-122 deletes by `id`. The public POST/GET handlers use `supabaseAdmin`; POST does not require an authenticated user. |

### RPCs

| Function | Callers and arguments | Definition source |
|---|---|---|
| `report_sales` | `app/api/admin/reports/[report]/route.ts:87-91` and `app/api/admin/reports/export/route.ts:85-89`: `p_from`, `p_to`, `p_group`. | `sql/admin_reports.sql:4`; reads `orders` and `order_items`. |
| `report_products` | `[report]/route.ts:114-118`; export route around line 143: `p_from`, `p_to`, `p_limit`. | `sql/admin_reports.sql:188`; reads `orders` and `order_items`. |
| `report_categories` | `[report]/route.ts:133-136`; export route around line 163: `p_from`, `p_to`. | `sql/admin_reports.sql:234`; reads `orders` and `order_items`. |
| `report_operations` | `[report]/route.ts:149-152`; export route around line 254: `p_from`, `p_to`. | `sql/admin_reports.sql:270`; reads `orders`. |
| `report_customers` | `[report]/route.ts:188-191`; export route around line 180: `p_from`, `p_to`. | `sql/admin_reports.sql:377`; reads `orders`. |
| `report_customers_full_phones` | `app/api/admin/reports/export/route.ts:210-213`: `p_from`, `p_to`. | `sql/admin_reports.sql:507`; reads `orders`. |

The call names and argument names/types agree with the function signatures in
the checked-in SQL. The SQL revokes execution from public/anon/authenticated
and grants it to `service_role`, matching the caller client.

## 4. Comparison, types, constraints, and RLS

### Confirmable alignment

- The checked-in wholesale reference schema matches the fields the wholesale
  code reads and writes. `wholesale_members.user_id` is a UUID primary key
  referencing `auth.users(id)`; its `status` is non-null text constrained to
  `requested`, `active`, or `revoked`. The code uses those values and filters
  the membership by `user_id`.
- The reference schema's `valid_from` and `valid_until` are `date`; application
  code treats them as `YYYY-MM-DD` strings, which is the expected PostgREST
  representation for a PostgreSQL `date`.
- The checked-in `wholesale_fee_payments` fields line up with the payment
  insert and history select. Its `created_at` is default-managed and is not
  explicitly selected or written by application code.
- The `orders.price_type` reference matches the `retail`/`wholesale` values
  written and filtered by the app.
- The order-number key naming is consistent in current code: API payload field
  is `orderNo`, while database reads/writes and list results use `order_no`.
  Lists build links from `order.order_no`; details filter `orders.order_no`.
  The shared path helper URL-encodes the string before placing it in a path
  segment, and Next route params are read as decoded strings.
- No confirmed snake_case/camelCase database-column mismatch was found in the
  inspected table queries.
- Live schema output confirms `orders.order_no` is non-null
  `character varying` and has a unique constraint (`orders_order_no_key`).
  This supports the code's string lookups and means duplicate generated order
  numbers fail during insertion rather than making detail lookups ambiguous.
- The live `orders` columns shown include `id` as non-null `bigint` with a
  sequence default, `created_at`/`updated_at` as nullable `timestamp without
  time zone`, and `confirmation_opened_at` as nullable `timestamp with time
  zone`. Numeric order totals are `numeric`; `status` is nullable
  `character varying`; `price_type` is non-null `text`.
- Live `order_items.order_no` is non-null `character varying`, matching
  `orders.order_no`'s type, but no foreign key for it appears in the supplied
  constraints. The `order_items` table has a primary key on `id`.
- Live `site_settings.value` is non-null `jsonb`, matching the application's
  JSON settings object. The live wholesale columns shown align with
  `sql/wholesale.sql`.

### Not confirmable without the live schema

- No missing live table or RPC is confirmed. One missing-live-column mismatch
  is confirmed below.
- `testimonials.id` has no `column_default` in the supplied result, while
  inserts omit `id`. The result did not include `is_identity`; this may be an
  identity column even though `column_default` is null, so a missing ID
  generator is not confirmed.
- `sql/admin_reports.sql:1-2` documents that the order API omits `created_at`
  and relies on a database default, with the stored timestamp intended as an
  Asia/Kolkata wall time in a timestamp-without-time-zone column. This is a
  comment/assumption rather than a complete live column definition; compare it
  against the SQL result and the app's date parsing before relying on it.
- The supplied result confirms `orders.created_at` is nullable, while admin
  order list/dashboard code types and formats it as a string/date
  (`app/admin/orders/page.tsx:14,203`, `app/admin/page.tsx:13,168`,
  `app/api/dashboard/route.ts:69`). Existing rows with NULL timestamps can
  display an invalid date and are excluded by date-range comparisons in
  dashboard calculations.
- The supplied result confirms `testimonials.rating` is nullable, while
  `components/TestimonialsList.tsx:12` declares it as non-null `number`.
  The public insert validates a numeric rating, but legacy/manual rows may
  still be null and need a rendering check.
- Remaining live nullability constraints versus code assumptions, except for
  the columns explicitly called out here and the wholesale definitions above.
- All tables/columns not referenced by the app, and tables with no code use.
  The repository is not a complete schema inventory. In the partial wholesale
  reference, all `wholesale_members` fields are referenced by the code, while
  `wholesale_fee_payments.created_at` is only database-defaulted.
- Actual indexes and row counts. The supplied RLS and constraint results are
  summarized below; live RPC existence was not checked.

### Index and uniqueness requirements to verify

`orders.order_no` is looked up repeatedly and used to join `order_items`.
The supplied constraints confirm it is non-null and unique. Verify via query
3 that the unique constraint is backed by the expected index, and whether
`order_items.order_no` has an index and a foreign key to `orders.order_no` if
that relationship is intended. Also check indexes on `orders.user_id`,
`orders.created_at`, `orders.price_type`, `order_items.id`, and
`wholesale_fee_payments.user_id/paid_at`. The code may still function without
all of these indexes, but lookup/list performance can degrade. No index
absence can be asserted until the live index result is available.

### RLS and row reachability

The supplied live result reports RLS enabled on all eight public tables. Only
`testimonials` has a policy: permissive SELECT with `USING (true)` for
`anon` and `authenticated`. The other seven tables have no policies in the
result, so direct anon/authenticated table access is denied by RLS by default.
All application table queries use `supabaseAdmin`, which normally bypasses
RLS; verify whether `FORCE ROW LEVEL SECURITY` is enabled if service-role
queries unexpectedly fail.

| Table | RLS/policies from live result | Client reachability in code |
|---|---|---|
| `orders` | Enabled; no policy returned. | Service role. Customer detail also filters on authenticated `user_id`; admin routes call `requireAdmin()`. |
| `order_items` | Enabled; no policy returned. | Service role. Queries are server-side and generally follow an order lookup/authorization path. |
| `profiles` | Enabled; no policy returned. | Service role after `requireUser()`, with profile `id` filtered to that user's ID. |
| `wholesale_members` | Enabled; no policy returned. | Service role; request endpoints require a user, administrative endpoints require an admin. |
| `wholesale_fee_payments` | Enabled; no policy returned. | Service role in admin-only member-history/action handlers. |
| `site_settings` | Enabled; no policy returned. | Service role; public theme rendering reads settings, admin writes require `requireAdmin()`. |
| `theme_schedule` | Enabled; no policy returned. | Service role; public theme rendering reads schedules, admin mutation handlers require `requireAdmin()`. |
| `testimonials` | Enabled; public SELECT policy for `anon` and `authenticated`, predicate `true`; no other policy returned. | Service role. Public GET/POST are unauthenticated at route level; DELETE requires `requireAdmin()`. |

No browser anon-key table query was found. All application table access uses
the service role, so policy mistakes would not necessarily stop these server
calls; endpoint authorization and explicit filters are the application-level
protections. The public testimonial handlers use the service-role key, so
their validation and public-read/write intent should be reviewed independently
of RLS.

No table in the result has RLS disabled. Seven tables have RLS enabled with no
policy returned. This is safe-default behavior for direct anon/authenticated
access; server-side service-role code can still reach them. The public
testimonials GET policy returns all rows to anon/authenticated users, matching
the public list behavior. Public testimonial POST is routed through an
unauthenticated API endpoint using service role, so table RLS does not
constrain that endpoint; its request validation is the effective write gate.

## 5. Order lookup / “Order not found” trace

1. **Database key used by lists:** account and admin order lists select
   `order_no`. Their detail links are built from `order.order_no` and URL
   encode it (`app/account/orders/page.tsx:143-150`,
   `app/admin/orders/page.tsx:170-176`, and the admin dashboard shortcut).
2. **Detail page parameter:** Next decodes the path segment into `orderNo`.
   The customer and admin pages pass it through the shared
   `encodeOrderNumberPathSegment()` helper when calling their detail API.
3. **Database filters:** the customer detail API filters on both
   `orders.order_no = orderNo` and `orders.user_id = authenticated user`
   (`app/api/account/orders/[orderNo]/route.ts:26-35`). The admin detail API
   filters `orders.order_no = orderNo`
   (`app/api/order-details/[orderNo]/route.ts:21-27`).
4. **Clients and RLS:** both handlers query with `supabaseAdmin`, after
   customer/admin authentication checks. RLS on those table calls is normally
   bypassed by service role; customer ownership is separately enforced by the
   explicit `user_id` filter. Live RLS is enabled on `orders` with no policy
   returned; that does not block the service-role query.
5. **Current not-found behavior:** admin detail uses `.maybeSingle()`, returns
   404 only for an empty row, and returns 500 for a query error. Customer
   detail likewise separates query errors from no matching order. Thus a true
   empty result is distinguished from a database error in both detail APIs.
6. **Database type/format:** the live result says `orders.order_no` is
   `character varying NOT NULL`; `order_items.order_no` is also
   `character varying NOT NULL`. Code treats both as strings. The cart
   currently generates `NH` + local year/month/day/hour/minute/second +
   literal `0001` (`components/Cart.tsx:159-173`), i.e. 18 digits after the
   `NH` prefix. Tracking uppercases input and accepts `NH` plus 14–18 digits
   (`lib/order-tracking.ts:153-158`). Existing stored values were not queried.
7. **Uniqueness:** the `0001` suffix is constant. Orders generated in the same
   second collide. The live schema confirms `orders.order_no` is unique, so
   the duplicate insert should fail instead of allowing ambiguous detail
   lookups. The unique index definition itself is still pending query 3.

The current list/detail field mapping is internally consistent, so this audit
does not find a remaining `order_no` versus `id` mismatch in the detail path.
The confirmed generator collision is a separate risk that can cause insert or
lookup failures. No live rows were inspected.

## 6. Query error and empty-result handling

| File / lines | Finding |
|---|---|
| `app/api/invoice/[orderNo]/route.ts:107-118` | Any `.single()` error, including a database/query failure, is returned as HTTP 404 “Order not found”. This hides the distinction between absent data and an actual query error. |
| `app/api/invoice/[orderNo]/route.ts:124-128` | The order-item query destructures only `data`; its error is ignored. The PDF may be generated without items when the query fails. |
| `app/api/gst-invoice/[orderNo]/route.ts:386-402` | The order `.single()` error is treated as “Order not found” (404), masking query failures. |
| `app/api/order-status/route.ts:29-40` | A failed pre-read and a genuinely absent order are both reported as 404. |
| `lib/themeConfig.ts:148-164` | Query errors are logged and converted to fallback theme configuration. This is intentional resilience but makes a database failure look like a successful default theme to callers. |
| `app/api/admin/theme/route.ts:37-47` | `loadAllScheduleRows` returns only `failed: true` on query error and discards the underlying error details; caller returns a generic 500 rather than silently succeeding. |

Other reviewed paths such as account order/profile APIs, admin order detail,
wholesale routes, order tracking, exports, and RPC report handlers check the
Supabase `error` field and return/report a failure rather than treating it as
an empty success. Some intentionally log only a generic message, avoiding
customer data in logs.

## 7. Severity-ranked findings and suggested actions

These are source-confirmed findings, confirmed live-schema mismatches, and
remaining verification gaps. The missing-column query mismatch has been fixed
in the current branch; no database schema changes were made.

| Severity | File / lines | Finding | Suggested action |
|---|---|---|---|
| **Resolved in this change** | `app/api/order-details/[orderNo]/route.ts:23-27`; `app/api/order-status/route.ts:71-73`; `app/api/admin/orders/[orderNo]/whatsapp/route.ts:93-97` | Live schema has no `orders.courier` or `orders.tracking_number`. These columns were removed from the API select lists; the admin detail fetch and status response no longer depend on columns absent from the database. | No database change is required for these reads. Courier/tracking values entered in the dispatch dialog are used to compose the WhatsApp message, not persisted. |
| **Medium** | `components/Cart.tsx:159-173` | Order number generation has one-second resolution and a constant `0001` suffix, so orders created in the same second collide. The live unique constraint prevents duplicate rows but turns collisions into failed order creation. | Generate collision-resistant order numbers and report/retry unique-violation errors explicitly. |
| **Medium** | `sql/wholesale.sql:1-38`; missing core schema sources | The repository lacks a complete authoritative schema/types source for all eight directly accessed tables. Live columns, constraints, and RLS results are supplied; live indexes, actual counts, and identity metadata remain unknown. | Run query 3, the corrected row-count query, and query 1 with identity fields; compare the results with the inventory above. Add generated types/migrations as a future source-of-truth improvement, if desired. |
| **Medium** | `orders.created_at` live schema; `app/admin/orders/page.tsx:14,203`; `app/admin/page.tsx:13,168`; `app/api/dashboard/route.ts:69` | The live column is nullable, but list/dashboard code assumes a usable timestamp string. | Either make the column non-null after validating existing data and providing a default, or handle null timestamps explicitly in types/rendering/range calculations. |
| **Medium** | `app/api/invoice/[orderNo]/route.ts:107-128`; `app/api/gst-invoice/[orderNo]/route.ts:386-402`; `app/api/order-status/route.ts:29-40` | Query failures can be represented as not-found; the PDF invoice item query ignores its error. The GST invoice does check item errors. | Return 404 only for an empty result, return 5xx for query errors, and check the PDF invoice item error before rendering. |
| **Low** | `order_items.order_no` live schema; order insert at `app/api/orders/route.ts:271-281` | The supplied constraints show no FK from order items to `orders.order_no`; a failure during the separate item insert can leave an order without its items, and orphan items are not prevented by the database. | Verify intended relationship and add a foreign key if appropriate; consider an atomic database operation/transaction for header and item creation. |
| **Low** | `components/TestimonialsList.tsx:12`; live `testimonials.rating` | The live rating column is nullable, but the client type declares a non-null number. | Handle nullable ratings in the UI type/rendering or make the column non-null after validating existing rows. |
| **Low** | `app/api/testimonials/route.ts:35-91`; live `testimonials` policies | RLS permits public SELECT but has no public INSERT policy; however, POST writes through service role and is unauthenticated at the route. RLS therefore does not limit public submissions. | Confirm public submissions are intended and retain robust validation/abuse controls; do not add a direct table INSERT policy unless browser-side inserts are intended. |
| **Low** | `lib/themeConfig.ts:148-164` | A database failure is logged and converted to fallback settings. This can hide configuration/schema drift from the page while keeping the site rendered. | Keep the fallback if intentional, but add an observable health signal/alert for repeated load failures. |

No **Critical** finding was confirmed. The **High** mismatch caused by
selecting missing courier/tracking columns was confirmed and fixed in this
branch. `orders.order_no` uniqueness and RLS states/policies were confirmed.
Indexes, actual row counts, and identity metadata remain pending.

## 8. Tables, key columns, and code users

| Table | Key/lookup columns used by code | Code files using it |
|---|---|---|
| `orders` | `order_no` (unique, non-null; used by detail/status/tracking/invoice paths and joins), `id` primary key, `user_id`, `created_at`, `price_type`. `courier` and `tracking_number` are absent from the live column list and no longer selected by the affected APIs. | `app/api/orders/route.ts`; `app/api/account/orders/route.ts`; `app/api/account/orders/[orderNo]/route.ts`; `app/api/order-details/[orderNo]/route.ts`; `app/api/order-status/route.ts`; `app/api/track-order/route.ts`; `app/api/dashboard/route.ts`; `app/api/export/orders/route.ts`; `app/api/invoice/[orderNo]/route.ts`; `app/api/gst-invoice/[orderNo]/route.ts`; `app/api/admin/wholesale/[userId]/route.ts`; `app/api/admin/orders/[orderNo]/customer-update/route.ts`; `app/api/admin/orders/[orderNo]/whatsapp/route.ts`; report RPC SQL. |
| `order_items` | `order_no`, `id` (ordering); relationship constraint/index unknown. | `app/api/orders/route.ts`; both account order APIs; admin order details; tracking; export; both invoice APIs; admin WhatsApp; report RPC SQL. |
| `profiles` | `id` (matches authenticated user ID, upsert conflict key). | `app/api/account/profile/route.ts`; `app/api/account/delete/route.ts`. |
| `wholesale_members` | `user_id` primary key in reference; `status` for state/count, `valid_until`. | `lib/wholesale.ts`; `app/api/wholesale/request/route.ts`; `app/api/admin/wholesale/route.ts`; `app/api/admin/wholesale/count/route.ts`; `app/api/admin/wholesale/[userId]/route.ts`; `app/api/admin/wholesale/[userId]/action/route.ts`. |
| `wholesale_fee_payments` | `id` primary key and `user_id` foreign key in reference; history ordered by `paid_at`. | `app/api/admin/wholesale/[userId]/route.ts`; `app/api/admin/wholesale/[userId]/action/route.ts`. |
| `site_settings` | `key` (`theme` lookup/upsert conflict key). | `lib/themeConfig.ts`; `app/api/admin/theme/route.ts`. |
| `theme_schedule` | `id`; date range on `end_date`; sorting on `start_date`/`created_at`. | `lib/themeConfig.ts`; `app/api/admin/theme/route.ts`; `app/api/admin/theme/schedule/route.ts`; `app/api/admin/theme/schedule/[id]/route.ts`. |
| `testimonials` | `id`; sorting on `created_at`. | `app/api/testimonials/route.ts`. |

There are no direct public-table queries in `components`, `context`,
`middleware`, or account/admin page components. `middleware` performs Auth
session checks only.
