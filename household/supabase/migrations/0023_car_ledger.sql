create table public.car_expenses (
  id uuid primary key default gen_random_uuid(),
  category text not null check (category in ('down_payment', 'purchase_fees', 'accessories', 'installments')),
  date date not null,
  amount bigint not null check (amount between 1 and 999999999999),
  paid_by text not null check (paid_by in ('daniel', 'adel')),
  split_daniel smallint not null default 60 check (split_daniel between 0 and 100),
  note text
);

create table public.car_transfers (
  id uuid primary key default gen_random_uuid(),
  date date not null,
  amount bigint not null check (amount between 1 and 999999999999),
  from_member text not null check (from_member in ('daniel', 'adel'))
);

alter table public.car_expenses enable row level security;
alter table public.car_transfers enable row level security;

create policy "household members only" on public.car_expenses
  for all to authenticated using (public.is_household_member())
  with check (public.is_household_member());

create policy "household members only" on public.car_transfers
  for all to authenticated using (public.is_household_member())
  with check (public.is_household_member());

grant select, insert, update, delete on public.car_expenses, public.car_transfers to authenticated;

create function public.get_car_ledger()
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select jsonb_build_object(
    'expenses', coalesce((
      select jsonb_agg(e order by e.date desc, e.id desc) from public.car_expenses e
    ), '[]'::jsonb),
    'transfers', coalesce((
      select jsonb_agg(t order by t.date desc, t.id desc) from public.car_transfers t
    ), '[]'::jsonb)
  );
$$;

revoke execute on function public.get_car_ledger() from public, anon;
grant execute on function public.get_car_ledger() to authenticated;
