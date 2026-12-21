-- Dedicated storage for expiring postcard references. Payload prefixes never arrive here.
create schema if not exists postcard_private;
revoke all on schema postcard_private from public, anon, authenticated;
create table postcard_private.links (
  id text primary key check (id ~ '^[A-Za-z0-9_-]{16}$'),
  design text not null check (design ~ '^[0-9a-f][0-2]$'),
  version text not null check (version in ('v2','v3')),
  tail text not null check (char_length(tail) between 38 and 2048 and tail !~ '[^A-Za-z0-9_-]'),
  expires_at timestamptz not null
);
alter table postcard_private.links enable row level security;
create index on postcard_private.links (expires_at);
create table postcard_private.link_buckets (
  bucket text primary key check (bucket ~ '^[a-f0-9]{64}

create function public.postcard_create(p_id text, p_design text, p_version text, p_tail text, p_bucket text, p_limit integer)
returns timestamptz language plpgsql security definer set search_path = '' set lock_timeout = '1500ms'
as $
declare
  cutoff timestamptz;
  count_in_bucket integer;
begin
  perform pg_catalog.pg_advisory_xact_lock(926704820331::bigint);
  delete from postcard_private.links where expires_at <= pg_catalog.clock_timestamp();
  if (select count(*) from postcard_private.links) >= 1000 then return null; end if;
  delete from postcard_private.link_buckets where expires_at <= pg_catalog.clock_timestamp();
  if p_bucket is null or p_bucket !~ '^[a-f0-9]{64} pg_catalog.clock_timestamp() + interval '720 hours';
  insert into postcard_private.links values (p_id, p_design, p_version, p_tail, cutoff);
  return cutoff;
end;
$$;
create function public.postcard_read(p_id text)
returns table (design text, version text, tail text, expires_at timestamptz)
language sql security definer set search_path = ''
as $$
  select l.design,l.version,l.tail,l.expires_at from postcard_private.links l
  where l.id = p_id and l.expires_at > pg_catalog.statement_timestamp()
$$;
revoke all on function public.postcard_create(text,text,text,text,text,integer) from public, anon, authenticated;
revoke all on function public.postcard_read(text) from public, anon, authenticated;
grant execute on function public.postcard_create(text,text,text,text,text,integer) to service_role;
grant execute on function public.postcard_read(text) to service_role;

create extension if not exists pg_cron;
select cron.schedule('postcard-expiry-cleanup', '17 3 * * *',
  'DELETE FROM postcard_private.links WHERE expires_at <= statement_timestamp(); DELETE FROM postcard_private.link_buckets WHERE expires_at <= statement_timestamp()');
),
  expires_at timestamptz not null,
  issued integer not null check (issued between 1 and 30)
);
alter table postcard_private.link_buckets enable row level security;
create index on postcard_private.link_buckets (expires_at);

create function public.postcard_create(p_id text, p_design text, p_version text, p_tail text, p_bucket text, p_limit integer)
returns timestamptz language plpgsql security definer set search_path = ''
as $$
declare
  cutoff timestamptz;
begin
  perform pg_catalog.pg_advisory_xact_lock(926704820331::bigint);
  delete from postcard_private.links where expires_at <= pg_catalog.clock_timestamp();
  if (select count(*) from postcard_private.links) >= 1000 then return null; end if;
  cutoff := pg_catalog.clock_timestamp() + interval '720 hours';
  insert into postcard_private.links values (p_id, p_design, p_version, p_tail, cutoff);
  return cutoff;
end;
$$;
create function public.postcard_read(p_id text)
returns table (design text, version text, tail text, expires_at timestamptz)
language sql security definer set search_path = ''
as $$
  select l.design,l.version,l.tail,l.expires_at from postcard_private.links l
  where l.id = p_id and l.expires_at > pg_catalog.statement_timestamp()
$$;
revoke all on function public.postcard_create(text,text,text,text,text,integer) from public, anon, authenticated;
revoke all on function public.postcard_read(text) from public, anon, authenticated;
grant execute on function public.postcard_create(text,text,text,text,text,integer) to service_role;
grant execute on function public.postcard_read(text) to service_role;

create extension if not exists pg_cron;
select cron.schedule('postcard-expiry-cleanup', '17 3 * * *',
  'DELETE FROM postcard_private.links WHERE expires_at <= statement_timestamp()');
 or p_limit is null or p_limit not between 1 and 30
  then raise exception 'invalid bucket'; end if;
  insert into postcard_private.link_buckets as b values
    (p_bucket, pg_catalog.date_trunc('hour', pg_catalog.clock_timestamp(), 'UTC') + interval '1 hour', 1)
  on conflict (bucket) do update set issued = b.issued + 1
    where b.issued < p_limit
  returning issued into count_in_bucket;
  if count_in_bucket is null then return null; end if;
  cutoff := pg_catalog.clock_timestamp() + interval '720 hours';
  insert into postcard_private.links values (p_id, p_design, p_version, p_tail, cutoff);
  return cutoff;
end;
$$;
create function public.postcard_read(p_id text)
returns table (design text, version text, tail text, expires_at timestamptz)
language sql security definer set search_path = ''
as $$
  select l.design,l.version,l.tail,l.expires_at from postcard_private.links l
  where l.id = p_id and l.expires_at > pg_catalog.statement_timestamp()
$$;
revoke all on function public.postcard_create(text,text,text,text,text,integer) from public, anon, authenticated;
revoke all on function public.postcard_read(text) from public, anon, authenticated;
grant execute on function public.postcard_create(text,text,text,text,text,integer) to service_role;
grant execute on function public.postcard_read(text) to service_role;

create extension if not exists pg_cron;
select cron.schedule('postcard-expiry-cleanup', '17 3 * * *',
  'DELETE FROM postcard_private.links WHERE expires_at <= statement_timestamp()');
),
  expires_at timestamptz not null,
  issued integer not null check (issued between 1 and 30)
);
alter table postcard_private.link_buckets enable row level security;
create index on postcard_private.link_buckets (expires_at);

create function public.postcard_create(p_id text, p_design text, p_version text, p_tail text, p_bucket text, p_limit integer)
returns timestamptz language plpgsql security definer set search_path = ''
as $$
declare
  cutoff timestamptz;
begin
  perform pg_catalog.pg_advisory_xact_lock(926704820331::bigint);
  delete from postcard_private.links where expires_at <= pg_catalog.clock_timestamp();
  if (select count(*) from postcard_private.links) >= 1000 then return null; end if;
  cutoff := pg_catalog.clock_timestamp() + interval '720 hours';
  insert into postcard_private.links values (p_id, p_design, p_version, p_tail, cutoff);
  return cutoff;
end;
$$;
create function public.postcard_read(p_id text)
returns table (design text, version text, tail text, expires_at timestamptz)
language sql security definer set search_path = ''
as $$
  select l.design,l.version,l.tail,l.expires_at from postcard_private.links l
  where l.id = p_id and l.expires_at > pg_catalog.statement_timestamp()
$$;
revoke all on function public.postcard_create(text,text,text,text,text,integer) from public, anon, authenticated;
revoke all on function public.postcard_read(text) from public, anon, authenticated;
grant execute on function public.postcard_create(text,text,text,text,text,integer) to service_role;
grant execute on function public.postcard_read(text) to service_role;

create extension if not exists pg_cron;
select cron.schedule('postcard-expiry-cleanup', '17 3 * * *',
  'DELETE FROM postcard_private.links WHERE expires_at <= statement_timestamp()');
