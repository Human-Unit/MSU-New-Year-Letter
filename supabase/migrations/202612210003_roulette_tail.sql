-- V2/V3: at most 32768 bytes plus 45 bytes of framing in base64url,
-- minus the 24 characters that stay exclusively in the URL fragment.
begin;
set local lock_timeout = '3s';
alter table postcard_private.links
  drop constraint links_tail_check,
  add constraint links_tail_check
    check (char_length(tail) between 38 and 43727 and tail !~ '[^A-Za-z0-9_-]');
commit;
