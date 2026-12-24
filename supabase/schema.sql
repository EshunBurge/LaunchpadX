-- LaunchpadX on Supabase. Run in the SQL Editor. Safe to run again.
-- Tables live in the private schema "lpx", which the browser cannot reach. Everything goes through
-- public.lpx_api(), which applies the privacy rules that the Next.js server used to apply.
create schema if not exists lpx;
revoke all on schema lpx from public, anon, authenticated;

create table if not exists lpx.members (
  id uuid primary key references auth.users on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  email text not null,
  username text unique check (username ~ '^[a-z0-9_]{3,24}$'),
  image text,
  role text not null default 'USER' check (role in ('USER','MODERATOR','ADMIN','SUPERADMIN')),
  "suspendedAt" timestamptz,
  "ageConfirmedAt" timestamptz,
  "termsAt" timestamptz,
  "createdAt" timestamptz not null default now()
);
create table if not exists lpx.profiles (
  "userId" uuid primary key references lpx.members on delete cascade,
  "headline" text not null default '' check (char_length("headline") <= 120),
  "about" text not null default '' check (char_length("about") <= 1500),
  "currentRole" text not null default '' check (char_length("currentRole") <= 80),
  "company" text not null default '' check (char_length("company") <= 80),
  "industry" text not null default '' check (char_length("industry") <= 60),
  "location" text not null default '' check (char_length("location") <= 60),
  "careerStage" text not null default '' check ("careerStage" = '' or "careerStage" = any(array['Exploring tech','Student','Early career','Mid career','Senior','Leadership','Founder']::text[])),
  interests text[] not null default '{}' check (interests <@ array['AI','Software engineering','Cybersecurity','Data','Product','Design','Startups','Robotics','Web','Cloud','Open source','Research']::text[]),
  goals text[] not null default '{}' check (goals <@ array['Find a mentor','Mentor others','Project partners','Research partners','Job opportunities','Meet peers']::text[]),
  "canHelp" text[] not null default '{}' check ("canHelp" <@ array['Career advice','Code review','Resume feedback','Interview practice','Design feedback','Research guidance','Founding a company','Getting started in tech']::text[]),
  "wantsHelp" text[] not null default '{}' check ("wantsHelp" <@ array['Career advice','Code review','Resume feedback','Interview practice','Design feedback','Research guidance','Founding a company','Getting started in tech']::text[]),
  skills text[] not null default '{}' check (skills <@ array['Web development','JavaScript','TypeScript','Python','Machine learning','Data science','Cybersecurity','Cloud','UI/UX design','Accessibility','Robotics','Hardware','Networking','Research','Product management','Leadership','Mobile development','Entrepreneurship']::text[]),
  "githubUrl" text not null default '' check ("githubUrl" = '' or (char_length("githubUrl") <= 300 and "githubUrl" ~* '^https?://[^[:space:]]+$')),
  "linkedinUrl" text not null default '' check ("linkedinUrl" = '' or (char_length("linkedinUrl") <= 300 and "linkedinUrl" ~* '^https?://[^[:space:]]+$')),
  "websiteUrl" text not null default '' check ("websiteUrl" = '' or (char_length("websiteUrl") <= 300 and "websiteUrl" ~* '^https?://[^[:space:]]+$')),
  "portfolioUrl" text not null default '' check ("portfolioUrl" = '' or (char_length("portfolioUrl") <= 300 and "portfolioUrl" ~* '^https?://[^[:space:]]+$')),
  "coverImage" text,
  "achievements" text not null default '' check (char_length("achievements") <= 1000),
  visibility text not null default 'MEMBERS' check (visibility in ('MEMBERS','CONNECTIONS','PRIVATE')),
  "connectionPolicy" text not null default 'EVERYONE' check ("connectionPolicy" in ('EVERYONE','MUTUALS','NOBODY')),
  "messagePolicy" text not null default 'CONNECTIONS' check ("messagePolicy" in ('CONNECTIONS','NOBODY')),
  searchable boolean not null default true,
  "showLocation" boolean not null default true,
  "showCompany" boolean not null default true,
  "featureOnLanding" boolean not null default false,
  "onboardingStep" int not null default 1 check ("onboardingStep" between 1 and 6),
  "onboardedAt" timestamptz
);
create table if not exists lpx.experience (
  id uuid primary key default gen_random_uuid(),
  "userId" uuid not null references lpx.members on delete cascade,
  "title" text not null check (char_length("title") between 1 and 80),
  "organization" text not null check (char_length("organization") between 1 and 80),
  "period" text not null default '' check (char_length("period") <= 40),
  "description" text not null default '' check (char_length("description") <= 600),
  "createdAt" timestamptz not null default now()
);
create table if not exists lpx.education (
  id uuid primary key default gen_random_uuid(),
  "userId" uuid not null references lpx.members on delete cascade,
  "school" text not null check (char_length("school") between 1 and 100),
  "program" text not null default '' check (char_length("program") <= 100),
  "period" text not null default '' check (char_length("period") <= 40),
  "createdAt" timestamptz not null default now()
);
create table if not exists lpx.project (
  id uuid primary key default gen_random_uuid(),
  "userId" uuid not null references lpx.members on delete cascade,
  "title" text not null check (char_length("title") between 1 and 80),
  "description" text not null default '' check (char_length("description") <= 600),
  url text not null default '' check ("url" = '' or (char_length("url") <= 300 and "url" ~* '^https?://[^[:space:]]+$')),
  "createdAt" timestamptz not null default now()
);
create table if not exists lpx.certification (
  id uuid primary key default gen_random_uuid(),
  "userId" uuid not null references lpx.members on delete cascade,
  "name" text not null check (char_length("name") between 1 and 100),
  "issuer" text not null default '' check (char_length("issuer") <= 80),
  "year" text not null default '' check (char_length("year") <= 10),
  "createdAt" timestamptz not null default now()
);
create table if not exists lpx.connections (
  id uuid primary key default gen_random_uuid(),
  "requesterId" uuid not null references lpx.members on delete cascade,
  "addresseeId" uuid not null references lpx.members on delete cascade,
  status text not null default 'PENDING' check (status in ('PENDING','ACCEPTED')),
  "note" text not null default '' check (char_length("note") <= 300),
  "createdAt" timestamptz not null default now(),
  check ("requesterId" <> "addresseeId")
);
create unique index if not exists connections_pair on lpx.connections (least("requesterId","addresseeId"), greatest("requesterId","addresseeId"));
create table if not exists lpx.posts (
  id uuid primary key default gen_random_uuid(),
  "authorId" uuid not null references lpx.members on delete cascade,
  type text not null default 'TEXT' check (type = any(array['TEXT','PROJECT','ACHIEVEMENT','QUESTION','DISCUSSION','ANNOUNCEMENT']::text[])),
  "body" text not null check (char_length("body") between 1 and 3000),
  link text not null default '' check ("link" = '' or (char_length("link") <= 300 and "link" ~* '^https?://[^[:space:]]+$')),
  hashtags text[] not null default '{}',
  "sharedPostId" uuid references lpx.posts on delete set null,
  shared boolean not null default false,
  images text[] not null default '{}' check (cardinality(images) <= 4),
  "removedAt" timestamptz,
  "createdAt" timestamptz not null default now(),
  "editedAt" timestamptz
);
create table if not exists lpx.comments (
  id uuid primary key default gen_random_uuid(),
  "postId" uuid not null references lpx.posts on delete cascade,
  "authorId" uuid not null references lpx.members on delete cascade,
  "body" text not null check (char_length("body") between 1 and 2000),
  "createdAt" timestamptz not null default now(),
  "editedAt" timestamptz
);
create table if not exists lpx.likes (
  "userId" uuid not null references lpx.members on delete cascade,
  "postId" uuid not null references lpx.posts on delete cascade,
  primary key ("userId","postId")
);
create table if not exists lpx.conversations (
  id uuid primary key default gen_random_uuid(),
  low uuid not null,
  high uuid not null,
  "updatedAt" timestamptz not null default now(),
  unique (low, high)
);
create table if not exists lpx.participants (
  "conversationId" uuid not null references lpx.conversations on delete cascade,
  "userId" uuid not null references lpx.members on delete cascade,
  "lastReadAt" timestamptz not null default now(),
  primary key ("conversationId","userId")
);
create table if not exists lpx.messages (
  id uuid primary key default gen_random_uuid(),
  "conversationId" uuid not null references lpx.conversations on delete cascade,
  "senderId" uuid not null references lpx.members on delete cascade,
  "body" text not null check (char_length("body") between 1 and 2000),
  "createdAt" timestamptz not null default clock_timestamp()
);
create table if not exists lpx.notifications (
  id uuid primary key default gen_random_uuid(),
  "userId" uuid not null references lpx.members on delete cascade,
  "actorId" uuid references lpx.members on delete cascade,
  type text not null,
  text text not null,
  href text not null,
  "readAt" timestamptz,
  "createdAt" timestamptz not null default now()
);
create table if not exists lpx.prefs (
  "userId" uuid primary key references lpx.members on delete cascade,
  "inApp" boolean not null default true,
  "connections" boolean not null default true,
  "messages" boolean not null default true,
  "activity" boolean not null default true
);
create table if not exists lpx.announcements (
  id uuid primary key default gen_random_uuid(),
  "title" text not null check (char_length("title") between 1 and 80),
  "body" text not null check (char_length("body") between 1 and 500),
  "createdAt" timestamptz not null default now()
);
create table if not exists lpx.mentor_profiles (
  "userId" uuid primary key references lpx.members on delete cascade,
  "isMentor" boolean not null default false,
  "seekingMentor" boolean not null default false,
  expertise text[] not null default '{}' check (expertise <@ array['Web development','JavaScript','TypeScript','Python','Machine learning','Data science','Cybersecurity','Cloud','UI/UX design','Accessibility','Robotics','Hardware','Networking','Research','Product management','Leadership','Mobile development','Entrepreneurship']::text[]),
  areas text[] not null default '{}' check (areas <@ array['Career advice','Code review','Resume feedback','Interview practice','Design feedback','Research guidance','Founding a company','Getting started in tech']::text[]),
  "experience" text not null default '' check (char_length("experience") <= 600),
  "availability" text not null default '' check (char_length("availability") <= 200),
  "description" text not null default '' check (char_length("description") <= 1000)
);
create table if not exists lpx.mentor_requests (
  id uuid primary key default gen_random_uuid(),
  "menteeId" uuid not null references lpx.members on delete cascade,
  "mentorId" uuid not null references lpx.members on delete cascade,
  "message" text not null check (char_length("message") between 1 and 600),
  "createdAt" timestamptz not null default now(),
  unique ("menteeId","mentorId")
);
create table if not exists lpx.mentorships (
  id uuid primary key default gen_random_uuid(),
  "menteeId" uuid not null references lpx.members on delete cascade,
  "mentorId" uuid not null references lpx.members on delete cascade,
  "startedAt" timestamptz not null default now(),
  "endedAt" timestamptz
);
create table if not exists lpx.opportunities (
  id uuid primary key default gen_random_uuid(),
  "authorId" uuid not null references lpx.members on delete cascade,
  "title" text not null check (char_length("title") between 1 and 120),
  "description" text not null check (char_length("description") between 1 and 3000),
  "organization" text not null check (char_length("organization") between 1 and 100),
  category text not null check (category = any(array['INTERNSHIP','ENTRY_LEVEL','FULL_TIME','PART_TIME','FREELANCE','SCHOLARSHIP','HACKATHON','CONFERENCE','EVENT','MENTORSHIP_PROGRAM']::text[])),
  "location" text not null default '' check (char_length("location") <= 100),
  remote boolean not null default false,
  "requirements" text not null default '' check (char_length("requirements") <= 1500),
  "applyUrl" text not null check (char_length("applyUrl") <= 300 and "applyUrl" ~* '^https?://[^[:space:]]+$'),
  "closesAt" date,
  status text not null default 'PENDING' check (status in ('PENDING','APPROVED','REMOVED')),
  "createdAt" timestamptz not null default now()
);
create table if not exists lpx.opportunity_saves (
  "userId" uuid not null references lpx.members on delete cascade,
  "opportunityId" uuid not null references lpx.opportunities on delete cascade,
  "createdAt" timestamptz not null default now(),
  primary key ("userId","opportunityId")
);
create table if not exists lpx.communities (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null unique check (char_length(name) between 3 and 60),
  "description" text not null check (char_length("description") between 1 and 400),
  "createdAt" timestamptz not null default now()
);
create table if not exists lpx.community_members (
  "communityId" uuid not null references lpx.communities on delete cascade,
  "userId" uuid not null references lpx.members on delete cascade,
  role text not null default 'MEMBER' check (role in ('MEMBER','MODERATOR','OWNER')),
  "joinedAt" timestamptz not null default now(),
  primary key ("communityId","userId")
);
create table if not exists lpx.community_posts (
  id uuid primary key default gen_random_uuid(),
  "communityId" uuid not null references lpx.communities on delete cascade,
  "authorId" uuid not null references lpx.members on delete cascade,
  "title" text not null check (char_length("title") between 1 and 120),
  "body" text not null check (char_length("body") between 1 and 3000),
  "removedAt" timestamptz,
  "createdAt" timestamptz not null default now()
);
create table if not exists lpx.events (
  id uuid primary key default gen_random_uuid(),
  "organizerId" uuid not null references lpx.members on delete cascade,
  "name" text not null check (char_length("name") between 1 and 120),
  "description" text not null check (char_length("description") between 1 and 2000),
  "startsAt" timestamptz not null,
  "location" text not null check (char_length("location") between 1 and 200),
  "removedAt" timestamptz,
  "createdAt" timestamptz not null default now()
);
create table if not exists lpx.rsvps (
  "eventId" uuid not null references lpx.events on delete cascade,
  "userId" uuid not null references lpx.members on delete cascade,
  primary key ("eventId","userId")
);
create table if not exists lpx.bookmarks (
  id uuid primary key default gen_random_uuid(),
  "userId" uuid not null references lpx.members on delete cascade,
  "postId" uuid references lpx.posts on delete cascade,
  "profileUserId" uuid references lpx.members on delete cascade,
  "eventId" uuid references lpx.events on delete cascade,
  "createdAt" timestamptz not null default now(),
  unique ("userId","postId"),
  unique ("userId","profileUserId"),
  unique ("userId","eventId")
);
create table if not exists lpx.reports (
  id uuid primary key default gen_random_uuid(),
  "reporterId" uuid not null references lpx.members on delete cascade,
  "targetType" text not null check ("targetType" in ('USER','POST','COMMENT','OPPORTUNITY','COMMUNITY_POST','MESSAGE','EVENT')),
  "targetId" uuid not null,
  "reason" text not null check (char_length("reason") between 1 and 500),
  "snapshot" text not null default '' check (char_length("snapshot") <= 2000),
  status text not null default 'OPEN',
  "createdAt" timestamptz not null default now(),
  "resolvedAt" timestamptz,
  unique ("reporterId","targetType","targetId")
);
create table if not exists lpx.blocks (
  "blockerId" uuid not null references lpx.members on delete cascade,
  "blockedId" uuid not null references lpx.members on delete cascade,
  primary key ("blockerId","blockedId")
);
create table if not exists lpx.audit (
  id uuid primary key default gen_random_uuid(),
  "actorId" uuid references lpx.members on delete set null,
  action text not null,
  "targetId" text not null default '',
  detail text not null default '',
  "createdAt" timestamptz not null default now()
);
create table if not exists lpx.rate (
  key text primary key,
  n int not null,
  since timestamptz not null
);

