import { PublicShell } from '@/components/public';
export const metadata = { title: 'Community guidelines' };
export default function Page() {
  return <PublicShell narrow><article className="prose"><h1>Community guidelines</h1><ul>
    <li>Be respectful. Disagree with ideas, not people.</li><li>No harassment, hate, sexual content or unwanted advances.</li><li>No spam, scams or misleading job listings. Never ask applicants for money.</li>
    <li>Don't share anyone's private information or screenshots of private messages.</li><li>Be honest about who you are and what you offer.</li></ul>
    <p>Use Report on any profile, post, comment, message, listing or event. Use Block to stop someone from reaching you. In an emergency, contact local emergency services.</p></article></PublicShell>;
}
