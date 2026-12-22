# RoboPulseBD — Deployment Guide

Stack: **Next.js 14 (App Router)** · **Tailwind CSS 3** · **Firebase 10** (Auth, Firestore, Storage) · hosted on **Vercel**.

---

## 1. Create the Firebase project

1. Go to [Firebase Console](https://console.firebase.google.com) and create a project.
2. **Build → Authentication → Sign-in method**: enable **Email/Password** and **Google**.
3. **Build → Firestore Database**: create a database (start in **production mode**).
4. **Build → Storage**: get started (production mode).
5. **Project settings → Your apps → Web (</>)**: register a web app and copy the config block.
6. *(Optional)* **Authentication → Templates**: customise the verification and password-reset emails.

---

## 2. Run locally

```bash
npm install
cp .env.local.example .env.local   # paste your six Firebase values
npm run dev                         # http://localhost:3000
```

---

## 3. Deploy security rules (required before first user)

Without these Firestore and Storage reject every request.

```bash
npm install -g firebase-tools
firebase login
firebase use --add                            # pick your project
firebase deploy --only firestore:rules,storage
```

You can also paste `firestore.rules` and `storage.rules` directly in the Firebase console.

---

## 4. Firestore indexes required

Several queries need composite indexes. Firebase will log a clickable link the first time each query runs. The following are needed at minimum:

| Collection | Fields indexed | Query order |
|---|---|---|
| `teams` | `memberIds` (array) + `updatedAt` desc | subscribeMyTeams |
| `tasks` | `assigneeUid` asc + `status` asc + `createdAt` desc | subscribeMyTasks |
| `tasks` | `createdBy` asc + `createdAt` desc | subscribePersonalTasks |
| `tasks` | `projectId` asc + `createdAt` asc | subscribeProjectTasks |
| `events` | `type` asc + `startAt` asc | subscribeUpcomingEvents |
| `events` | `startAt` asc (range) | subscribeEventsInRange |
| `conversations` | `participantIds` (array) + `lastMessageAt` desc | subscribeConversations |
| `channels` | `updatedAt` desc | subscribeChannels |
| `showcase` | `authorUid` asc + `createdAt` desc | subscribeMyShowcase |
| `competitions/*/entries` | `voteCount` desc + `createdAt` asc | subscribeEntries |
| `profiles` | `experience` asc + `createdAt` desc | members page filter |
| `profiles` | `privacy.profileVisibility` asc + `createdAt` desc | members page |

Paste the console error URLs or create them manually in **Firestore → Indexes → Composite**.

---

## 5. Set the first admin

The admin panel (`/admin`) requires `profile.role == "admin"`. Set this once manually:

1. Open **Firestore → profiles → {your-uid}**.
2. Add a field: `role` (string) = `"admin"`.
3. Reload the app — the Admin link appears in your sidebar.

Admins can then promote other members from the admin panel.

---

## 6. Push to GitHub

```bash
git init && git add . && git commit -m "RoboPulseBD complete"
git branch -M main
git remote add origin https://github.com/<you>/robopulsebd.git
git push -u origin main
```

---

## 7. Deploy on Vercel

1. Go to [vercel.com/new](https://vercel.com/new) and import the GitHub repo (Next.js is auto-detected).
2. Add the six **Environment Variables** under Project Settings:

| Variable | Where to find it |
|---|---|
| `NEXT_PUBLIC_FIREBASE_API_KEY` | Firebase project settings → Web app config |
| `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN` | same |
| `NEXT_PUBLIC_FIREBASE_PROJECT_ID` | same |
| `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET` | same |
| `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID` | same |
| `NEXT_PUBLIC_FIREBASE_APP_ID` | same |

3. Click **Deploy**.
4. In Firebase **Authentication → Settings → Authorized domains**, add your Vercel domain (`your-app.vercel.app`) and any custom domain. Google sign-in fails without this.

---

## 8. Full feature checklist

### Auth (Phase 1)
- [ ] Sign up with email — receive a verification email
- [ ] Log in, log out, reset password
- [ ] Google sign-in
- [ ] Edit profile: avatar, cover, bio, institution, interests, skills, socials
- [ ] Change username — old one is freed, duplicate names are rejected
- [ ] Set profile to "Only me" — confirm another account cannot open it
- [ ] Mobile layout: bottom bar and slide-out menu
- [ ] Dark / light theme toggle

### Teams (Phase 2)
- [ ] Create a team (private or public)
- [ ] Invite link — user opens link, joins immediately
- [ ] Request to join (private team) — owner sees pending request and approves / declines
- [ ] Approval notification delivered to requester
- [ ] Team settings: rename, change visibility, regenerate invite link, delete
- [ ] Member list with roles; owner can promote to admin or remove members
- [ ] Leave team (non-owner)

### Community & Messages (Phase 3)
- [ ] Create a channel
- [ ] Post messages; edit and delete own messages
- [ ] Reply in thread (slide-in panel); thread reply count updates
- [ ] Emoji reactions on posts
- [ ] Start a DM — search member by @username
- [ ] Send and receive DM messages; unread badge updates in real time
- [ ] Soft-delete a DM message

### Events & Notifications (Phase 4)
- [ ] Create a public event with start / end time and location
- [ ] Mini calendar — dots on days with events; click to filter
- [ ] RSVP going / maybe / can't go; counts update live
- [ ] Attendees list on event detail
- [ ] Edit and delete own event; upload cover image
- [ ] Join-request approved/rejected notification
- [ ] DM notification
- [ ] RSVP notification to organiser
- [ ] Mark all notifications as read

### Tasks & Projects (Phase 5)
- [ ] Create a task (assigned to self by default)
- [ ] List view grouped by status
- [ ] Kanban board — drag a card between columns to move status
- [ ] Task detail: change status, edit, delete
- [ ] Add comments on a task
- [ ] Create a project and assign tasks to it
- [ ] Task-assigned notification to assignee
- [ ] Task-comment notification to creator

### Showcase / Learn / Competitions (Phase 6)
- [ ] Share a project post with tags
- [ ] Upload photos to a showcase post
- [ ] Like a post; comment on a post
- [ ] Submit a learning resource (URL + type + tags)
- [ ] Upvote a resource; edit and delete own resource
- [ ] Create a competition with start/end dates, rules, prizes
- [ ] Upload competition cover
- [ ] Submit an entry with project URL
- [ ] Vote on entries; leaderboard updates in real time
- [ ] Organiser can change competition status (upcoming → open → judging → closed)
- [ ] Withdraw own entry

### Search, Members, Profiles, Admin (Phase 7)
- [ ] Global search bar in sidebar — searches members, channels, projects, resources, events, competitions simultaneously
- [ ] Member directory — filter by experience level and skill
- [ ] Public profile page `/profile/[username]` — shows bio, tags, socials, projects
- [ ] "Message" button on profile page opens a DM
- [ ] Admin panel visible only to admins — shows platform stats
- [ ] Admin can ban / unban users
- [ ] Admin can promote / demote to admin role
- [ ] Admin can delete any showcase post or channel
- [ ] Banned user sees suspension screen and cannot access the platform

---

## Known limits and production notes

| Topic | Note |
|---|---|
| Full-text search | Uses Firestore prefix range queries. For production, replace `lib/search.js` with Algolia or Typesense. |
| Presence | Best-effort. Closing a tab abruptly can leave a user "online" until the next heartbeat. |
| Notification fan-out | Done client-side. For high traffic, move `addNotification` calls to Cloud Functions (Blaze plan). |
| Sub-collection deletion | Deleting a team or competition document does not cascade-delete sub-collections. Add a Cloud Functions `onDelete` trigger for production cleanup. |
| Firestore indexes | Missing indexes cause query errors. Watch the browser console on first run and click the auto-generated index creation links. |
| Rate limits | Firebase Spark plan allows 50k reads and 20k writes per day. The Blaze plan is pay-as-you-go and needed for Cloud Functions. |
