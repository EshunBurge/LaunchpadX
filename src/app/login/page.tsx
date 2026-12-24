import { redirect } from 'next/navigation';
import { AuthForm } from '@/components/auth';
import { PublicShell } from '@/components/public';
import { oauthProviders } from '@/server/auth';
import { currentUser } from '@/server/session';
export const metadata = { title: 'Log in' };
export default async function Page() {
  if (await currentUser()) redirect('/feed');
  return <PublicShell narrow><AuthForm mode="login" providers={oauthProviders} /></PublicShell>;
}
