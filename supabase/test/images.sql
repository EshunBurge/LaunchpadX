-- Who may open a picture. Raises an error if a rule is broken.
insert into auth.users values ('77777777-7777-7777-7777-777777777777', 'ida@example.com', '{"lpx_name":"Ida","lpx_username":"ida","lpx_adult":true,"lpx_terms":true}'),
  ('88888888-8888-8888-8888-888888888888', 'jo@example.com', '{"lpx_name":"Jo","lpx_username":"jo","lpx_adult":true,"lpx_terms":true}') on conflict do nothing;
do $$
declare a uuid := '77777777-7777-7777-7777-777777777777'; b uuid := '88888888-8888-8888-8888-888888888888'; u uuid;
begin
  foreach u in array array[a, b] loop
    perform set_config('request.jwt.claims', json_build_object('sub', u)::text, true);
    perform public.lpx_api('GET', 'me', '{}', '{}');
  end loop;
  insert into lpx.posts ("authorId", type, body, images) values (a, 'TEXT', 'x', array['lpx:' || a || '/p.webp']);
  insert into storage.objects (bucket_id, name) values ('lpx-images', a || '/p.webp'), ('lpx-images', a || '/unused.webp');
end $$;
grant select on storage.objects to authenticated;
create or replace function pg_temp.seen(who uuid) returns bigint language plpgsql as $$
declare n bigint;
begin
  perform set_config('request.jwt.claims', json_build_object('sub', who)::text, true);
  set local role authenticated;
  select count(*) into n from storage.objects where bucket_id = 'lpx-images';
  reset role;
  return n;
end $$;
do $$
declare a uuid := '77777777-7777-7777-7777-777777777777'; b uuid := '88888888-8888-8888-8888-888888888888';
begin
  if pg_temp.seen(a) <> 2 then raise exception 'owner cannot see her pictures'; end if;
  if pg_temp.seen(b) <> 1 then raise exception 'a member should see only the posted picture'; end if;
  update lpx.profiles set visibility = 'PRIVATE' where "userId" = a;
  if pg_temp.seen(b) <> 0 then raise exception 'private post picture is visible'; end if;
  update lpx.profiles set visibility = 'MEMBERS' where "userId" = a;
  insert into lpx.blocks values (a, b);
  if pg_temp.seen(b) <> 0 then raise exception 'blocked member can see pictures'; end if;
  if pg_temp.seen('99999999-9999-9999-9999-999999999999') <> 0 then raise exception 'non-member can see pictures'; end if;
end $$;
