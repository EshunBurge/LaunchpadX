// Pure business rules, shared by services and unit tests.
import { z } from 'zod';

export const pairKey = (a: string, b: string) => [a, b].sort().join(':');
export const RANK = { USER: 0, MODERATOR: 1, ADMIN: 2, SUPERADMIN: 3 } as const;
export type RoleName = keyof typeof RANK;
export const atLeast = (role: RoleName, min: RoleName) => RANK[role] >= RANK[min];
/** Staff may only act on accounts ranked strictly below their own. */
export const canModerateUser = (actor: RoleName, target: RoleName) => atLeast(actor, 'ADMIN') && RANK[actor] > RANK[target];

export const username = z.string().trim().toLowerCase().regex(/^[a-z0-9_]{3,24}$/, 'Use 3 to 24 letters, numbers or underscores.');
export const httpUrl = z.string().trim().max(300).refine(v => v === '' || /^https?:\/\/[^\s]+$/i.test(v), 'Links must start with http:// or https://');
export const text = (max: number, min = 1) => z.string().trim().min(min, 'This field is required.').max(max, `Keep this under ${max} characters.`);
export const opt = (max: number) => z.string().trim().max(max).default('');

export const hashtags = (body: string) => [...new Set([...body.matchAll(/(?:^|\s)#([\p{L}\p{N}_]{2,40})/gu)].map(m => m[1].toLowerCase()))].slice(0, 10);
export const mentions = (body: string) => [...new Set([...body.matchAll(/(?:^|\s)@([a-z0-9_]{3,24})/gi)].map(m => m[1].toLowerCase()))].slice(0, 10);

export type Matchable = { skills: string[]; goals: string[]; interests: string[]; canHelp: string[]; wantsHelp: string[]; location: string };
/** Explains why two members might want to meet, and scores it for ordering. */
export function match(me: Matchable, them: Matchable) {
  const both = (a: string[], b: string[]) => a.filter(x => b.includes(x));
  const help = both(me.wantsHelp, them.canHelp), give = both(them.wantsHelp, me.canHelp);
  const skills = both(me.skills, them.skills), interests = both(me.interests, them.interests);
  const near = me.location && me.location.toLowerCase() === them.location.toLowerCase();
  const why = help.length ? `Can help with ${help[0].toLowerCase()}`
    : give.length ? `Looking for ${give[0].toLowerCase()}, which you offer`
    : skills.length ? `You both know ${skills.slice(0, 2).join(' and ')}`
    : interests.length ? `You're both into ${interests[0]}`
    : near ? `Also in ${them.location}` : '';
  return { why, score: help.length * 5 + give.length * 4 + skills.length * 2 + interests.length + both(me.goals, them.goals).length + (near ? 3 : 0) };
}
/** Whether a viewer may see a member's full profile. */
export function canSee(visibility: 'MEMBERS' | 'CONNECTIONS' | 'PRIVATE', opts: { self: boolean; connected: boolean; staff?: boolean }) {
  return opts.self || !!opts.staff || visibility === 'MEMBERS' || (visibility === 'CONNECTIONS' && opts.connected);
}
