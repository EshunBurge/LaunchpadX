# API

All responses are JSON: `{ "data": ... }` on success, `{ "error": "message" }` on failure.
Writes need an `Origin` header matching APP_URL and are limited to 120 a minute per member.
Access: public; session (signed in); member (finished onboarding); or a minimum staff role.

| Method | Path | Access | What it does |
|---|---|---|---|
| GET | `/api/v1/health` | public | Liveness and database check |
| PATCH | `/api/v1/me/profile` | session | Update profile, privacy and onboarding progress |
| POST | `/api/v1/me/age` | session | Confirm age and terms (accounts created with OAuth) |
| POST | `/api/v1/me/sections/:type` | session | Add experience, education, project or certification |
| DELETE | `/api/v1/me/sections/:type/:id` | session | Remove one of your profile entries |
| POST | `/api/v1/uploads` | session | Upload an image (multipart field "file") |
| POST | `/api/v1/me/photo` | session | Set your profile or cover image |
| GET | `/api/v1/files/:name` | session | Read a locally stored image |
| GET | `/api/v1/members` | member | Search members (q, skill, title, industry, stage, location, interest, goal, page) |
| GET | `/api/v1/members/:username` | member | Read a profile, limited by its privacy settings |
| GET | `/api/v1/connections` | member | Your connections and requests |
| POST | `/api/v1/connections` | member | Send a connection request |
| POST | `/api/v1/connections/:id/respond` | member | Accept or decline a request |
| DELETE | `/api/v1/connections/:id` | member | Cancel a request or remove a connection |
| POST | `/api/v1/blocks` | member | Block a member |
| DELETE | `/api/v1/blocks/:userId` | member | Unblock a member |
| POST | `/api/v1/reports` | member | Report a member or content |
| GET | `/api/v1/posts` | member | Read the feed (tab, tag, page) |
| POST | `/api/v1/posts` | member | Create or share a post |
| PATCH | `/api/v1/posts/:id` | member | Edit your post |
| DELETE | `/api/v1/posts/:id` | member | Delete your post (moderators: any) |
| PUT | `/api/v1/posts/:id/like` | member | Like |
| DELETE | `/api/v1/posts/:id/like` | member | Unlike |
| POST | `/api/v1/posts/:id/comments` | member | Comment |
| PATCH | `/api/v1/comments/:id` | member | Edit your comment |
| DELETE | `/api/v1/comments/:id` | member | Delete a comment |
| GET | `/api/v1/conversations` | member | Your conversations (q) |
| POST | `/api/v1/conversations` | member | Open a conversation with a connection |
| GET | `/api/v1/conversations/:id/messages` | member | Message history; marks it read |
| POST | `/api/v1/conversations/:id/messages` | member | Send a message |
| GET | `/api/v1/conversations/:id/stream` | member | Live updates (text/event-stream) |
| GET | `/api/v1/notifications` | member | Your notifications |
| POST | `/api/v1/notifications/read-all` | member | Mark all as read |
| POST | `/api/v1/notifications/:id/read` | member | Mark one as read |
| DELETE | `/api/v1/notifications/:id` | member | Delete a notification |
| PUT | `/api/v1/notification-preferences` | member | Save notification preferences |
| PUT | `/api/v1/mentorship/profile` | member | Choose to mentor or find a mentor |
| POST | `/api/v1/mentorship/requests` | member | Ask someone to mentor you |
| POST | `/api/v1/mentorship/requests/:id/respond` | member | Accept or decline |
| DELETE | `/api/v1/mentorship/relationships/:id` | member | End a mentorship |
| POST | `/api/v1/opportunities` | member | Submit an opportunity (members wait for review) |
| DELETE | `/api/v1/opportunities/:id` | member | Delete your opportunity |
| PUT | `/api/v1/opportunities/:id/bookmark` | member | Save an opportunity |
| DELETE | `/api/v1/opportunities/:id/bookmark` | member | Unsave |
| PUT | `/api/v1/bookmarks/:kind/:id` | member | Save a post, profile or event |
| DELETE | `/api/v1/bookmarks/:kind/:id` | member | Remove a saved item |
| PUT | `/api/v1/communities/:id/membership` | member | Join a group |
| DELETE | `/api/v1/communities/:id/membership` | member | Leave a group |
| PATCH | `/api/v1/communities/:id/members/:userId` | member | Change or remove a group member (owners, moderators) |
| POST | `/api/v1/communities/:id/posts` | member | Start a discussion |
| DELETE | `/api/v1/community-posts/:id` | member | Remove a discussion |
| POST | `/api/v1/events` | member | Create an event |
| DELETE | `/api/v1/events/:id` | member | Cancel your event |
| PUT | `/api/v1/events/:id/rsvp` | member | RSVP |
| DELETE | `/api/v1/events/:id/rsvp` | member | Cancel RSVP |
| POST | `/api/v1/admin/users/:id/suspension` | ADMIN | Suspend or restore an account |
| PUT | `/api/v1/admin/users/:id/role` | SUPERADMIN | Change a role |
| POST | `/api/v1/admin/reports/:id` | MODERATOR | Dismiss a report or remove the content |
| POST | `/api/v1/admin/opportunities/:id` | MODERATOR | Approve or remove an opportunity |
| POST | `/api/v1/admin/announcements` | ADMIN | Send a platform announcement |
| POST | `/api/v1/admin/communities` | ADMIN | Create a group (you become owner) |
| DELETE | `/api/v1/admin/communities/:id` | ADMIN | Delete a group |

Authentication lives under `/api/auth/*` (Better Auth): sign-up/email, sign-in/email, sign-out, verify-email,
request-password-reset, reset-password, change-email, change-password, delete-user, list-sessions,
revoke-session, revoke-other-sessions.
