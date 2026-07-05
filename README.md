# PeerPrep

PeerPrep is a study partner matching platform. Students sign up, list the subject they're studying and their available time slot, and get matched with another student studying the same subject at an overlapping time. Once matched, they can chat in real time to coordinate and study together.

Built as a live, deployed personal portfolio project.

**Live app:** https://peer-prep-five.vercel.app
**Backend API:** https://peerprep-api-kpe9.onrender.com

---

## What It Does

1. **Sign up / log in** — email/password auth
2. **Create a profile** — subject you're studying + your available time window
3. **Get matched** — the system finds another user studying the same subject with an overlapping time slot
4. **Chat** — matched users get a private text chat to coordinate study sessions

---

## Architecture

```
┌─────────────────┐         ┌──────────────────────┐         ┌──────────────────┐
│   Next.js        │  REST   │  Express + Node.js    │  SQL    │   PostgreSQL      │
│   (Frontend)     │ ──────> │  (Backend API)        │ ──────> │   (Supabase)      │
│                  │         │                        │         │                   │
│  - Auth pages    │         │  - GET  /match/:id     │         │  - profiles       │
│  - Profile form  │         │  - POST /messages      │         │  - matches        │
│  - Match view    │         │  - GET  /messages/:id  │         │  - messages       │
│  - Chat UI       │         │                        │         │                   │
│                  │         │                        │         │                   │
│  Deployed on     │         │  Deployed on           │         │  Hosted on        │
│  Vercel          │         │  Render                │         │  Supabase         │
└─────────────────┘         └──────────────────────┘         └──────────────────┘
```

**Auth** is handled directly between the Next.js frontend and Supabase Auth (no need to route it through the Express server). **Profile writes** also go straight from Next.js to Supabase. **Matching and chat logic** live on the Express server, since that's the part of the stack meant to demonstrate a real Node.js/Express backend separate from the frontend.

---

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | Next.js, TypeScript, React |
| Backend | Node.js, Express.js |
| Database | PostgreSQL (via Supabase) |
| Auth | Supabase Auth |
| Hosting — Frontend | Vercel |
| Hosting — Backend | Render |
| Hosting — Database | Supabase |

---

## A Note on Real-Time Chat

Chat messages update via **polling**, not WebSockets/Socket.io. The frontend calls `GET /messages/:matchId?since=<timestamp>` every 3-4 seconds and renders any new messages. This was a deliberate choice for v1: it delivers a near-real-time experience for users while avoiding the added complexity of managing persistent connections, reconnection logic, and websocket-specific hosting configuration — all of which carry real risk on a tight build timeline. Messages persist in Postgres, so chat history survives refreshes and reconnects cleanly.

Upgrading to Socket.io later is a contained change — the Express server already owns the matching and messaging logic, so it's a matter of replacing the polling `fetch` calls with socket listeners on the frontend and adding `io.on('connection')` handlers on the same backend. No architectural rework needed.

---

## Database Schema

```sql
create table profiles (
  id uuid references auth.users primary key,
  display_name text not null,
  subject text not null,
  available_from time not null,
  available_to time not null,
  created_at timestamp default now()
);

create table matches (
  id uuid default gen_random_uuid() primary key,
  user_a uuid references auth.users not null,
  user_b uuid references auth.users not null,
  subject text not null,
  created_at timestamp default now()
);

create table messages (
  id uuid default gen_random_uuid() primary key,
  match_id uuid references matches not null,
  sender_id uuid references auth.users not null,
  content text not null,
  created_at timestamp default now()
);
```

---

## API Endpoints (Express backend)

| Method | Route | Description |
|---|---|---|
| GET | `/health` | Health check |
| GET | `/match/:userId` | Finds or returns an existing match for a user based on subject + overlapping time slot |
| POST | `/messages` | Sends a message — body: `{ match_id, sender_id, content }` |
| GET | `/messages/:matchId?since=<timestamp>` | Returns messages for a match, optionally filtered to those after a given timestamp |

---

## Running Locally

### Frontend
```bash
git clone <frontend-repo-url>
cd peerprep-web
npm install
```

Create `.env.local`:
```
NEXT_PUBLIC_SUPABASE_URL=your_supabase_project_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
NEXT_PUBLIC_API_URL=http://localhost:4000
```

```bash
npm run dev
```

### Backend
```bash
git clone <backend-repo-url>
cd peerprep-api
npm install
```

Create `.env`:
```
PORT=4000
SUPABASE_URL=your_supabase_project_url
SUPABASE_SECRET_KEY=your_supabase_secret_key
```

```bash
npm run dev
```

### Database
Run the schema above in the Supabase SQL Editor for your project.

---

## What's Built (v1)

- Email/password authentication
- Profile creation (subject + availability)
- Subject and time-based matching (rule-based, no ML)
- Persistent 1:1 text chat via polling
- Fully deployed: Vercel (frontend), Render (backend), Supabase (database)

## What's Explicitly Not in v1

These were deliberately scoped out to ship a working, honest v1 within a tight timeline. All are planned for future versions:

- **Real-time chat via WebSockets/Socket.io** — currently polling-based (see note above)
- **Smart/AI-assisted matching** — planned integration with the Gemini API to go beyond simple rule-based matching (e.g. factoring in study goals, past session feedback, or learning style)
- **Group study sessions** — currently 1:1 only
- **Video/audio calling** — currently text chat only
- **Progress check-ins** — periodic prompts for matched pairs to log study progress
- **Notifications** — email/push alerts for new matches or messages
- **Richer profiles** — profile pictures, multiple subjects per user, bio/preferences

---

## Future Roadmap

1. Migrate chat from polling to Socket.io for true real-time delivery
2. Add Gemini API-powered matching to improve match quality beyond simple rule-based overlap
3. Support multiple subjects and richer availability (recurring weekly slots, not just one daily window)
4. Add group study rooms for 3+ person sessions
5. Add progress check-ins so matched pairs can track study consistency together
6. Add notifications (in-app and/or email) for new matches and unread messages