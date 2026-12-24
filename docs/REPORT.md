# LaunchpadX final report

**Status:** implemented and tested on a local machine. Not deployed. Not independently security-reviewed.

## 1. Features
Landing page; registration, verification, login, logout, password reset, email and password change, account deletion;
six-step onboarding with autosave; profiles with experience, education, projects, certifications and images;
connections; discovery with filters and explained matches; feed with posts, images, likes, comments, shares, hashtags,
mentions; one-to-one messaging with live updates and read status; notifications and preferences; mentorship;
opportunities with review; communities with roles; events with RSVP; saved items; privacy, security and theme settings;
admin dashboard; installable PWA with offline page and update prompt.

Choices made where the brief was open: minimum age 18; "Following" means your connections; only connections can message
each other; member-submitted opportunities wait for a moderator.

## 2. Database tables (38)
User, Session, Account, Verification, RateLimit, Profile, Experience, Education, Project, Certification, Skill, UserSkill, Connection, Post, PostImage, Comment, Like, Conversation, ConversationParticipant, Message, Notification, NotificationPreference, Announcement, MentorshipProfile, MentorshipRequest, MentorshipRelationship, Opportunity, OpportunityBookmark, Community, CommunityMember, CommunityPost, Event, EventRSVP, Bookmark, Report, Block, Upload, AuditLog

Verification is the brief's VerificationToken.

## 3. API
62 endpoints in [API.md](API.md), plus the authentication endpoints under /api/auth.

## 4. Security
See [SECURITY.md](SECURITY.md).

## 5. Tests run
- Unit and integration (Vitest, against the running production build and PostgreSQL 16): 35 passed.
- End to end (Playwright, Chromium, phone-sized screen): 4 passed, covering the 15 listed journeys, protected pages,
  an invalid login, horizontal overflow on main sections, service worker caching and the offline page.
- TypeScript check and production build: passed. npm audit: 0 vulnerabilities.
- By hand: sign-in is refused with "too many requests" after 5 attempts in a minute.

Also checked: the deploy build script, sign-up mail over SMTP to a local test server, owner admin, and database image storage.

**Not tested:** delivery through Gmail or Resend, Cloudinary, GitHub/Google sign-in, Vercel deployment, installing on a physical
phone, iOS or Safari, Lighthouse scores, screen readers, load.

## 6. Services you need to configure
Vercel (hosting), Neon PostgreSQL, and an email sender (Gmail app password, or Resend with a domain). Cloudinary and GitHub/Google sign-in are optional. See [LAUNCH.md](../LAUNCH.md).

## 7. Known issues and limits
- iOS launch screens cover common portrait iPhone sizes and one iPad size; not tried on a device.
- Events and opportunities can be deleted but not edited. Group discussions have no replies.
- Admin lists show the latest 50 to 100 entries; a chat shows the latest 200 messages.
- Live chat checks the database every 2 seconds per open chat; move to a realtime service if usage grows.
- See the gaps in SECURITY.md.

- No in-app loading screen or skeletons between pages: with Next.js 15.5 they stopped about a third of button actions
  from updating the screen. The installed app still shows the logo splash on launch.

## 8 to 10. Start, migrate, deploy
Exact commands are in [README.md](../README.md). Local: npm install, npm run db:migrate, npm run dev. Online: LAUNCH.md.
One command runs both frontend and backend.