do $$ declare t text; begin
  for t in select tablename from pg_tables where schemaname = 'lpx' loop
    execute format('alter table lpx.%I enable row level security', t);  -- no policies: nothing but the functions below
  end loop;
end $$;
revoke all on all tables in schema lpx from public, anon, authenticated;

-- ---------------------------------------------------------------- shared rules
create or replace function lpx.fail(status int, message text) returns void language plpgsql as $$
begin raise exception using errcode = 'PT' || status, message = message; end $$;
create or replace function lpx.rank(r text) returns int language sql immutable as $$
  select array_position(array['USER','MODERATOR','ADMIN','SUPERADMIN'], r) $$;
create or replace function lpx.limit_(k text, max_ int, secs int) returns void language plpgsql set search_path = lpx, pg_temp as $$
declare c int;
begin
  insert into rate as r (key, n, since) values (k, 1, now())
  on conflict (key) do update set
    n = case when r.since < now() - make_interval(secs => secs) then 1 else r.n + 1 end,
    since = case when r.since < now() - make_interval(secs => secs) then now() else r.since end
  returning n into c;
  if c > max_ then perform fail(429, 'Too many attempts. Wait a few minutes and try again.'); end if;
end $$;
-- Required or optional text, trimmed; lengths are also enforced by the tables.
create or replace function lpx.txt(b jsonb, k text, required boolean default true) returns text language plpgsql set search_path = lpx, pg_temp as $$
declare v text := btrim(coalesce(b ->> k, ''), E' \t\r\n');
begin
  if required and v = '' then perform fail(400, 'This field is required.'); end if;
  return v;
end $$;
create or replace function lpx.blocked(x uuid, y uuid) returns boolean language sql stable set search_path = lpx, pg_temp as $$
  select exists (select 1 from blocks where ("blockerId" = x and "blockedId" = y) or ("blockerId" = y and "blockedId" = x)) $$;
create or replace function lpx.connected(x uuid, y uuid) returns boolean language sql stable set search_path = lpx, pg_temp as $$
  select exists (select 1 from connections where status = 'ACCEPTED' and (("requesterId" = x and "addresseeId" = y) or ("requesterId" = y and "addresseeId" = x))) $$;
create or replace function lpx.circle(x uuid) returns setof uuid language sql stable set search_path = lpx, pg_temp as $$
  select case when "requesterId" = x then "addresseeId" else "requesterId" end from connections where status = 'ACCEPTED' and x in ("requesterId", "addresseeId") $$;
-- Another member who exists, is active and has no block with the viewer.
create or replace function lpx.reachable(me uuid, them uuid) returns void language plpgsql set search_path = lpx, pg_temp as $$
begin
  if not exists (select 1 from members where id = them and "suspendedAt" is null) or blocked(me, them) then perform fail(404, 'That member was not found.'); end if;
end $$;
create or replace function lpx.can_see(me uuid, them uuid) returns boolean language sql stable set search_path = lpx, pg_temp as $$
  select me = them or coalesce((select visibility = 'MEMBERS' or (visibility = 'CONNECTIONS' and connected(me, them)) from profiles where "userId" = them), false) $$;
-- Posts follow their author's profile visibility.
create or replace function lpx.sees_post(me uuid, p uuid) returns boolean language sql stable set search_path = lpx, pg_temp as $$
  select exists (select 1 from posts o join members m on m.id = o."authorId" where o.id = p and o."removedAt" is null and m."suspendedAt" is null
    and not blocked(me, m.id) and can_see(me, m.id)) $$;
create or replace function lpx.who(x uuid) returns jsonb language sql stable set search_path = lpx, pg_temp as $$
  select jsonb_build_object('id', id, 'name', name, 'username', username, 'image', image) from members where id = x $$;
create or replace function lpx.log(actor uuid, action text, target text default '', detail text default '') returns void language sql set search_path = lpx, pg_temp as $$
  insert into audit ("actorId", action, "targetId", detail) values (actor, action, target, detail) $$;
create or replace function lpx.notify(to_ uuid, actor uuid, kind text, message text, link text) returns void language plpgsql set search_path = lpx, pg_temp as $$
declare p prefs;
begin
  if to_ = actor or blocked(to_, actor) then return; end if;
  select * into p from prefs where "userId" = to_;
  if found and (not p."inApp"
    or (kind in ('CONNECTION_REQUEST','CONNECTION_ACCEPTED','MENTORSHIP') and not p.connections)
    or (kind = 'MESSAGE' and not p.messages) or (kind in ('LIKE','COMMENT','MENTION') and not p.activity)) then return; end if;
  insert into notifications ("userId", "actorId", type, text, href) values (to_, actor, kind, message, link);
