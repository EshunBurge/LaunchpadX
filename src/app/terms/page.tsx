import { Contact, PublicShell } from '@/components/public';
export const dynamic = 'force-dynamic';
export const metadata = { title: 'Terms' };
export default function Page() {
  return <PublicShell narrow><article className="prose"><h1>Terms of use</h1><p>Last updated December 2026.</p>
    <h2>Who can join</h2><p>You must be 18 or older. LaunchpadX is a community for women in technology, and for people who support them as mentors and allies under the same guidelines.</p>
    <h2>Your content</h2><p>You keep ownership of what you post. You give LaunchpadX permission to store and show it to the people your privacy settings allow.</p>
    <h2>Moderation</h2><p>Content that breaks the community guidelines can be removed, and accounts can be suspended.</p>
    <h2>Opportunities</h2><p>Listings are submitted by members. Check an organization yourself before sharing personal details or paying anything.</p><Contact /></article></PublicShell>;
}
