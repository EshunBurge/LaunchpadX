import { AuthForm } from '@/components/auth';
import { PublicShell } from '@/components/public';
import { oauthProviders } from '@/server/auth';
export const metadata = { title: 'Join' };
export default function Page() { return <PublicShell narrow><AuthForm mode="register" providers={oauthProviders} /></PublicShell>; }