end $$;
create or replace function lpx.tags(body text) returns text[] language sql immutable as $$
  select coalesce((array_agg(distinct lower(m[1])))[1:10], '{}') from regexp_matches(body, '(?:^|\s)#([[:alnum:]_]{2,40})', 'g') m $$;
create or replace function lpx.mention(me uuid, body text, post uuid) returns void language plpgsql set search_path = lpx, pg_temp as $$
declare u record;
begin
  for u in select id from members where username in (select lower(m[1]) from regexp_matches(body, '(?:^|\s)@([A-Za-z0-9_]{3,24})', 'g') m limit 10) loop
    -- Never notify someone about a post they cannot open.
    if sees_post(u.id, post) then perform notify(u.id, me, 'MENTION', (select name from members where id = me) || ' mentioned you', '/post/' || post); end if;
  end loop;
end $$;
create or replace function lpx.both_(a text[], b text[]) returns text[] language sql immutable as $$
  select coalesce(array_agg(x order by n), '{}') from unnest(a) with ordinality t(x, n) where x = any(b) $$;

-- ---------------------------------------------------------------- what one member sees of another
create or replace function lpx.card(me uuid, them uuid) returns jsonb language plpgsql stable set search_path = lpx, pg_temp as $$
declare u members; p profiles; mine profiles; c connections; full_ boolean; why text := ''; score int := 0; rel text := 'none';
  help text[]; give text[]; sk text[]; ints text[]; near boolean;
begin
  select * into u from members where id = them and "suspendedAt" is null;
  if not found or blocked(me, them) then return null; end if;
  select * into p from profiles where "userId" = them;
  select * into mine from profiles where "userId" = me;
  select * into c from connections where (("requesterId" = me and "addresseeId" = them) or ("requesterId" = them and "addresseeId" = me));
  if found then rel := case when c.status = 'ACCEPTED' then 'connected' when c."requesterId" = me then 'sent' else 'incoming' end; end if;
  full_ := p.visibility = 'MEMBERS' or (p.visibility = 'CONNECTIONS' and rel = 'connected');
  if full_ then
    help := both_(mine."wantsHelp", p."canHelp"); give := both_(p."wantsHelp", mine."canHelp");
    sk := both_(mine.skills, p.skills); ints := both_(mine.interests, p.interests);
    -- A hidden location is neither shown nor used to match.
    near := p."showLocation" and mine.location <> '' and lower(mine.location) = lower(p.location);
    why := case when cardinality(help) > 0 then 'Can help with ' || lower(help[1])
      when cardinality(give) > 0 then 'Looking for ' || lower(give[1]) || ', which you offer'
      when cardinality(sk) > 0 then 'You both know ' || array_to_string(sk[1:2], ' and ')
      when cardinality(ints) > 0 then 'You''re both into ' || ints[1]
      when near then 'Also in ' || p.location else '' end;
    score := cardinality(help) * 5 + cardinality(give) * 4 + cardinality(sk) * 2 + cardinality(ints) + cardinality(both_(mine.goals, p.goals)) + case when near then 3 else 0 end;
  end if;
  return jsonb_build_object('id', u.id, 'username', u.username, 'name', u.name, 'image', u.image,
    'headline', case when full_ then p.headline else '' end,
    'location', case when full_ and p."showLocation" then p.location else '' end,
    'skills', case when full_ then to_jsonb(p.skills) else '[]' end,
    'interests', case when full_ then to_jsonb(p.interests) else '[]' end,
    'why', coalesce(why, ''), 'score', score, 'relation', rel, 'connectionId', c.id, 'note', coalesce(c.note, ''),
    'mutual', (select count(*) from circle(them) x where x in (select circle(me))));
end $$;
create or replace function lpx.suggestions(me uuid, take int) returns jsonb language sql stable set search_path = lpx, pg_temp as $$
  select coalesce(jsonb_agg(c order by (c ->> 'score')::int desc), '[]') from (
    select card(me, m.id) c from (
      select m.id from members m join profiles p on p."userId" = m.id
      where m.id <> me and m."suspendedAt" is null and p.searchable and p.visibility = 'MEMBERS' and p."onboardedAt" is not null
        and p."connectionPolicy" <> 'NOBODY' and not blocked(me, m.id)
        and not exists (select 1 from connections k where me in (k."requesterId", k."addresseeId") and m.id in (k."requesterId", k."addresseeId"))
      order by m."createdAt" desc limit 100) m
    order by (card(me, m.id) ->> 'score')::int desc limit take) s $$;
create or replace function lpx.search(me uuid, f jsonb) returns jsonb language plpgsql stable set search_path = lpx, pg_temp as $$
declare pg int := greatest(1, coalesce(nullif(f ->> 'page', '')::int, 1)); total int; people jsonb; ids uuid[];
  f_q text; f_skill text := nullif(f ->> 'skill', ''); f_title text; f_industry text; f_stage text := nullif(f ->> 'stage', '');
  f_loc text; f_interest text := nullif(f ->> 'interest', ''); f_goal text := nullif(f ->> 'goal', '');
begin
  f_q := lower(nullif(left(f ->> 'q', 80), '')); f_title := lower(nullif(left(f ->> 'title', 80), ''));
  f_industry := lower(nullif(left(f ->> 'industry', 80), '')); f_loc := lower(nullif(left(f ->> 'location', 80), ''));
  -- Filters on profile fields only match profiles the viewer is allowed to read.
  select coalesce(array_agg(m.id order by m."createdAt" desc, m.id), '{}') into ids
  from members m join profiles p on p."userId" = m.id cross join lateral (select can_see(me, m.id) as open) o
  where m.id <> me and m."suspendedAt" is null and m.username is not null and p.searchable and p.visibility <> 'PRIVATE'
    and p."onboardedAt" is not null and not blocked(me, m.id)
    and (f_q is null or position(f_q in lower(m.name)) > 0 or position(f_q in m.username) > 0 or (o.open and position(f_q in lower(p.headline)) > 0))
    and (f_skill is null or (o.open and f_skill = any(p.skills)))
    and (f_title is null or (o.open and (position(f_title in lower(p."currentRole")) > 0 or position(f_title in lower(p.headline)) > 0)))
    and (f_industry is null or (o.open and position(f_industry in lower(p.industry)) > 0))
    and (f_stage is null or (o.open and p."careerStage" = f_stage))
    and (f_loc is null or (o.open and p."showLocation" and position(f_loc in lower(p.location)) > 0))
    and (f_interest is null or (o.open and f_interest = any(p.interests)))
    and (f_goal is null or (o.open and f_goal = any(p.goals)));
  total := cardinality(ids);
  select coalesce(jsonb_agg(c order by (c ->> 'score')::int desc), '[]') into people
    from (select card(me, x) c from unnest(ids[(pg - 1) * 12 + 1 : pg * 12]) x) s;
  return jsonb_build_object('people', people, 'total', total, 'page', pg, 'pages', greatest(1, ceil(total / 12.0)::int));
end $$;
create or replace function lpx.profile(me uuid, my_role text, handle text) returns jsonb language plpgsql stable set search_path = lpx, pg_temp as $$
declare u members; p profiles; self boolean; full_ boolean; c jsonb; details jsonb;
begin
  select * into u from members where username = lower(handle);
  self := u.id = me;
  if u.id is null or (not self and (u."suspendedAt" is not null or blocked(me, u.id))) then perform fail(404, 'That profile was not found.'); end if;
  select * into p from profiles where "userId" = u.id;
  if not self then c := card(me, u.id); end if;
  full_ := can_see(me, u.id) or rank(my_role) >= rank('MODERATOR');
  if full_ then
    details := to_jsonb(p) || jsonb_build_object(
      'location', case when self or p."showLocation" then p.location else '' end,
      'company', case when self or p."showCompany" then p.company else '' end,
      'experiences', (select coalesce(jsonb_agg(to_jsonb(x) order by x."createdAt" desc), '[]') from experience x where x."userId" = u.id),
      'education', (select coalesce(jsonb_agg(to_jsonb(x) order by x."createdAt" desc), '[]') from education x where x."userId" = u.id),
      'projects', (select coalesce(jsonb_agg(to_jsonb(x) order by x."createdAt" desc), '[]') from project x where x."userId" = u.id),
      'certifications', (select coalesce(jsonb_agg(to_jsonb(x) order by x."createdAt" desc), '[]') from certification x where x."userId" = u.id));
  end if;
  return jsonb_build_object('id', u.id, 'username', u.username, 'name', u.name, 'image', u.image, 'self', self, 'full', full_,
    'saved', exists (select 1 from bookmarks where "userId" = me and "profileUserId" = u.id), 'card', c, 'details', details);
end $$;
create or replace function lpx.post_json(me uuid, o lpx.posts) returns jsonb language sql stable set search_path = lpx, pg_temp as $$
  select (to_jsonb(o) - 'images' - 'removedAt') || jsonb_build_object(
    'author', who(o."authorId"),
    'images', (select coalesce(jsonb_agg(jsonb_build_object('id', x, 'url', x)), '[]') from unnest(o.images) x),
    'comments', (select coalesce(jsonb_agg(to_jsonb(c) || jsonb_build_object('author', who(c."authorId")) order by c."createdAt"), '[]') from (
      select c.* from comments c join members m on m.id = c."authorId" where c."postId" = o.id and m."suspendedAt" is null and not blocked(me, m.id) order by c."createdAt" limit 100) c),
    '_count', jsonb_build_object('likes', (select count(*) from likes where "postId" = o.id), 'comments', (select count(*) from comments where "postId" = o.id)),
    'liked', exists (select 1 from likes where "postId" = o.id and "userId" = me),
    'saved', exists (select 1 from bookmarks where "postId" = o.id and "userId" = me),
    'mine', o."authorId" = me,
    'sharedPostId', case when o.shared then coalesce(o."sharedPostId"::text, 'gone') end,
    'shared', (select jsonb_build_object('id', s.id, 'body', s.body, 'author', who(s."authorId")) from posts s where s.id = o."sharedPostId" and sees_post(me, s.id))) $$;
