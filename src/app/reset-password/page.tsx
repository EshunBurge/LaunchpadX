import { AuthForm } from '@/components/auth';
import { PublicShell } from '@/components/public';
export const metadata = { title: 'New password' };
export default async function Page({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  return <PublicShell narrow>{token ? <AuthForm mode="reset" token={token} /> : <p className="card">This reset link is invalid or has expired. <a href="/forgot-password">Request a new one.</a></p>}</PublicShell>;
}
