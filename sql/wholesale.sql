-- Reference schema only. The tables already exist; do not run this file against
-- the current database.

create table public.wholesale_members (
  user_id uuid primary key references auth.users(id) on delete cascade,
  status text not null default 'requested' check (status in ('requested','active','revoked')),
  business_name text,
  gstin text,
  phone text,
  city text,
  note text,
  fee_amount numeric,
  fee_reference text,
  fee_paid_at timestamptz,
  valid_from date,
  valid_until date,
  approved_by text,
  approved_at timestamptz,
  admin_notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.wholesale_members enable row level security;

create table public.wholesale_fee_payments (
  id bigint generated always as identity primary key,
  user_id uuid references auth.users(id) on delete set null,
  business_name text,
  amount numeric not null check (amount >= 0),
  reference text,
  paid_at timestamptz not null default now(),
  valid_until date not null,
  recorded_by text,
  created_at timestamptz not null default now()
);

alter table public.wholesale_fee_payments enable row level security;

-- Existing orders-table column definition:
-- price_type text not null default 'retail'
--   check (price_type in ('retail', 'wholesale'))