create or replace function lpx.feed(me uuid, f jsonb) returns jsonb language plpgsql stable set search_path = lpx, pg_temp as $$
declare pg int := greatest(1, coalesce(nullif(f ->> 'page', '')::int, 1)); ids uuid[]; rows_ jsonb;
begin
  select coalesce(array_agg(id), '{}') into ids from (
    select o.id from posts o
    where sees_post(me, o.id)
      and (f ->> 'id' is null or o.id = (f ->> 'id')::uuid)
      and (nullif(f ->> 'tag', '') is null or lower(f ->> 'tag') = any(o.hashtags))
      and (f ->> 'authorId' is null or o."authorId" = (f ->> 'authorId')::uuid)
      and (not coalesce((f ->> 'saved')::boolean, false) or exists (select 1 from bookmarks b where b."postId" = o.id and b."userId" = me))
      and (coalesce(f ->> 'tab', '') <> 'following' or o."authorId" = me or o."authorId" in (select circle(me)))
      and (coalesce(f ->> 'tab', '') <> 'for-you' or o."authorId" = me or o."authorId" in (select circle(me))
        or exists (select 1 from profiles a, profiles b where a."userId" = o."authorId" and b."userId" = me and a.visibility = 'MEMBERS' and a.interests && b.interests))
    order by o."createdAt" desc, o.id desc offset (pg - 1) * 10 limit 11) s;
  select coalesce(jsonb_agg(post_json(me, o) order by o."createdAt" desc, o.id desc), '[]') into rows_ from posts o where o.id = any(ids[1:10]);
  return jsonb_build_object('page', pg, 'more', cardinality(ids) > 10, 'posts', rows_);
end $$;
create or replace function lpx.event_json(me uuid, e lpx.events) returns jsonb language sql stable set search_path = lpx, pg_temp as $$
  select to_jsonb(e) || jsonb_build_object('organizer', who(e."organizerId"),
    'rsvps', (select coalesce(jsonb_agg(1), '[]') from rsvps where "eventId" = e.id and "userId" = me),
    'bookmarks', (select coalesce(jsonb_agg(1), '[]') from bookmarks where "eventId" = e.id and "userId" = me),
    '_count', jsonb_build_object('rsvps', (select count(*) from rsvps where "eventId" = e.id))) $$;
create or replace function lpx.opp_json(me uuid, o lpx.opportunities) returns jsonb language sql stable set search_path = lpx, pg_temp as $$
  select to_jsonb(o) || jsonb_build_object('author', who(o."authorId"),
    'bookmarks', (select coalesce(jsonb_agg(1), '[]') from opportunity_saves where "opportunityId" = o.id and "userId" = me)) $$;
-- The other person in a conversation the viewer takes part in, if neither is blocked or suspended.
create or replace function lpx.other(me uuid, conv uuid) returns uuid language plpgsql stable set search_path = lpx, pg_temp as $$
declare them uuid;
begin
  select o."userId" into them from participants mine join participants o on o."conversationId" = mine."conversationId" and o."userId" <> me
    join members m on m.id = o."userId" where mine."conversationId" = conv and mine."userId" = me and m."suspendedAt" is null;
  if them is null or blocked(me, them) then perform fail(404, 'That conversation was not found.'); end if;
  return them;
end $$;
create or replace function lpx.may_message(me uuid, them uuid) returns void language plpgsql stable set search_path = lpx, pg_temp as $$
begin
  perform reachable(me, them);
  if not connected(me, them) then perform fail(403, 'You can only message your connections.'); end if;
  if (select "messagePolicy" from profiles where "userId" = them) = 'NOBODY' then perform fail(403, 'This member is not receiving messages.'); end if;
end $$;
create or replace function lpx.suspend(me uuid, my_role text, them uuid, on_ boolean) returns void language plpgsql set search_path = lpx, pg_temp as $$
declare their text := (select role from members where id = them);
begin
  if their is null then perform fail(404, 'That member was not found.'); end if;
  if rank(my_role) < rank('ADMIN') or rank(my_role) <= rank(their) then perform fail(403, 'You don''t have permission to do that.'); end if;
  update members set "suspendedAt" = case when on_ then now() end where id = them;
  perform log(me, case when on_ then 'user.suspend' else 'user.restore' end, them::text);
end $$;

-- ---------------------------------------------------------------- the one door
-- p_route is "METHOD path", as the old REST API named them; q is the query string, b the body.
create or replace function lpx.api(p_method text, p_path text, q jsonb, b jsonb) returns jsonb language plpgsql set search_path = lpx, pg_temp as $$
declare
  uid uuid := auth.uid(); me members; my profiles; meta jsonb; s text[] := string_to_array(trim(both '/' from p_path), '/');
  k text := p_method || ' ' || trim(both '/' from p_path);
  write_ boolean := p_method <> 'GET'; onboarded boolean; x uuid; y uuid; n int; t text; r record; o posts; c connections; res jsonb;
  uuid_ constant text := '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
