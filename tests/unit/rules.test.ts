import { describe, expect, it } from 'vitest';
import { canModerateUser, canSee, hashtags, httpUrl, match, mentions, pairKey, username, atLeast } from '@/lib/rules';
import { matchPath } from '@/server/http';

const blank = { skills: [], goals: [], interests: [], canHelp: [], wantsHelp: [], location: '' };
describe('validation', () => {
  it('normalises and restricts usernames', () => {
    expect(username.parse('  Ada_L ')).toBe('ada_l');
    for (const bad of ['ab', 'has space', 'x'.repeat(25), '<script>']) expect(username.safeParse(bad).success).toBe(false);
  });
  it('only allows web links', () => {
    expect(httpUrl.safeParse('https://example.com').success).toBe(true);
    for (const bad of ['javascript:alert(1)', 'data:text/html,hi', 'ftp://x']) expect(httpUrl.safeParse(bad).success).toBe(false);
  });
});
describe('permissions', () => {
  it('ranks roles', () => { expect(atLeast('ADMIN', 'MODERATOR')).toBe(true); expect(atLeast('USER', 'MODERATOR')).toBe(false); });
  it('lets staff act only on lower ranks', () => {
    expect(canModerateUser('ADMIN', 'USER')).toBe(true);
    expect(canModerateUser('ADMIN', 'ADMIN')).toBe(false);
    expect(canModerateUser('MODERATOR', 'USER')).toBe(false);
  });
  it('applies profile visibility', () => {
    expect(canSee('PRIVATE', { self: false, connected: true })).toBe(false);
    expect(canSee('CONNECTIONS', { self: false, connected: false })).toBe(false);
    expect(canSee('CONNECTIONS', { self: false, connected: true })).toBe(true);
  });
});
describe('connections and feed logic', () => {
  it('gives one key per pair in either direction', () => expect(pairKey('b', 'a')).toBe(pairKey('a', 'b')));
  it('explains a mentorship match first and scores it higher', () => {
    const me = { ...blank, wantsHelp: ['Code review'], skills: ['Python'] };
    const helper = match(me, { ...blank, canHelp: ['Code review'] });
    expect(helper.why).toBe('Can help with code review');
    expect(helper.score).toBeGreaterThan(match(me, { ...blank, skills: ['Python'] }).score);
  });
  it('extracts hashtags and mentions without picking up email addresses', () => {
    expect(hashtags('Ship it #AI #ai #Web_Dev')).toEqual(['ai', 'web_dev']);
    expect(mentions('hi @priya, mail me at a@b.com')).toEqual(['priya']);
  });
  it('matches API paths exactly', () => {
    expect(matchPath('/posts/:id/like', ['posts', '1', 'like'])).toEqual({ id: '1' });
    expect(matchPath('/posts/:id', ['posts', '1', 'like'])).toBeNull();
  });
});
