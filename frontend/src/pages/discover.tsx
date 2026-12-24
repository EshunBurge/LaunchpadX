import { api, page, requireMember, requireRole, notFound, redirect, me } from '@/lib/app';
import Link from 'next/link';
import { ProfileCard } from '@/components/member';
import { Empty, Head, Pager } from '@/components/ui';
import { CAREER_STAGES, GOALS, INTERESTS, SKILLS } from '@/lib/constants';

export default page(async ({ searchParams }) => {
  const u = await requireMember(), q = await searchParams;
  const filtering = ['q', 'skill', 'title', 'industry', 'stage', 'location', 'interest', 'goal'].some(k => q[k]);
  const result = await api(`/members?${new URLSearchParams(q as Record<string, string>)}`);
  const top = !filtering && result.page === 1 ? await api('/suggestions?take=3') : [];
  const select = (name: string, text: string, all: string[]) => (
    <label className="field"><span>{text}</span><select name={name} className="input" defaultValue={q[name] ?? ''}><option value="">Any</option>{all.map(v => <option key={v}>{v}</option>)}</select></label>
  );
  const input = (name: string, text: string) => <label className="field"><span>{text}</span><input name={name} className="input" defaultValue={q[name]} maxLength={80} /></label>;
  const params = new URLSearchParams(Object.entries(q).filter(([k, v]) => k !== 'page' && v) as [string, string][]).toString();
  return (
    <>
      <Head title="Discover" sub="Find women who share your skills, goals or interests." />
      <form className="card mb-5 stack" role="search">
        <label className="field"><span>Name or headline</span><input type="search" name="q" className="input" defaultValue={q.q} maxLength={80} /></label>
        <details open={filtering}><summary className="cursor-pointer font-semibold mb-3">Filters</summary>
          <div className="grid gap-3 sm:grid-cols-2">{select('skill', 'Skill', SKILLS)}{input('title', 'Job title')}{input('industry', 'Industry')}{select('stage', 'Career stage', CAREER_STAGES)}{input('location', 'Location')}{select('interest', 'Technology interest', INTERESTS)}{select('goal', 'Professional goal', GOALS)}</div>
        </details>
        <div className="row"><button className="btn primary">Search</button>{filtering && <Link className="btn quiet" href="/discover">Clear</Link>}</div>
      </form>
      {top.length > 0 && <section className="mb-8"><h2 className="mb-3">Suggested for you</h2><div className="grid-cards">{top.map((m: any) => <ProfileCard key={m.id} m={m} />)}</div></section>}
      <h2 className="mb-3">{filtering ? `${result.total} result${result.total === 1 ? '' : 's'}` : 'All members'}</h2>
      {result.people.length ? <div className="grid-cards">{result.people.map((m: any) => <ProfileCard key={m.id} m={m} />)}</div> : <Empty>No members match. Try fewer filters.</Empty>}
      <Pager page={result.page} more={result.page < result.pages} base={`/discover${params ? `?${params}` : ''}`} />
    </>
  );
})