begin
  if uid is null then perform fail(401, 'Sign in to continue.'); end if;
  select * into me from members where id = uid;
  if not found then
    select coalesce(raw_user_meta_data, '{}') into meta from auth.users where id = uid;
    t := lower(btrim(coalesce(meta ->> 'lpx_username', '')));
    if t !~ '^[a-z0-9_]{3,24}$' or exists (select 1 from members where username = t) then t := null; end if;
    insert into members (id, email, name, username, "ageConfirmedAt", "termsAt")
      select uid, coalesce(u.email, ''), left(coalesce(nullif(btrim(meta ->> 'lpx_name'), ''), split_part(u.email, '@', 1), 'Member'), 60), t,
        case when meta ->> 'lpx_adult' = 'true' and meta ->> 'lpx_terms' = 'true' then now() end,
        case when meta ->> 'lpx_adult' = 'true' and meta ->> 'lpx_terms' = 'true' then now() end
      from auth.users u where u.id = uid
      on conflict (id) do nothing;
    insert into profiles ("userId", "careerStage", interests) values (uid,
      case when meta ->> 'lpx_stage' in ('Exploring tech','Student','Early career','Mid career','Senior','Leadership','Founder') then meta ->> 'lpx_stage' else '' end,
      case when jsonb_typeof(meta -> 'lpx_interests') = 'array' then both_(array['AI','Software engineering','Cybersecurity','Data','Product','Design','Startups','Robotics','Web','Cloud','Open source','Research'],
        array(select jsonb_array_elements_text(meta -> 'lpx_interests'))) else '{}' end)
      on conflict ("userId") do nothing;
    select * into me from members where id = uid;
  end if;
  if me."suspendedAt" is not null then perform fail(403, 'This account is suspended.'); end if;
  update members m set email = u.email from auth.users u where u.id = uid and m.id = uid and u.email is not null and m.email <> u.email;
  select * into my from profiles where "userId" = uid;
  onboarded := me.username is not null and me."ageConfirmedAt" is not null and my."onboardedAt" is not null;

  if k = 'GET me' then
    return jsonb_build_object('id', me.id, 'name', me.name, 'username', me.username, 'email', me.email, 'image', me.image, 'role', me.role,
      'ageConfirmedAt', me."ageConfirmedAt", 'onboarded', onboarded, 'profile', to_jsonb(my),
      'unread', (select count(*) from notifications where "userId" = uid and "readAt" is null));
  end if;
  if write_ then perform limit_('write:' || uid, 120, 60); end if;

  -- ---- allowed before onboarding is finished
  if k = 'POST me/age' then
    if coalesce(b ->> 'isAdult', '') <> 'true' then perform fail(400, 'You must be 18 or older to use LaunchpadX.'); end if;
    if coalesce(b ->> 'agreeTerms', '') <> 'true' then perform fail(400, 'Accept the terms to continue.'); end if;
    update members set "ageConfirmedAt" = now(), "termsAt" = now() where id = uid;
    return null;
  elsif k = 'PATCH me/profile' then
    if b ? 'name' then update members set name = txt(b, 'name') where id = uid; end if;
    if b ? 'username' then
      t := lower(txt(b, 'username'));
      if t !~ '^[a-z0-9_]{3,24}$' then perform fail(400, 'Use 3 to 24 letters, numbers or underscores.'); end if;
      if exists (select 1 from members where username = t and id <> uid) then perform fail(409, 'That username is taken.'); end if;
      update members set username = t where id = uid;
    end if;
    -- Only these fields can be set here; everything else in the body is ignored.
    select coalesce(jsonb_object_agg(key, case when jsonb_typeof(value) = 'string' then to_jsonb(btrim(value #>> '{}', E' \t\r\n')) else value end), '{}') into res
      from jsonb_each(b) where key in ('headline','about','currentRole','company','industry','location','careerStage','interests','goals','canHelp','wantsHelp','skills',
        'githubUrl','linkedinUrl','websiteUrl','portfolioUrl','achievements','visibility','connectionPolicy','messagePolicy','searchable','showLocation','showCompany','featureOnLanding','onboardingStep')
        and value <> 'null';
    my := jsonb_populate_record(my, res);
    if coalesce(b ->> 'complete', '') = 'true' then
      if not exists (select 1 from members where id = uid and username is not null and "ageConfirmedAt" is not null) then
        perform fail(400, 'Choose a username and confirm your age first.'); end if;
      my."onboardedAt" := now();
    end if;
    delete from profiles where "userId" = uid;
    insert into profiles select my.*;
    return null;
  elsif k = 'GET onboarding' then
    return jsonb_build_object('people', suggestions(uid, 3));
  elsif k = 'GET me/sections' then
    return jsonb_build_object(
      'experience', (select coalesce(jsonb_agg(to_jsonb(e) order by "createdAt"), '[]') from experience e where "userId" = uid),
      'education', (select coalesce(jsonb_agg(to_jsonb(e) order by "createdAt"), '[]') from education e where "userId" = uid),
      'project', (select coalesce(jsonb_agg(to_jsonb(e) order by "createdAt"), '[]') from project e where "userId" = uid),
      'certification', (select coalesce(jsonb_agg(to_jsonb(e) order by "createdAt"), '[]') from certification e where "userId" = uid));
  elsif k ~ '^POST me/sections/(experience|education|project|certification)$' then
    t := s[3];
    execute format('select count(*) from lpx.%I where "userId" = $1', t) into n using uid;
    if n >= 30 then perform fail(400, 'You can add up to 30 entries.'); end if;
    if t = 'experience' then insert into experience ("userId", title, organization, period, description) values (uid, txt(b,'title'), txt(b,'organization'), txt(b,'period',false), txt(b,'description',false));
    elsif t = 'education' then insert into education ("userId", school, program, period) values (uid, txt(b,'school'), txt(b,'program',false), txt(b,'period',false));
    elsif t = 'project' then insert into project ("userId", title, description, url) values (uid, txt(b,'title'), txt(b,'description',false), txt(b,'url',false));
    else insert into certification ("userId", name, issuer, year) values (uid, txt(b,'name'), txt(b,'issuer',false), txt(b,'year',false)); end if;
    return null;
  elsif k ~ ('^DELETE me/sections/(experience|education|project|certification)/' || uuid_ || '$') then
    execute format('delete from lpx.%I where id = $1 and "userId" = $2', s[3]) using s[4]::uuid, uid;
    get diagnostics n = row_count;
    if n = 0 then perform fail(404, 'Not found.'); end if;
    return null;
  elsif k = 'POST me/photo' then
    t := b ->> 'url';
    if t is null or t !~ ('^lpx:' || uid || '/[a-z0-9-]+\.(webp|jpg)$') then perform fail(400, 'Upload the image again.'); end if;
    if b ->> 'kind' = 'cover' then update profiles set "coverImage" = t where "userId" = uid; else update members set image = t where id = uid; end if;
    return null;
  elsif k = 'DELETE me' then
    delete from rate where key like '%' || uid;
    delete from conversations where uid in (low, high);
    delete from members where id = uid;
    return null;
  end if;

  if not onboarded then perform fail(403, 'Finish setting up your profile first.'); end if;

  -- ---- reading
  if p_method = 'GET' then
    if k = 'GET posts' then return feed(uid, q - 'authorId' - 'saved' - 'id' || jsonb_build_object('tab', coalesce(q ->> 'tab', 'latest')));
    elsif k ~ ('^GET posts/' || uuid_ || '$') then
      res := feed(uid, jsonb_build_object('id', s[2]));
      if res -> 'posts' -> 0 is null then perform fail(404, 'That post was not found.'); end if;
      return res -> 'posts' -> 0;
    elsif k ~ ('^GET members/' || uuid_ || '/posts$') then return feed(uid, jsonb_build_object('authorId', s[2]));
    elsif k = 'GET suggestions' then return suggestions(uid, least(coalesce((q ->> 'take')::int, 6), 12));
    elsif k = 'GET members' then perform limit_('search:' || uid, 60, 60); return search(uid, q);
    elsif k ~ '^GET members/[A-Za-z0-9_]{3,24}$' then return profile(uid, me.role, s[2]);
    elsif k = 'GET connections' then
      return (select coalesce(jsonb_agg(card(uid, other_) order by created desc) filter (where card(uid, other_) is not null), '[]') from (
        select case when "requesterId" = uid then "addresseeId" else "requesterId" end other_, "createdAt" created from connections where uid in ("requesterId", "addresseeId")) z);
    elsif k = 'GET conversations' then
      t := lower(left(coalesce(q ->> 'q', ''), 80));
      return (select coalesce(jsonb_agg(jsonb_build_object('id', v.id, 'other', who(m.id), 'at', v."updatedAt",
          'last', coalesce((select body from messages where "conversationId" = v.id order by "createdAt" desc limit 1), ''),
          'unread', coalesce((select "senderId" <> uid and "createdAt" > mine."lastReadAt" from messages where "conversationId" = v.id order by "createdAt" desc limit 1), false)
        ) order by v."updatedAt" desc), '[]')
        from participants mine join conversations v on v.id = mine."conversationId"
        join participants them on them."conversationId" = v.id and them."userId" <> uid
        join members m on m.id = them."userId"
        where mine."userId" = uid and m."suspendedAt" is null and not blocked(uid, m.id) and (t = '' or position(t in lower(m.name)) > 0));
    elsif k ~ ('^GET conversations/' || uuid_ || '$') then
      x := s[2]::uuid; y := other(uid, x);
      return jsonb_build_object('id', x, 'other', who(y), 'otherReadAt', (select "lastReadAt" from participants where "conversationId" = x and "userId" = y));
    elsif k ~ ('^GET conversations/' || uuid_ || '/messages$') then
      x := s[2]::uuid; y := other(uid, x);
      update participants set "lastReadAt" = clock_timestamp() where "conversationId" = x and "userId" = uid;
      return jsonb_build_object('otherReadAt', (select "lastReadAt" from participants where "conversationId" = x and "userId" = y),
        'messages', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'body', body, 'mine', "senderId" = uid, 'at', "createdAt") order by "createdAt"), '[]')
          from (select * from messages where "conversationId" = x order by "createdAt" desc limit 200) z));
    elsif k = 'GET notifications' then
      return (select coalesce(jsonb_agg(to_jsonb(z) order by z."createdAt" desc), '[]') from (select * from notifications where "userId" = uid order by "createdAt" desc limit 60) z);
    elsif k = 'GET settings' then
      return jsonb_build_object('blocks', (select coalesce(jsonb_agg(jsonb_build_object('blockedId', "blockedId", 'blocked', who("blockedId"))), '[]') from blocks where "blockerId" = uid),
        'prefs', (select to_jsonb(p) from prefs p where "userId" = uid));
    elsif k = 'GET saved/opportunities' then
      return (select coalesce(jsonb_agg(jsonb_build_object('opportunity', opp_json(uid, o2)) order by v."createdAt" desc), '[]') from opportunity_saves v join opportunities o2 on o2.id = v."opportunityId"
        where v."userId" = uid and o2.status = 'APPROVED' and not blocked(uid, o2."authorId"));
    elsif k = 'GET saved/profiles' then
      return (select coalesce(jsonb_agg(card(uid, "profileUserId") order by "createdAt" desc) filter (where card(uid, "profileUserId") is not null), '[]') from bookmarks where "userId" = uid and "profileUserId" is not null);
    elsif k = 'GET saved/posts' then return feed(uid, jsonb_build_object('saved', true, 'page', q ->> 'page'));
    elsif k = 'GET saved/events' then
      return (select coalesce(jsonb_agg(event_json(uid, e) order by e."startsAt"), '[]') from events e where e."removedAt" is null and not blocked(uid, e."organizerId")
        and exists (select 1 from bookmarks where "eventId" = e.id and "userId" = uid));
    elsif k = 'GET events' then
      return (select coalesce(jsonb_agg(event_json(uid, e) order by e."startsAt"), '[]') from (select e.* from events e join members m on m.id = e."organizerId"
        where e."removedAt" is null and e."startsAt" >= now() - interval '3 hours' and m."suspendedAt" is null and not blocked(uid, m.id) order by e."startsAt" limit 60) e);
    elsif k = 'GET opportunities' then
      n := greatest(1, coalesce(nullif(q ->> 'page', '')::int, 1)); t := lower(left(coalesce(q ->> 'q', ''), 80));
      return jsonb_build_object('pending', (select count(*) from opportunities where "authorId" = uid and status = 'PENDING'),
        'rows', (select coalesce(jsonb_agg(opp_json(uid, o2) order by o2."createdAt" desc), '[]') from (select o2.* from opportunities o2 join members m on m.id = o2."authorId"
          where o2.status = 'APPROVED' and m."suspendedAt" is null and not blocked(uid, m.id) and (o2."closesAt" is null or o2."closesAt" >= current_date)
            and (t = '' or position(t in lower(o2.title || ' ' || o2.organization || ' ' || o2.description)) > 0)
            and (coalesce(q ->> 'category', '') = '' or o2.category = q ->> 'category') and (coalesce(q ->> 'remote', '') = '' or o2.remote)
          order by o2."createdAt" desc offset (n - 1) * 12 limit 13) o2));
    elsif k ~ ('^GET opportunities/' || uuid_ || '$') then
      select opp_json(uid, o2) into res from opportunities o2 where o2.id = s[2]::uuid and not blocked(uid, o2."authorId")
        and (o2.status = 'APPROVED' or o2."authorId" = uid or rank(me.role) >= 2);
      if res is null then perform fail(404, 'That opportunity was not found.'); end if;
      return res;
    elsif k = 'GET communities' then
      t := lower(left(coalesce(q ->> 'q', ''), 80));
      return (select coalesce(jsonb_agg(to_jsonb(g) || jsonb_build_object(
          'members', (select coalesce(jsonb_agg(1), '[]') from community_members where "communityId" = g.id and "userId" = uid),
          '_count', jsonb_build_object('members', (select count(*) from community_members where "communityId" = g.id))) order by g.name), '[]')
        from communities g where t = '' or position(t in lower(g.name || ' ' || g.description)) > 0);
    elsif k ~ '^GET communities/[a-z0-9-]+$' then
      select id into x from communities where slug = s[2];
      if x is null then perform fail(404, 'That group was not found.'); end if;
      return (select to_jsonb(g) || jsonb_build_object(
        'posts', (select coalesce(jsonb_agg(to_jsonb(p) || jsonb_build_object('author', who(p."authorId")) order by p."createdAt" desc), '[]') from (
          select p.* from community_posts p join members m on m.id = p."authorId" where p."communityId" = x and p."removedAt" is null and m."suspendedAt" is null and not blocked(uid, m.id) order by p."createdAt" desc limit 50) p),
        'members', (select coalesce(jsonb_agg(jsonb_build_object('userId', v."userId", 'role', v.role, 'user', who(v."userId")) order by v."joinedAt"), '[]') from (
          select v.* from community_members v join members m on m.id = v."userId" where v."communityId" = x and m."suspendedAt" is null and not blocked(uid, m.id) order by v."joinedAt" limit 60) v),
        '_count', jsonb_build_object('members', (select count(*) from community_members where "communityId" = x)),
        'myRole', (select role from community_members where "communityId" = x and "userId" = uid)) from communities g where g.id = x);
    elsif k = 'GET mentorship/profile' then return (select to_jsonb(p) from mentor_profiles p where "userId" = uid);
    elsif k = 'GET mentorship/mine' then
      return jsonb_build_object(
        'incoming', (select coalesce(jsonb_agg(to_jsonb(v) || jsonb_build_object('mentee', who(v."menteeId"))), '[]') from mentor_requests v where v."mentorId" = uid and not blocked(uid, v."menteeId")),
        'outgoing', (select coalesce(jsonb_agg(to_jsonb(v) || jsonb_build_object('mentor', who(v."mentorId"))), '[]') from mentor_requests v where v."menteeId" = uid and not blocked(uid, v."mentorId")),
        'active', (select coalesce(jsonb_agg(to_jsonb(v) || jsonb_build_object('mentor', who(v."mentorId"), 'mentee', who(v."menteeId"))), '[]') from mentorships v where v."endedAt" is null and uid in (v."mentorId", v."menteeId")));
    elsif k = 'GET mentorship/mentors' then
      t := coalesce(q ->> 'expertise', '');
      return (select coalesce(jsonb_agg(to_jsonb(v) || jsonb_build_object('user', who(v."userId"))), '[]') from (
        select v.* from mentor_profiles v join members m on m.id = v."userId" join profiles p on p."userId" = v."userId"
        where v."isMentor" and v."userId" <> uid and m."suspendedAt" is null and p.searchable and p.visibility = 'MEMBERS' and not blocked(uid, v."userId")
          and (t = '' or t = any(v.expertise)) limit 60) v);
    -- ---- staff
    elsif s[1] = 'admin' then
      if rank(me.role) < 2 then perform fail(403, 'You don''t have permission to do that.'); end if;
      if k = 'GET admin/reports' then
        return (select coalesce(jsonb_agg(to_jsonb(v) || jsonb_build_object('reporter', who(v."reporterId")) order by v."createdAt"), '[]') from (select * from reports where status = 'OPEN' order by "createdAt" limit 50) v);
      elsif k = 'GET admin/opportunities' then
        return (select coalesce(jsonb_agg(opp_json(uid, v) order by v."createdAt"), '[]') from (select * from opportunities where status = 'PENDING' order by "createdAt" limit 50) v);
      elsif k = 'GET admin/history' then
        return (select coalesce(jsonb_agg(to_jsonb(v) || jsonb_build_object('actor', who(v."actorId")) order by v."createdAt" desc), '[]') from (select * from audit order by "createdAt" desc limit 100) v);
      elsif k = 'GET admin/overview' then
        return jsonb_build_object('Members', (select count(*) from members), 'Posts', (select count(*) from posts),
          'Accepted connections', (select count(*) from connections where status = 'ACCEPTED'), 'Open reports', (select count(*) from reports where status = 'OPEN'),
          'Opportunities to review', (select count(*) from opportunities where status = 'PENDING'));
      end if;
      if rank(me.role) < 3 then perform fail(403, 'You don''t have permission to do that.'); end if;
      if k = 'GET admin/users' then
        t := lower(left(coalesce(q ->> 'q', ''), 80));
        return (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'name', name, 'email', email, 'role', role, 'suspendedAt', "suspendedAt") order by "createdAt" desc), '[]') from (
          select * from members where t = '' or position(t in lower(name || ' ' || email || ' ' || coalesce(username, ''))) > 0 order by "createdAt" desc limit 50) v);
      elsif k = 'GET admin/communities' then return (select coalesce(jsonb_agg(to_jsonb(g) order by name), '[]') from communities g);
      elsif k = 'GET admin/announcements' then return (select coalesce(jsonb_agg(to_jsonb(v) order by "createdAt" desc), '[]') from (select * from announcements order by "createdAt" desc limit 20) v);
      end if;
    end if;
    perform fail(404, 'No such page.');
  end if;

  -- ---- changing
  if k = 'POST posts' then
    perform limit_('post:' || uid, 20, 600);
    t := coalesce(nullif(b ->> 'type', ''), 'TEXT');
    if t = 'ANNOUNCEMENT' and rank(me.role) < 3 then perform fail(403, 'Only admins can post announcements.'); end if;
    res := coalesce(b -> 'images', '[]');
    if exists (select 1 from jsonb_array_elements_text(res) i where i !~ ('^lpx:' || uid || '/[a-z0-9-]+\.(webp|jpg)$')) then perform fail(400, 'Upload the image again.'); end if;
    x := nullif(b ->> 'sharedPostId', '')::uuid;
    if x is not null and not sees_post(uid, x) then perform fail(404, 'That post was not found.'); end if;
    insert into posts ("authorId", type, body, link, hashtags, images, "sharedPostId", shared)
      values (uid, t, txt(b, 'body'), txt(b, 'link', false), tags(b ->> 'body'), array(select jsonb_array_elements_text(res)), x, x is not null) returning id into y;
    perform mention(uid, b ->> 'body', y);
    return jsonb_build_object('id', y);
  elsif k ~ ('^PATCH posts/' || uuid_ || '$') then
    update posts set body = txt(b, 'body'), hashtags = tags(b ->> 'body'), "editedAt" = now() where id = s[2]::uuid and "authorId" = uid and "removedAt" is null;
    if not found then perform fail(404, 'That post was not found.'); end if;
  elsif k ~ ('^DELETE posts/' || uuid_ || '$') then
    select * into o from posts where id = s[2]::uuid;
    if o.id is null or (o."authorId" <> uid and rank(me.role) < 2) then perform fail(404, 'That post was not found.'); end if;
    delete from posts where id = o.id;
    if o."authorId" <> uid then perform log(uid, 'post.delete', o.id::text); end if;
  elsif k ~ ('^(PUT|DELETE) posts/' || uuid_ || '/like$') then
    x := s[2]::uuid;
    if not sees_post(uid, x) then perform fail(404, 'That post was not found.'); end if;
    if p_method = 'DELETE' then delete from likes where "userId" = uid and "postId" = x;
    else
      insert into likes values (uid, x) on conflict do nothing;
      if found then perform notify((select "authorId" from posts where id = x), uid, 'LIKE', me.name || ' liked your post', '/post/' || x); end if;
    end if;
  elsif k ~ ('^POST posts/' || uuid_ || '/comments$') then
    perform limit_('comment:' || uid, 30, 300);
    x := s[2]::uuid;
    if not sees_post(uid, x) then perform fail(404, 'That post was not found.'); end if;
    insert into comments ("postId", "authorId", body) values (x, uid, txt(b, 'body')) returning id into y;
    perform notify((select "authorId" from posts where id = x), uid, 'COMMENT', me.name || ' commented on your post', '/post/' || x);
    perform mention(uid, b ->> 'body', x);
    return jsonb_build_object('id', y);
  elsif k ~ ('^PATCH comments/' || uuid_ || '$') then
    update comments set body = txt(b, 'body'), "editedAt" = now() where id = s[2]::uuid and "authorId" = uid;
    if not found then perform fail(404, 'That comment was not found.'); end if;
  elsif k ~ ('^DELETE comments/' || uuid_ || '$') then
    delete from comments z where z.id = s[2]::uuid and (rank(me.role) >= 2 or z."authorId" = uid or exists (select 1 from posts p where p.id = z."postId" and p."authorId" = uid));
    if not found then perform fail(404, 'That comment was not found.'); end if;

  elsif k = 'POST connections' then
    perform limit_('connect:' || uid, 30, 3600);
    x := (b ->> 'userId')::uuid;
    if x = uid then perform fail(400, 'You can''t connect with yourself.'); end if;
    perform reachable(uid, x);
    select "connectionPolicy" into t from profiles where "userId" = x;
    if t = 'NOBODY' then perform fail(403, 'This member is not accepting requests.'); end if;
    if t = 'MUTUALS' and not exists (select 1 from circle(x) z where z in (select circle(uid))) then
      perform fail(403, 'This member only accepts requests from people who share a connection.'); end if;
    begin
      insert into connections ("requesterId", "addresseeId", note) values (uid, x, txt(b, 'note', false)) returning id into y;
    exception when unique_violation then perform fail(409, 'A request or connection already exists.');
    end;
    perform notify(x, uid, 'CONNECTION_REQUEST', me.name || ' wants to connect', '/connections');
    return jsonb_build_object('id', y);
  elsif k ~ ('^POST connections/' || uuid_ || '/respond$') then
    -- Only the addressee of a pending request can answer it.
    select * into c from connections where id = s[2]::uuid and "addresseeId" = uid and status = 'PENDING';
    if c.id is null then perform fail(404, 'That request was not found.'); end if;
    if coalesce(b ->> 'accept', '') <> 'true' then delete from connections where id = c.id;
    else
      perform reachable(uid, c."requesterId");
      update connections set status = 'ACCEPTED' where id = c.id;
      perform notify(c."requesterId", uid, 'CONNECTION_ACCEPTED', me.name || ' accepted your request', '/u/' || me.username);
    end if;
  elsif k ~ ('^DELETE connections/' || uuid_ || '$') then
    delete from connections where id = s[2]::uuid and ("requesterId" = uid or ("addresseeId" = uid and status = 'ACCEPTED'));
    if not found then perform fail(404, 'That connection was not found.'); end if;

  elsif k = 'POST conversations' then
    x := (b ->> 'userId')::uuid;
    perform may_message(uid, x);
    insert into conversations (low, high) values (least(uid, x), greatest(uid, x)) on conflict (low, high) do update set low = excluded.low returning id into y;
    insert into participants ("conversationId", "userId") values (y, uid), (y, x) on conflict do nothing;
    return jsonb_build_object('id', y);
  elsif k ~ ('^POST conversations/' || uuid_ || '/messages$') then
    perform limit_('message:' || uid, 30, 60);
    x := s[2]::uuid; y := other(uid, x);
    perform may_message(uid, y);
    insert into messages ("conversationId", "senderId", body) values (x, uid, txt(b, 'body'));
    update conversations set "updatedAt" = clock_timestamp() where id = x;
    update participants set "lastReadAt" = clock_timestamp() where "conversationId" = x and "userId" = uid;
    -- At most one unread message notification per conversation.
    if not exists (select 1 from notifications where "userId" = y and type = 'MESSAGE' and href = '/messages/' || x and "readAt" is null) then
      perform notify(y, uid, 'MESSAGE', 'New message from ' || me.name, '/messages/' || x);
    end if;

  elsif k = 'POST notifications/read-all' then update notifications set "readAt" = now() where "userId" = uid and "readAt" is null;
  elsif k ~ ('^(POST notifications/' || uuid_ || '/read|DELETE notifications/' || uuid_ || ')$') then
    if p_method = 'DELETE' then delete from notifications where id = s[2]::uuid and "userId" = uid;
    else update notifications set "readAt" = now() where id = s[2]::uuid and "userId" = uid; end if;
    if not found then perform fail(404, 'Not found.'); end if;
  elsif k = 'PUT notification-preferences' then
    insert into prefs values (uid, (b ->> 'inApp')::boolean, (b ->> 'connections')::boolean, (b ->> 'messages')::boolean, (b ->> 'activity')::boolean)
    on conflict ("userId") do update set "inApp" = excluded."inApp", connections = excluded.connections, messages = excluded.messages, activity = excluded.activity;

  elsif k = 'POST blocks' then
    x := (b ->> 'userId')::uuid;
    if x = uid then perform fail(400, 'You can''t block yourself.'); end if;
    if not exists (select 1 from members where id = x) then perform fail(404, 'That member was not found.'); end if;
    insert into blocks values (uid, x) on conflict do nothing;
    delete from connections where ("requesterId" = uid and "addresseeId" = x) or ("requesterId" = x and "addresseeId" = uid);
    delete from mentor_requests where ("menteeId" = uid and "mentorId" = x) or ("menteeId" = x and "mentorId" = uid);
    update mentorships set "endedAt" = now() where "endedAt" is null and (("menteeId" = uid and "mentorId" = x) or ("menteeId" = x and "mentorId" = uid));
    delete from bookmarks where ("userId" = uid and "profileUserId" = x) or ("userId" = x and "profileUserId" = uid);
    delete from notifications where ("userId" = uid and "actorId" = x) or ("userId" = x and "actorId" = uid);
  elsif k ~ ('^DELETE blocks/' || uuid_ || '$') then delete from blocks where "blockerId" = uid and "blockedId" = s[2]::uuid;

  elsif k = 'POST reports' then
    perform limit_('report:' || uid, 20, 3600);
    x := (b ->> 'targetId')::uuid;
    -- The reporter must be able to see the item; moderators get a copy.
    case b ->> 'targetType'
      when 'USER' then select name into t from members where id = x;
      when 'POST' then select body into t from posts where id = x and sees_post(uid, id);
      when 'COMMENT' then select body into t from comments where id = x and sees_post(uid, "postId");
      when 'OPPORTUNITY' then select title into t from opportunities where id = x and status = 'APPROVED';
      when 'COMMUNITY_POST' then select body into t from community_posts where id = x and "removedAt" is null;
      when 'EVENT' then select name into t from events where id = x and "removedAt" is null;
      -- A private message is only shared with moderators when a participant reports it.
      when 'MESSAGE' then select z.body into t from messages z join participants p on p."conversationId" = z."conversationId" and p."userId" = uid where z.id = x and z."senderId" <> uid;
      else t := null;
    end case;
    if t is null then perform fail(404, 'Not found.'); end if;
    insert into reports ("reporterId", "targetType", "targetId", reason, snapshot) values (uid, b ->> 'targetType', x, txt(b, 'reason'), left(t, 2000))
    on conflict ("reporterId", "targetType", "targetId") do update set reason = excluded.reason, status = 'OPEN', "resolvedAt" = null;

  elsif k = 'PUT mentorship/profile' then
    insert into mentor_profiles values (uid, coalesce((b ->> 'isMentor')::boolean, false), coalesce((b ->> 'seekingMentor')::boolean, false),
      array(select jsonb_array_elements_text(coalesce(b -> 'expertise', '[]'))), array(select jsonb_array_elements_text(coalesce(b -> 'areas', '[]'))),
      txt(b, 'experience', false), txt(b, 'availability', false), txt(b, 'description', false))
    on conflict ("userId") do update set "isMentor" = excluded."isMentor", "seekingMentor" = excluded."seekingMentor", expertise = excluded.expertise,
      areas = excluded.areas, experience = excluded.experience, availability = excluded.availability, description = excluded.description;
  elsif k = 'POST mentorship/requests' then
    perform limit_('mentor:' || uid, 10, 3600);
    x := (b ->> 'mentorId')::uuid;
    if x = uid then perform fail(400, 'You can''t mentor yourself.'); end if;
    perform reachable(uid, x);
    if not exists (select 1 from mentor_profiles where "userId" = x and "isMentor") then perform fail(403, 'This member is not taking mentees.'); end if;
    if exists (select 1 from mentorships where "mentorId" = x and "menteeId" = uid and "endedAt" is null) then perform fail(409, 'You already have this mentorship.'); end if;
    if exists (select 1 from mentor_requests where "mentorId" = x and "menteeId" = uid) then perform fail(409, 'You already sent a request.'); end if;
    insert into mentor_requests ("mentorId", "menteeId", message) values (x, uid, txt(b, 'message'));
    perform notify(x, uid, 'MENTORSHIP', me.name || ' asked you to mentor her', '/mentorship');
  elsif k ~ ('^POST mentorship/requests/' || uuid_ || '/respond$') then
    select * into r from mentor_requests where id = s[3]::uuid and "mentorId" = uid;
    if not found then perform fail(404, 'That request was not found.'); end if;
    if coalesce(b ->> 'accept', '') = 'true' then
      perform reachable(uid, r."menteeId");
      insert into mentorships ("mentorId", "menteeId") values (uid, r."menteeId");
      perform notify(r."menteeId", uid, 'MENTORSHIP', me.name || ' accepted your mentorship request', '/mentorship');
    end if;
    delete from mentor_requests where id = r.id;
  elsif k ~ ('^DELETE mentorship/relationships/' || uuid_ || '$') then
    update mentorships set "endedAt" = now() where id = s[3]::uuid and "endedAt" is null and uid in ("mentorId", "menteeId");
    if not found then perform fail(404, 'That mentorship was not found.'); end if;

  elsif k = 'POST opportunities' then
    perform limit_('opportunity:' || uid, 10, 3600);
    t := case when rank(me.role) >= 2 then 'APPROVED' else 'PENDING' end;
    insert into opportunities ("authorId", title, organization, description, category, location, remote, requirements, "applyUrl", "closesAt", status)
    values (uid, txt(b,'title'), txt(b,'organization'), txt(b,'description'), txt(b,'category'), txt(b,'location',false), coalesce((b->>'remote')::boolean, false),
      txt(b,'requirements',false), txt(b,'applyUrl'), nullif(b->>'closesAt','')::date, t) returning id into y;
    return jsonb_build_object('id', y, 'status', t);
  elsif k ~ ('^DELETE opportunities/' || uuid_ || '$') then
    delete from opportunities where id = s[2]::uuid and "authorId" = uid;
    if not found then perform fail(404, 'Not found.'); end if;
  elsif k ~ ('^(PUT|DELETE) opportunities/' || uuid_ || '/bookmark$') then
    x := s[2]::uuid;
    if p_method = 'DELETE' then delete from opportunity_saves where "userId" = uid and "opportunityId" = x;
    else
      if not exists (select 1 from opportunities where id = x and status = 'APPROVED') then perform fail(404, 'That opportunity was not found.'); end if;
      insert into opportunity_saves ("userId", "opportunityId") values (uid, x) on conflict do nothing;
    end if;
  elsif k ~ ('^(PUT|DELETE) bookmarks/(post|profile|event)/' || uuid_ || '$') then
    x := s[3]::uuid;
    if p_method = 'DELETE' then delete from bookmarks where "userId" = uid and x in ("postId", "profileUserId", "eventId");
    else
      if s[2] = 'post' and not sees_post(uid, x) then perform fail(404, 'That post was not found.'); end if;
      if s[2] = 'profile' then perform reachable(uid, x); end if;
      if s[2] = 'event' and not exists (select 1 from events where id = x and "removedAt" is null) then perform fail(404, 'That event was not found.'); end if;
      insert into bookmarks ("userId", "postId", "profileUserId", "eventId")
        values (uid, case when s[2] = 'post' then x end, case when s[2] = 'profile' then x end, case when s[2] = 'event' then x end) on conflict do nothing;
    end if;

  elsif k ~ ('^(PUT|DELETE) communities/' || uuid_ || '/membership$') then
    x := s[2]::uuid;
    if p_method = 'PUT' then
      if not exists (select 1 from communities where id = x) then perform fail(404, 'That group was not found.'); end if;
      insert into community_members ("communityId", "userId") values (x, uid) on conflict do nothing;
    else
      if (select role from community_members where "communityId" = x and "userId" = uid) = 'OWNER'
        and (select count(*) from community_members where "communityId" = x and role = 'OWNER') = 1 then perform fail(400, 'Make someone else an owner before you leave.'); end if;
      delete from community_members where "communityId" = x and "userId" = uid;
    end if;
  elsif k ~ ('^PATCH communities/' || uuid_ || '/members/' || uuid_ || '$') then
    x := s[2]::uuid; y := s[4]::uuid; t := b ->> 'role';
    declare mine text := (select role from community_members where "communityId" = x and "userId" = uid);
            theirs text := (select role from community_members where "communityId" = x and "userId" = y);
    begin
      if theirs is null then perform fail(404, 'That member was not found.'); end if;
      if not (coalesce(mine = 'OWNER', false) or rank(me.role) >= 3 or coalesce(mine = 'MODERATOR' and t = 'REMOVE' and theirs = 'MEMBER', false)) then
        perform fail(403, 'You don''t have permission to do that.'); end if;
      if y = uid then perform fail(400, 'Use Leave group for yourself.'); end if;
      if t = 'REMOVE' then delete from community_members where "communityId" = x and "userId" = y;
      else update community_members set role = t where "communityId" = x and "userId" = y; end if;
      perform log(uid, 'group.member.' || lower(t), y::text, x::text);
    end;
  elsif k ~ ('^POST communities/' || uuid_ || '/posts$') then
    perform limit_('discussion:' || uid, 20, 600);
    x := s[2]::uuid;
    if not exists (select 1 from community_members where "communityId" = x and "userId" = uid) then perform fail(403, 'Join the group to post in it.'); end if;
    insert into community_posts ("communityId", "authorId", title, body) values (x, uid, txt(b, 'title'), txt(b, 'body'));
  elsif k ~ ('^DELETE community-posts/' || uuid_ || '$') then
    select * into r from community_posts where id = s[2]::uuid and "removedAt" is null;
    if not found then perform fail(404, 'That post was not found.'); end if;
    if r."authorId" <> uid and rank(me.role) < 2 and not exists (select 1 from community_members where "communityId" = r."communityId" and "userId" = uid and role in ('OWNER','MODERATOR')) then
      perform fail(403, 'You don''t have permission to do that.'); end if;
    update community_posts set "removedAt" = now() where id = r.id;
    if r."authorId" <> uid then perform log(uid, 'group.post.remove', r.id::text); end if;

  elsif k = 'POST events' then
    perform limit_('event:' || uid, 10, 3600);
    if coalesce((b ->> 'startsAt')::timestamptz <= now(), true) then perform fail(400, 'Choose a future date and time.'); end if;
    insert into events ("organizerId", name, description, "startsAt", location) values (uid, txt(b,'name'), txt(b,'description'), (b->>'startsAt')::timestamptz, txt(b,'location'));
  elsif k ~ ('^DELETE events/' || uuid_ || '$') then
    delete from events where id = s[2]::uuid and (rank(me.role) >= 2 or "organizerId" = uid);
    if not found then perform fail(404, 'Not found.'); end if;
  elsif k ~ ('^(PUT|DELETE) events/' || uuid_ || '/rsvp$') then
    x := s[2]::uuid;
    if p_method = 'DELETE' then delete from rsvps where "eventId" = x and "userId" = uid;
    else
      if not exists (select 1 from events where id = x and "removedAt" is null and "startsAt" > now()) then perform fail(400, 'RSVPs are closed for this event.'); end if;
      insert into rsvps values (x, uid) on conflict do nothing;
    end if;

  elsif s[1] = 'admin' then
    if rank(me.role) < 2 then perform fail(403, 'You don''t have permission to do that.'); end if;
    if k ~ ('^POST admin/reports/' || uuid_ || '$') then
      select * into r from reports where id = s[3]::uuid;
      if not found then perform fail(404, 'That report was not found.'); end if;
      t := b ->> 'action'; x := r."targetId";
      if t = 'remove' then
        case r."targetType"
          when 'USER' then perform suspend(uid, me.role, x, true);
          when 'POST' then update posts set "removedAt" = now() where id = x;
          when 'COMMENT' then delete from comments where id = x;
          when 'MESSAGE' then delete from messages where id = x;
          when 'OPPORTUNITY' then update opportunities set status = 'REMOVED' where id = x;
          when 'COMMUNITY_POST' then update community_posts set "removedAt" = now() where id = x;
          when 'EVENT' then update events set "removedAt" = now() where id = x;
        end case;
      elsif t is distinct from 'dismiss' then perform fail(400, 'Choose an action.');
      end if;
      update reports set status = case when t = 'remove' then 'RESOLVED' else 'DISMISSED' end, "resolvedAt" = now() where "targetType" = r."targetType" and "targetId" = x and status = 'OPEN';
      perform log(uid, 'report.' || t, x::text, r."targetType");
    elsif k ~ ('^POST admin/opportunities/' || uuid_ || '$') then
      t := b ->> 'status';
      if t is null or t not in ('APPROVED','REMOVED') then perform fail(400, 'Choose a status.'); end if;
      update opportunities set status = t where id = s[3]::uuid;
      if not found then perform fail(404, 'Not found.'); end if;
      perform log(uid, 'opportunity.' || lower(t), s[3]);
    else
      if rank(me.role) < 3 then perform fail(403, 'You don''t have permission to do that.'); end if;
      if k ~ ('^POST admin/users/' || uuid_ || '/suspension$') then
        perform suspend(uid, me.role, s[3]::uuid, coalesce((b ->> 'suspended')::boolean, false));
      elsif k ~ ('^PUT admin/users/' || uuid_ || '/role$') then
        if rank(me.role) < 4 then perform fail(403, 'You don''t have permission to do that.'); end if;
        if s[3]::uuid = uid then perform fail(400, 'You can''t change your own role.'); end if;
        update members set role = b ->> 'role' where id = s[3]::uuid;
        perform log(uid, 'user.role', s[3], b ->> 'role');
      elsif k = 'POST admin/announcements' then
        perform limit_('announce:' || uid, 5, 3600);
        insert into announcements (title, body) values (txt(b,'title'), txt(b,'body'));
        insert into notifications ("userId", type, text, href) select m.id, 'ANNOUNCEMENT', left(txt(b,'title') || ': ' || txt(b,'body'), 300), '/notifications'
          from members m left join prefs p on p."userId" = m.id where m."suspendedAt" is null and coalesce(p."inApp", true);
        perform log(uid, 'announcement.create', '', txt(b,'title'));
      elsif k = 'POST admin/communities' then
        t := btrim(lower(regexp_replace(txt(b,'name'), '[^A-Za-z0-9]+', '-', 'g')), '-');
        if t = '' or exists (select 1 from communities where slug = t or name = txt(b,'name')) then perform fail(409, 'Choose a different group name.'); end if;
        insert into communities (slug, name, description) values (t, txt(b,'name'), txt(b,'description')) returning id into x;
        insert into community_members ("communityId", "userId", role) values (x, uid, 'OWNER');
        perform log(uid, 'community.create', t);
      elsif k ~ ('^DELETE admin/communities/' || uuid_ || '$') then
        delete from communities where id = s[3]::uuid;
        perform log(uid, 'community.delete', s[3]);
      else perform fail(404, 'No such action.');
      end if;
    end if;
  else perform fail(404, 'No such action.');
  end if;
  return null;
