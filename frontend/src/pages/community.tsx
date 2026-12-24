import { api, page, requireMember, requireRole, notFound, redirect, me } from '@/lib/app';
import { ActionButton, FormDialog, Report } from '@/components/client';
import { Empty, Head, Who, when } from '@/components/ui';
import { atLeast } from '@/lib/rules';
import { label } from '@/lib/constants';

export default page(async ({ params }) => {
  const u = await requireMember();
  const g = await api(`/communities/${(await params).slug}`);
  const run = atLeast(u.role, 'MODERATOR') || g.myRole === 'OWNER' || g.myRole === 'MODERATOR', owner = g.myRole === 'OWNER' || atLeast(u.role, 'ADMIN');
  return (
    <>
      <Head title={g.name} sub={g.description}>
        {g.myRole ? <div className="row"><FormDialog trigger="New discussion" title="Start a discussion" className="btn primary" url={`/communities/${g.id}/posts`} submit="Publish" reset done="Published" fields={[{ name: 'title', label: 'Title', required: true, max: 120 }, { name: 'body', label: 'Message', type: 'textarea', required: true, max: 3000 }]} />
          <ActionButton url={`/communities/${g.id}/membership`} method="DELETE" confirm={`Leave ${g.name}?`}>Leave group</ActionButton></div>
          : <ActionButton url={`/communities/${g.id}/membership`} method="PUT" className="btn primary">Join group</ActionButton>}
      </Head>
      <div className="stack">{g.posts.length ? g.posts.map((p: any) => (
        <article key={p.id} className="card stack">
          <Who user={p.author} sub={when(p.createdAt)} /><h2>{p.title}</h2><p className="whitespace-pre-wrap">{p.body}</p>
          <div className="row">{(p.authorId === u.id || run) && <ActionButton url={`/community-posts/${p.id}`} method="DELETE" confirm="Remove this discussion?" className="btn quiet danger">Remove</ActionButton>}{p.authorId !== u.id && <Report type="COMMUNITY_POST" id={p.id} />}</div>
        </article>
      )) : <Empty>No discussions yet.</Empty>}</div>
      <h2 className="mt-8 mb-3">Members ({g._count.members})</h2>
      <ul className="stack">{g.members.map((m: any) => (
        <li key={m.userId} className="card row between"><Who user={m.user} sub={label(m.role)} />
          {m.userId !== u.id && <div className="row">
            {owner && <ActionButton url={`/communities/${g.id}/members/${m.userId}`} method="PATCH" body={{ role: m.role === 'MEMBER' ? 'MODERATOR' : 'MEMBER' }}>{m.role === 'MEMBER' ? 'Make moderator' : 'Make member'}</ActionButton>}
            {owner && m.role !== 'OWNER' && <ActionButton url={`/communities/${g.id}/members/${m.userId}`} method="PATCH" body={{ role: 'OWNER' }} confirm={`Make ${m.user.name} an owner?`}>Make owner</ActionButton>}
            {(owner || (run && m.role === 'MEMBER')) && <ActionButton url={`/communities/${g.id}/members/${m.userId}`} method="PATCH" body={{ role: 'REMOVE' }} confirm={`Remove ${m.user.name} from the group?`} className="btn quiet danger">Remove</ActionButton>}
          </div>}
        </li>
      ))}</ul>
    </>
  );
})
