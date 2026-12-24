import { Contact, PublicShell } from '@/components/public';
export default function Page() {
  return <PublicShell narrow><article className="prose"><h1>Privacy policy</h1><p>Last updated December 2026.</p>
    <h2>What we store</h2><ul><li>Account details: name, email, username and a hashed password.</li><li>What you add: profile, posts, messages, groups, events and saved items.</li><li>Security records: sign-in sessions with IP address and browser, kept by Supabase, and rate-limit counters.</li></ul>
    <h2>Who sees it</h2><p>Your privacy settings control your profile. Messages are visible to the people in the conversation. A moderator sees a single message only if a participant reports it.</p>
    <h2>Services we use</h2><p>GitHub serves the pages, and Supabase keeps accounts, data and images. They process this information for us so the site can work. We don't sell it or show ads.</p>
    <h2>Deleting your data</h2><p>Deleting removes your profile, posts, comments, messages, images and connections. Your sign-in may be shared with other apps by the same maker, so ask to have it removed. Moderation records may keep a copy of reported content and an anonymous log entry. Database backups expire on our host's schedule.</p><Contact /></article></PublicShell>;
}