end $$;

revoke all on all functions in schema lpx from public, anon, authenticated;

create or replace function public.lpx_api(p_method text, p_path text, p_query jsonb default '{}', p_body jsonb default '{}') returns jsonb
language sql security definer set search_path = lpx, pg_temp as $$
  select lpx.api(p_method, p_path, coalesce(p_query, '{}'), coalesce(p_body, '{}')) $$;
-- The only thing visitors can read: members who chose to appear on the public home page.
create or replace function public.lpx_featured() returns jsonb language sql stable security definer set search_path = lpx, pg_temp as $$
  select coalesce(jsonb_agg(jsonb_build_object('name', name, 'headline', headline)), '[]') from (
    select m.name, p.headline from members m join profiles p on p."userId" = m.id
    where m."suspendedAt" is null and p."featureOnLanding" and p.visibility = 'MEMBERS' and p."onboardedAt" is not null limit 3) f $$;
revoke all on function public.lpx_api(text, text, jsonb, jsonb), public.lpx_featured() from public, anon, authenticated;
grant execute on function public.lpx_api(text, text, jsonb, jsonb) to authenticated;
grant execute on function public.lpx_featured() to anon, authenticated;

insert into lpx.communities (slug, name, description)
select trim(both '-' from regexp_replace(lower(n), '[^a-z0-9]+', '-', 'g')), n, 'A place for ' || replace(n, 'Women', 'women') || ' to ask questions and share work.'
from unnest(array['Women in AI','Women in Software Engineering','Women in Cybersecurity','Women in Data Science','Women in Product','Women Founders','Women in UX/UI','Computer Science Students']) n
on conflict do nothing;

