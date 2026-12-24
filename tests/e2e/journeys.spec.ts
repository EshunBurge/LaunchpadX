import { expect, test, type Page } from '@playwright/test';
import { db, mailLink, member, PASSWORD } from '../integration/helpers';

const noOverflow = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), page.url()).toBeLessThanOrEqual(1);
const shot = (page: Page, name: string) => page.screenshot({ path: `test-results/shots/${name}.png` });

test('the full member journey', async ({ page, browser }) => {
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => m.type() === 'error' && errors.push(m.text()));
  const run = Math.random().toString(36).slice(2, 7), handle = `eve_${run}`, email = `${handle}@example.test`;
  const friend = await member('fay', { skills: ['Python'], headline: 'Data engineer', canHelp: ['Code review'] });
  const listing = await db.opportunity.create({ data: { authorId: friend.id, title: `Test internship ${run}`, organization: 'Test org', description: 'For testing', category: 'INTERNSHIP', applyUrl: 'https://example.com', status: 'APPROVED' } });

  await test.step('landing', async () => { await page.goto('/'); await expect(page.getByRole('heading', { level: 1 })).toContainText('Your Network'); await noOverflow(page); await shot(page, '1-landing'); });
  await test.step('1 register', async () => {
    await page.getByRole('link', { name: 'Join LaunchpadX' }).click();
    await page.getByLabel('Full name').fill(`Eve ${run}`);
    await page.getByLabel('Username').fill(handle);
    await page.getByLabel('Email').fill(email);
    await page.getByLabel(/^Password/).fill(PASSWORD);
    await page.getByLabel('I am 18 or older.').check();
    await page.getByLabel(/I agree to the/).check();
    await page.getByRole('button', { name: 'Create account' }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Check your email' })).toBeVisible();
  });
  await test.step('2 verify email', async () => { await page.goto(await mailLink(email, /Verify/)); await expect(page).toHaveURL(/onboarding/); });
  await test.step('3 onboarding', async () => {
    const next = () => page.getByRole('button', { name: 'Continue', exact: true }).last().click();
    await next();
    await expect(page.getByText('Step 2 of 6')).toBeVisible();
    await page.getByLabel('Professional headline').fill('Learning backend');
    await next();
    await expect(page.getByText('Step 3 of 6')).toBeVisible();
    await page.locator('.chip', { hasText: /^Python$/ }).click();
    await page.waitForTimeout(1500);
    await page.reload(); // progress is saved on the server
    await expect(page.getByText('Step 3 of 6')).toBeVisible();
    await expect(page.getByRole('checkbox', { name: 'Python' })).toBeChecked();
    await next();
    await page.getByRole('group', { name: "I'd like mentorship in" }).locator('.chip', { hasText: 'Code review' }).click();
    await next(); await expect(page.getByText('Step 5 of 6')).toBeVisible();
    await next(); await expect(page.getByText('Step 6 of 6')).toBeVisible();
    await shot(page, '2-onboarding');
    await page.getByRole('button', { name: 'Finish' }).click();
    await expect(page).toHaveURL(/feed/);
  });
  await test.step('4 edit profile', async () => {
    await page.goto('/profile/edit');
    const about = page.locator('section', { has: page.getByRole('heading', { name: 'About and links' }) });
    await about.getByLabel('About you').fill('I like compilers.');
    await about.getByRole('button', { name: 'Save changes' }).click();
    await expect(page.getByRole('status').getByText('Saved', { exact: true })).toBeVisible();
    await page.goto(`/u/${handle}`); await expect(page.getByText('I like compilers.')).toBeVisible(); await noOverflow(page);
  });
  await test.step('5 and 6 discover and connect', async () => {
    await page.goto(`/discover?q=${friend.handle}`);
    await expect(page.getByText('Can help with code review')).toBeVisible();
    await shot(page, '3-discover');
    await page.getByRole('button', { name: 'Connect', exact: true }).click();
    await page.getByRole('button', { name: 'Send request' }).click();
    await expect(page.getByRole('button', { name: 'Cancel request' })).toBeVisible();
  });
  const other = await browser.newContext({ ...test.info().project.use });
  await other.addCookies([...friend.jar].map(([name, value]) => ({ name, value, url: process.env.APP_URL || 'http://localhost:3000' })));
  const f = await other.newPage();
  await test.step('7 accept', async () => { await f.goto('/connections?tab=requests'); await f.getByRole('button', { name: 'Accept' }).click(); await expect(f.getByText('Requests (0)')).toBeVisible(); });
  const body = `Hello from the test ${run}`;
  await test.step('8 create a post', async () => {
    await page.goto('/feed?tab=latest');
    await page.getByLabel('Write a post').fill(`${body} #testing`);
    await page.getByRole('button', { name: 'Post', exact: true }).click();
    await expect(page.getByRole('article').filter({ hasText: body })).toBeVisible();
    await shot(page, '4-feed');
  });
  await test.step('9 like and comment', async () => {
    await f.goto('/feed?tab=following');
    const post = f.getByRole('article').filter({ hasText: body });
    await post.getByRole('button', { name: /^Like/ }).click();
    await expect(post.getByRole('button', { name: 'Liked 1' })).toBeVisible();
    await post.getByRole('button', { name: /Comments/ }).click();
    await post.getByLabel('Write a comment').fill('Nice work');
    await post.getByRole('button', { name: 'Comment', exact: true }).click();
    await expect(post.getByText('Nice work')).toBeVisible();
  });
  await test.step('10 message with live delivery', async () => {
    await page.goto(`/u/${friend.handle}`);
    await page.getByRole('button', { name: 'Message' }).click();
    await expect(page).toHaveURL(/\/messages\/[a-z0-9]+$/);
    await f.goto(page.url());
    await page.getByLabel('Message', { exact: true }).fill('Are you free this week?');
    await page.getByRole('button', { name: 'Send' }).click();
    await expect(f.getByRole('log').getByText('Are you free this week?')).toBeVisible(); // arrives without reload
    await expect(page.getByText(', read')).toBeVisible();
    await shot(page, '5-chat'); await noOverflow(page);
  });
  await test.step('11 notifications', async () => { await page.goto('/notifications'); await expect(page.getByText(/liked your post/)).toBeVisible(); await expect(page.getByText(/commented on your post/)).toBeVisible(); });
  await test.step('12 save an opportunity', async () => {
    await page.goto(`/opportunities/${listing.id}`);
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Saved' })).toBeVisible();
    await page.goto('/saved?tab=opportunities'); await expect(page.getByText(`Test internship ${run}`)).toBeVisible();
  });
  await test.step('13 privacy settings', async () => {
    await page.goto('/settings?tab=privacy');
    await page.getByLabel(/Who can see your full profile/).selectOption('CONNECTIONS');
    await page.getByRole('button', { name: 'Save privacy settings' }).click();
    await expect(page.getByRole('status').getByText('Saved', { exact: true })).toBeVisible();
    expect((await db.user.findUniqueOrThrow({ where: { username: handle }, include: { profile: true } })).profile!.visibility).toBe('CONNECTIONS');
    await shot(page, '6-settings');
  });
  await test.step('every section renders without sideways scrolling', async () => {
    for (const path of ['/feed', '/discover', '/connections', '/messages', '/notifications', '/mentorship', '/mentorship?tab=settings', '/opportunities', '/communities', '/events', '/saved', '/settings', '/settings?tab=security', '/profile/edit']) {
      await page.goto(path); await expect(page.locator('h1')).toBeVisible(); await noOverflow(page);
    }
  });
  await test.step('14 and 15 log out and back in', async () => {
    await page.getByRole('button', { name: 'More' }).click();
    await page.getByRole('button', { name: 'Log out' }).click();
    await expect(page).toHaveURL(/login/);
    await page.goto('/feed'); await expect(page).toHaveURL(/login/);
    await page.getByLabel('Email').fill(email);
    await page.getByLabel('Password').fill(PASSWORD);
    await page.getByRole('button', { name: 'Log in' }).click();
    await expect(page).toHaveURL(/feed/);
  });
  await test.step('dark theme on desktop', async () => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.context().addCookies([{ name: 'theme', value: 'dark', url: page.url() }]);
    await page.goto('/feed'); await noOverflow(page); await shot(page, '7-desktop-dark');
    await page.goto('/discover'); await shot(page, '8-desktop-discover');
  });
  expect(errors).toEqual([]);
});

