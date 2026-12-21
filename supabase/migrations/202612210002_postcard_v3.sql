-- Apply after 202612210001. Existing cards retain their original expiry.
begin;
alter table postcard_private.links
  drop constraint links_version_check,
  add constraint links_version_check check (version in ('v2', 'v3')),
  add column created_at timestamptz generated always as
    (((expires_at at time zone 'UTC') - interval '720 hours') at time zone 'UTC') stored;
commit;