-- Images are private: signed-in people read them, and each person writes only to their own folder.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('lpx-images', 'lpx-images', false, 4194304, array['image/webp','image/jpeg']) on conflict (id) do nothing;
drop policy if exists lpx_read on storage.objects;
drop policy if exists lpx_add on storage.objects;
drop policy if exists lpx_remove on storage.objects;
-- A picture can be opened only by someone who can open what it is attached to.
create or replace function public.lpx_image_visible(file text) returns boolean language sql stable security definer set search_path = lpx, pg_temp as $$
  select exists (select 1 from members v where v.id = auth.uid() and v."suspendedAt" is null and (
    split_part(file, '/', 1) = v.id::text
    or exists (select 1 from posts o where 'lpx:' || file = any(o.images) and sees_post(v.id, o.id))
    or exists (select 1 from members m where m.image = 'lpx:' || file and m."suspendedAt" is null and not blocked(v.id, m.id))
    or exists (select 1 from profiles p join members m on m.id = p."userId" where p."coverImage" = 'lpx:' || file and m."suspendedAt" is null
      and not blocked(v.id, m.id) and (can_see(v.id, m.id) or rank(v.role) >= 2)))) $$;
revoke all on function public.lpx_image_visible(text) from public, anon;
grant execute on function public.lpx_image_visible(text) to authenticated;
create policy lpx_read on storage.objects for select to authenticated using (bucket_id = 'lpx-images' and public.lpx_image_visible(name));
create policy lpx_add on storage.objects for insert to authenticated with check (bucket_id = 'lpx-images' and (storage.foldername(name))[1] = auth.uid()::text);
create policy lpx_remove on storage.objects for delete to authenticated using (bucket_id = 'lpx-images' and (storage.foldername(name))[1] = auth.uid()::text);