test('signed-out visitors and members cannot reach protected pages', async ({ page }) => {
  for (const path of ['/feed', '/messages', '/settings', '/admin']) { await page.goto(path); await expect(page).toHaveURL(/login/); }
  const m = await member('gus');
  await page.context().addCookies([...m.jar].map(([name, value]) => ({ name, value, url: process.env.APP_URL || 'http://localhost:3000' })));
  await page.goto('/admin'); await expect(page).toHaveURL(/feed/);
});

test('invalid input shows an error', async ({ page }) => {
  await page.goto('/login');
  await page.getByLabel('Email').fill('nobody@example.test');
  await page.getByLabel('Password').fill('wrong-password-1');
  await page.getByRole('button', { name: 'Log in' }).click();
  await expect(page.getByRole('alert').filter({ hasText: /invalid/i })).toBeVisible();
});

test('installable, with an offline page and nothing private cached', async ({ page, context }) => {
  const manifest = await (await page.request.get('/manifest.webmanifest')).json();
  expect(manifest.display).toBe('standalone');
  for (const icon of manifest.icons) expect((await page.request.get(icon.src)).ok()).toBe(true);
  const m = await member('pwa');
  await context.addCookies([...m.jar].map(([name, value]) => ({ name, value, url: process.env.APP_URL || 'http://localhost:3000' })));
  await page.goto('/feed');
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => null));
  await page.reload();
  await page.goto('/messages');
  const cached: string[] = await page.evaluate(async () => (await Promise.all((await caches.keys()).map(async k => (await (await caches.open(k)).keys()).map(r => new URL(r.url).pathname)))).flat());
  expect(cached.filter(p => !/^\/(_next\/static|icons|brand)\/|^\/offline\.html$/.test(p))).toEqual([]);
  await context.setOffline(true);
  await page.goto('/feed');
  await expect(page.getByRole('heading', { name: "You're offline" })).toBeVisible();
});
