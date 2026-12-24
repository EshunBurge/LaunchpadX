-- Stand-ins for what Supabase provides, so schema.sql can be tested on plain PostgreSQL.
create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
create schema auth; create schema storage;
create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb);
create function auth.jwt() returns jsonb language sql stable as
  $$ select coalesce(nullif(current_setting('request.jwt.claims', true), '')::jsonb, '{}') $$;
create function auth.uid() returns uuid language sql stable as
  $$ select nullif(nullif(current_setting('request.jwt.claims', true), '')::json->>'sub', '')::uuid $$;
create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
create table storage.objects (id serial, bucket_id text, name text);
alter table storage.objects enable row level security;
create function storage.foldername(name text) returns text[] language sql immutable as $$ select (string_to_array(name, '/'))[1:1] $$;
grant usage on schema auth, public, storage to anon, authenticated, service_role;
grant all on storage.objects to authenticated; grant usage on sequence storage.objects_id_seq to authenticated;
-- Supabase grants everything on new tables by default; schema.sql must take it back.
alter default privileges in schema public grant all on tables to anon, authenticated;
insert into auth.users values ('11111111-1111-1111-1111-111111111111', 'boss@example.com', '{"lpx_name":"Boss","lpx_username":"boss","lpx_adult":true,"lpx_terms":true}');
insert into auth.users values ('22222222-2222-2222-2222-222222222222', 'ana@example.com', '{"lpx_name":"Ana","lpx_username":"ana","lpx_adult":true,"lpx_terms":true}');
insert into auth.users values ('33333333-3333-3333-3333-333333333333', 'ben@example.com', '{"lpx_name":"Ben","lpx_username":"ben","lpx_adult":true,"lpx_terms":true}');
insert into auth.users values ('44444444-4444-4444-4444-444444444444', 'cat@example.com', '{"lpx_name":"Cat","lpx_username":"cat","lpx_adult":true,"lpx_terms":true}');
