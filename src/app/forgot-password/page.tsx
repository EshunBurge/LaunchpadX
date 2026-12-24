import { AuthForm } from '@/components/auth';
import { PublicShell } from '@/components/public';
export const metadata = { title: 'Reset password' };
export default function Page() { return <PublicShell narrow><AuthForm mode="forgot" /></PublicShell>; }
