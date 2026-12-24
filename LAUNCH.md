# Put LaunchpadX online

You need: Node 22 on your computer, a Vercel account, and a Gmail address for sending mail. No domain, GitHub or image service.

## 1. Create the project
Unzip, open a terminal in the `launchpadx` folder and run:

    npx vercel link

Sign in when asked and accept the defaults to create a new project.

## 2. Add the database
On vercel.com, open the project, go to **Storage**, add **Neon** (free plan), choose the US East (Washington, D.C.) region
and connect it to the project. Leave the variable prefix empty. This sets `DATABASE_URL` for you.

## 3. Get a Gmail app password
Best with a new address just for LaunchpadX. Turn on 2-Step Verification, then create a password at
https://myaccount.google.com/apppasswords and copy the 16 characters.

## 4. Add settings
In **Settings > Environment Variables**, add these for Production:

| Name | Value |
|---|---|
| `BETTER_AUTH_SECRET` | run `node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"` and paste the result |
| `EMAIL_MODE` | `smtp` |
| `SMTP_USER` | the Gmail address |
| `SMTP_PASS` | the app password, without spaces |
| `EMAIL_FROM` | `LaunchpadX <the Gmail address>` |
| `ADMIN_EMAIL` | the email you will sign up with; it becomes the superadmin once verified |
| `CONTACT_EMAIL` | optional; shown publicly on Privacy and Terms (otherwise `ADMIN_EMAIL` is shown) |

## 5. Deploy

    npx vercel --prod

This checks the settings, creates the database tables and starting groups, and builds the site.
If a setting is missing it stops and names it. Use the short production address it gives you (`your-project.vercel.app`).

## 6. Check it before you share it
1. Sign up with your `ADMIN_EMAIL`, click the link in the email (look in spam), finish onboarding. **Admin** appears in the menu.
2. Sign up a second account, connect the two, send a message, post with a photo.
3. On your phone: Android Chrome menu > Install app. iPhone Safari: Share > Add to Home Screen.

If sign-up says the request origin was not accepted, add `APP_URL` with your exact https address and deploy again.
If no email arrives, check `SMTP_USER` and `SMTP_PASS`, and the logs in Vercel.

## Know before launching
- Members must be 18 or older.
- Gmail limits a personal account to about 500 emails a day, including notifications. Later, move to Resend with your own domain.
- Vercel's free Hobby plan is for non-commercial use.
- Terms and Privacy have not been reviewed by a lawyer, and the code has not had an independent security review.
- Look at the Admin page daily for reports. Someone has to act on them.
