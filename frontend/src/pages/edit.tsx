import { profileFields } from '@/lib/fields';
import { api, page, requireMember, requireRole, notFound, redirect, me } from '@/lib/app';
import Link from 'next/link';
import { ActionButton, ApiForm, FormDialog, type Field } from '@/components/client';
import { Photos } from '@/components/profile-edit';
import { Head } from '@/components/ui';

export default page(async () => {
  const u = await requireMember();
  const { experience, education, project, certification } = await api('/me/sections');
  const f = profileFields(u, u.profile.skills);
  const form = (title: string, fields: Field[]) => <section className="card"><h2 className="mb-3">{title}</h2><ApiForm url="/me/profile" method="PATCH" fields={fields} submit="Save changes" /></section>;
  const list = (type: string, title: string, rows: { id: string; name: string }[], fields: Field[]) => (
    <section className="card stack"><h2>{title}</h2>
      {rows.map((r: any) => <div key={r.id} className="row between"><span>{r.name}</span><ActionButton url={`/me/sections/${type}/${r.id}`} method="DELETE" confirm={`Remove ${r.name}?`} className="btn quiet danger">Remove</ActionButton></div>)}
      <div><FormDialog trigger="Add" title={`Add ${title.toLowerCase()}`} url={`/me/sections/${type}`} fields={fields} submit="Add" reset /></div>
    </section>
  );
  const t = (name: string, label: string, required = false, max = 80): Field => ({ name, label, required, max });
  return (
    <div className="stack">
      <Head title="Edit profile"><Link className="btn" href={`/u/${u.username}`}>View profile</Link></Head>
      <section className="card stack"><h2>Photos</h2><Photos /></section>
      {form('Basics', f.basic)}{form('Work', f.work)}{form('About and links', f.about)}{form('Skills and interests', f.skills)}{form('Networking preferences', f.networking)}
      {list('experience', 'Experience', experience.map((x: any) => ({ id: x.id, name: `${x.title}, ${x.organization}` })), [t('title', 'Title', true), t('organization', 'Organization', true), t('period', 'Dates', false, 40), { name: 'description', label: 'Description', type: 'textarea', max: 600 }])}
      {list('education', 'Education', education.map((x: any) => ({ id: x.id, name: x.school })), [t('school', 'School', true, 100), t('program', 'Program', false, 100), t('period', 'Dates', false, 40)])}
      {list('project', 'Projects', project.map((x: any) => ({ id: x.id, name: x.title })), [t('title', 'Title', true), { name: 'description', label: 'Description', type: 'textarea', max: 600 }, { name: 'url', label: 'Link', type: 'url' }])}
      {list('certification', 'Certifications', certification.map((x: any) => ({ id: x.id, name: x.name })), [t('name', 'Name', true, 100), t('issuer', 'Issuer'), t('year', 'Year', false, 10)])}
    </div>
  );
})
