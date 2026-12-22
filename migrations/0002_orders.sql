create table if not exists orders (
  id text primary key,
  customer_name text not null,
  phone text not null,
  address text not null,
  note text not null default '',
  payment text not null,
  items_json text not null,
  total integer not null,
  status text not null default 'new',
  sheet_synced boolean not null default false,
  sheet_error text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists orders_created_at_idx on orders (created_at desc);

create table if not exists shop_settings (
  key text primary key,
  value text not null
);
