# PeerPrep

PeerPrep is a study partner matching platform. A student sets a subject, a date and a time window, sees everyone who is free for the same subject at an overlapping time, sends a connection request, and chats once the other person accepts.

**Live app:** https://peer-prep-five.vercel.app
**API:** https://peerprep-api-kpe9.onrender.com
**Repositories:** [Frontend](<frontend-repo-url>) · [Backend API](<backend-repo-url>)

> The API runs on a free Render instance that sleeps when idle. The first request after a quiet period can take 20-30 seconds while it wakes up.

---

## Table of contents

1. [Features](#features)
2. [Tech stack](#tech-stack)
3. [Architecture](#architecture)
4. [How it works](#how-it-works)
5. [Pages](#pages)
6. [API reference](#api-reference)
7. [Database schema](#database-schema)
8. [Security](#security)
9. [Design decisions](#design-decisions)
10. [Project structure](#project-structure)
11. [Running locally](#running-locally)
12. [Deployment](#deployment)
13. [Known limitations](#known-limitations)
14. [Roadmap](#roadmap)

---

## Features

- **Authentication:** email and password signup and login through Supabase Auth. Every API request carries a verified access token.
- **Study profile:** name, subject, a date, a time window and an Available or Busy status. A live preview shows how many people are free for the subject, date and time you have entered, before you save.
- **Partner discovery:** a list of every available student with the same subject and date and an overlapping time window.
- **Connection requests:** send a request, and the other person accepts or declines it from a Requests page. A match is only created after acceptance.
- **Chat:** a conversation sidebar with search, last-message previews and date dividers. Messages are stored in PostgreSQL and delivered by polling. Only the two people in a match can read or send messages in it.
- **Dashboard:** active matches, pending requests, your status and availability, study windows with each partner, and recent activity.
- **Responsive design:** every page works on phone widths, and the chat switches between list view and conversation view.

---

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | Next.js (App Router), React, TypeScript, CSS Modules, lucide-react |
| Backend | Node.js, Express.js, TypeScript |
| Database | PostgreSQL on Supabase |
| Authentication | Supabase Auth (JWT access tokens) |
| Hosting | Vercel (frontend), Render (API), Supabase (database and auth) |

---

## Architecture

PeerPrep has three parts. The browser app talks to Supabase directly for things Supabase already does well, and talks to a separate Express API for anything that needs to read other people's data. Every request to the API carries the user's access token, and the API verifies it before doing anything.

```mermaid
flowchart LR
    subgraph Browser["Browser: Next.js app on Vercel"]
        UI["Pages and components"]
    end

    subgraph Supabase["Supabase"]
        AUTH["Supabase Auth"]
        DB[("PostgreSQL")]
    end

    API["Express API on Render"]

    UI -->|"sign up, log in, session"| AUTH
    UI -->|"own profile read and write, protected by RLS"| DB
    UI -->|"REST over HTTPS with Bearer token"| API
    API -->|"verify access token"| AUTH
    API -->|"secret key, bypasses RLS"| DB
```

### Who does what

| Concern | Handled by | Why |
|---|---|---|
| Sign up, login, sessions | Browser to Supabase Auth | Password hashing and sessions are security-critical, so I did not write my own. |
| Saving and reading your own profile | Browser to Postgres | A single-row write by the row's owner. Row-Level Security restricts it to that user. |
| Finding partners, requests, matches | Express API | These read other people's profiles, which needs elevated access that must never live in the browser. |
| Chat messages | Express API | Keeps all message logic and access checks in one place, with a clear upgrade path to WebSockets. |
| Dashboard and conversation lists | Express API | One request returns everything a page needs, instead of several. |
| Knowing who is calling | Express middleware | The user id comes from the verified token, never from the request body or URL. |

### Request and chat flow

```mermaid
sequenceDiagram
    participant A as User A
    participant W as Next.js app
    participant API as Express API
    participant S as Supabase Auth
    participant DB as PostgreSQL
    participant B as User B

    A->>W: Open Partners page
    W->>API: GET /candidates (Bearer token)
    API->>S: Verify token, get user id
    API->>DB: Read profiles, matches, requests
    API-->>W: Compatible people
    A->>W: Send request
    W->>API: POST /requests { to_user }
    API->>DB: Insert request (pending)
    B->>W: Open Requests and tap Accept
    W->>API: PATCH /requests/:id { action: accept }
    API->>DB: Re-check compatibility, create match, update request
    API-->>W: Match created
    loop every 3 seconds
        W->>API: GET /messages/:matchId?since=timestamp
        API->>DB: Confirm user is in the match, read newer messages
        API-->>W: New messages only
    end
```

---

## How it works

### Authentication and authorization

These are two separate checks.

- **Authentication (who are you?):** the frontend reads the current session from Supabase and sends its access token in an `Authorization: Bearer` header. A middleware on the API asks Supabase to verify the token and attaches the user id to the request. Missing, invalid or expired tokens get a `401`. The id never comes from the URL or the request body, so a user cannot act as someone else.
- **Authorization (what may you do?):** knowing who someone is does not mean they may see everything. Reading or sending messages checks that the user is one of the two people in that match. Responding to a request checks that it was sent to them. A user who is not a member gets "Conversation not found" instead of a "forbidden" error, so the API does not reveal which conversations exist.

On the frontend, a small `apiFetch` helper attaches the token to every call and signs the user out if the API rejects it.

### Compatibility

Two students are compatible when all of these are true:

- Same subject. Subjects are compared through a normalized `subject_key` column, so `DSA`, `dsa` and ` DSA ` are the same subject.
- Same available date.
- Time windows overlap: each person's start is no later than the other's end.
- The person is marked Available (Busy people are hidden from new matches).

### Connection requests

A request has three states: `pending`, `accepted` and `declined`.

- **Send:** the server re-checks that both people are still compatible, so a stale list on screen cannot create a bad request. If the other person already sent you a request, sending one back counts as accepting it.
- **Accept or decline:** only the person who received the request can respond. On accept, the server checks compatibility again, creates the match and links it to the request.
- **No duplicates:** a unique constraint on the sender and receiver pair blocks repeat requests at the database level.

### Matches stay honest

A match is not trusted blindly. Every time matches are listed, they are checked against both people's current profiles. If someone changes their date or time and the schedules no longer overlap, the match drops out of the active list for both people. Chat history is kept.

### Chat

Messages are stored in PostgreSQL. The chat page loads the history once, then asks the API for messages newer than the last one it has (`?since=timestamp`) every 3 seconds. A sent message appears instantly (optimistic render), and is replaced by the saved copy when the server confirms it. If the send fails, the unsent bubble is removed and the text is returned to the input.

---

## Pages

| Route | Purpose |
|---|---|
| `/` | Redirects to `/login` |
| `/signup`, `/login` | Split-layout authentication pages |
| `/dashboard` | Stats, availability, active partners, study windows, recent activity |
| `/profile` | Edit subject, date, time window and status, with a live partner count |
| `/match` | Browse available partners and send requests |
| `/requests` | Accept or decline received requests, and track sent ones |
| `/chat` | Conversation list with search |
| `/chat/[matchId]` | An open conversation |

A shared `Navbar`, `Avatar` and `ChatView` component keep navigation, avatars and chat consistent across pages.

---

## API reference

Base URL: `https://peerprep-api-kpe9.onrender.com`

Every route except `/` and `/health` requires the header `Authorization: Bearer <access token>`. The user is identified from the token, so no route takes a user id.

| Method | Route | Description |
|---|---|---|
| GET | `/` | Friendly root message (public) |
| GET | `/health` | Health check (public) |
| GET | `/candidates` | Compatible available people, existing matches, your profile and the count of pending requests. Each person includes your request state with them. |
| POST | `/requests` | Send a request. Body: `{ to_user }` |
| GET | `/requests` | Incoming and outgoing requests with the other person's profile |
| PATCH | `/requests/:id` | Respond to a request. Body: `{ action }` where action is `accept` or `decline` |
| GET | `/dashboard` | Everything the dashboard needs in one response |
| GET | `/conversations` | Chat sidebar data: one conversation per partner with the last message |
| GET | `/availability-count` | Count of people free for a subject, date and time window. Query: `subject`, `date`, `from`, `to` |
| POST | `/messages` | Send a message. Body: `{ match_id, content }`. You must be in the match. |
| GET | `/messages/:matchId?since=` | Messages for a match, optionally only those after a timestamp. You must be in the match. |

### Status codes

| Code | Used for |
|---|---|
| 200 | Success. Also returned for an empty result, since "no one found" is a normal outcome. |
| 201 | A new request was created |
| 400 | Missing or invalid input |
| 401 | Missing, invalid or expired access token |
| 403 | Responding to a request that was not sent to you |
| 404 | Profile, request or conversation not found (also returned for a conversation you are not part of) |
| 409 | State changed underneath you, for example the other person is now busy or the schedules no longer overlap, or the request was already answered |
| 500 | Database error |

---

## Database schema

```mermaid
erDiagram
    AUTH_USERS ||--o| PROFILES : has
    AUTH_USERS ||--o{ CONNECTION_REQUESTS : "sends or receives"
    AUTH_USERS ||--o{ MATCHES : "takes part in"
    MATCHES ||--o{ MESSAGES : contains
    MATCHES ||--o{ CONNECTION_REQUESTS : "created from"
```

<details>
<summary>SQL for all tables</summary>

```sql
create table profiles (
  id uuid references auth.users primary key,
  display_name text not null,
  subject text not null,
  subject_key text generated always as (
    lower(regexp_replace(btrim(subject), '\s+', ' ', 'g'))
  ) stored,
  available_date date not null default current_date,
  available_from time not null,
  available_to time not null,
  status text not null default 'available'
    check (status in ('available', 'busy')),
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

create table connection_requests (
  id uuid default gen_random_uuid() primary key,
  from_user uuid references auth.users not null,
  to_user uuid references auth.users not null,
  status text not null default 'pending'
    check (status in ('pending', 'accepted', 'declined')),
  match_id uuid references matches,
  created_at timestamp default now(),
  responded_at timestamp,
  unique (from_user, to_user),
  check (from_user <> to_user)
);
```

</details>

**Why UUIDs:** Supabase uses UUIDs for user ids, so every foreign key has the same type, and the ids cannot be guessed in order.

**Why `matches` is its own table:** a match is a relationship between two users, not a property of one. A profile says who you are, a match says who you are paired with, and messages belong to a single match.

**Why `subject_key` is a generated column:** the database keeps one normalized copy of the subject for matching, while the text the user typed is preserved for display.

---

## Security

- **Verified identity on every API call.** The API verifies the Supabase access token (a signed JWT) on every route except `/` and `/health`, and takes the user id from it. Sender ids, request owners and profile ids are never read from the request body or the URL, so one user cannot impersonate another.
- **Authorization checks, not only authentication.** Messages and conversations check that the caller is one of the two people in the match. Responding to a request checks that it was sent to the caller. Non-members get a `404`, which does not reveal that a conversation exists.
- **Two keys, two roles.** The browser uses the Supabase publishable (anon) key, which is public by design and can only do what Row-Level Security allows. The Express API uses the secret key, which bypasses RLS, so it lives only in the server's environment variables and is never committed.
- **Row-Level Security is on for every table.** On `profiles`, a user can insert, update and view only their own row (`auth.uid() = id`). `matches`, `messages` and `connection_requests` have no public policies at all, so only the API can touch them. RLS was enabled after Supabase's security advisor flagged the tables as publicly accessible.
- **Restricted CORS.** Setting `ALLOWED_ORIGINS` limits which websites may call the API from a browser.
- **Secrets stay out of Git.** `.env` files are ignored. Production values are set in Vercel and Render. Variables prefixed with `NEXT_PUBLIC_` are bundled into the browser, so they never hold secrets.
- **Server-side re-validation.** The API re-checks availability and compatibility whenever it creates a request or a match, so a stale screen cannot produce an invalid state.

See [Known limitations](#known-limitations) for what is not covered yet.

---

## Design decisions

| Decision | Reason | Trade-off |
|---|---|---|
| Polling instead of WebSockets | Simplest to build and host. No persistent connections, reconnection logic or websocket hosting rules. | Up to a 3-second delay and repeated requests when nothing changed. Moving to Socket.io is a contained change, since the API already owns messaging. |
| Separate Express API instead of Next.js routes | Next.js routes are serverless, which suits CRUD but not long-lived connections. A normal server can host WebSockets later. | Two deployments, CORS configuration and more infrastructure. |
| Auth and profile writes go straight to Supabase | They need no custom logic, and RLS protects them. Routing them through the API would only add latency. | Two places talk to the database, so security rules must be right in both. |
| Verify tokens by asking Supabase (`auth.getUser`) | Always correct, also notices revoked sessions, and needs very little code. | One extra network call per API request. Verifying locally against Supabase's public keys would be faster at scale. |
| User id comes from the token, not the request | A client can never claim to be someone else. | Every endpoint and page had to change when this was added. |
| PostgreSQL over a document database | The data is relational (users, matches, messages, requests) and benefits from foreign keys and unique constraints. | Less flexible schema changes. |
| Request and accept before a match exists | A person should choose, and the other person should be able to say no. | One extra step before chatting, and no notifications yet. |
| Validate matches when reading them | Nothing needs to be kept in sync when someone edits their schedule. | A few extra queries per page load. |
| One endpoint per page (`/dashboard`, `/conversations`) | One request instead of several keeps pages fast. | Some duplicated query logic on the server. |

---

## Project structure

### Frontend

```
app/
  auth.module.css            shared by login and signup
  layout.tsx
  page.tsx                   redirects to /login
  login/page.tsx
  signup/page.tsx
  dashboard/                 page.tsx, dashboard.module.css
  profile/                   page.tsx, profile.module.css
  match/                     page.tsx, match.module.css
  requests/                  page.tsx, requests.module.css
  chat/
    page.tsx                 conversation list
    [matchId]/page.tsx       open conversation
components/
  Navbar.tsx, Navbar.module.css
  Avatar.tsx
  ChatView.tsx, ChatView.module.css
lib/
  supabase.ts                Supabase client (publishable key)
  api.ts                     fetch helper that attaches the access token
public/
  study-bg.jpg
```

### Backend

```
src/
  index.ts                   auth middleware, routes and matching logic
  supabase.ts                Supabase client (secret key)
package.json
tsconfig.json
```

---

## Running locally

You need Node.js 18 or newer and a free Supabase project.

### 1. Database

In the Supabase SQL editor, run the [schema above](#database-schema), then enable Row-Level Security:

```sql
alter table profiles enable row level security;
alter table matches enable row level security;
alter table messages enable row level security;
alter table connection_requests enable row level security;

create policy "Users can insert their own profile"
  on profiles for insert with check (auth.uid() = id);

create policy "Users can update their own profile"
  on profiles for update using (auth.uid() = id);

create policy "Users can view their own profile"
  on profiles for select using (auth.uid() = id);
```

### 2. Backend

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
ALLOWED_ORIGINS=http://localhost:3000
```

`ALLOWED_ORIGINS` is optional locally. If it is not set, every origin is allowed.

```bash
npm run dev
```

The API runs at `http://localhost:4000`.

### 3. Frontend

```bash
git clone <frontend-repo-url>
cd peerprep-web
npm install
```

Create `.env.local`:

```
NEXT_PUBLIC_SUPABASE_URL=your_supabase_project_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_publishable_key
NEXT_PUBLIC_API_URL=http://localhost:4000
```

```bash
npm run dev
```

The app runs at `http://localhost:3000`. Restart the dev server after changing any environment variable.

### Try it with test accounts

Create three accounts with the same subject, the same date and overlapping times. Account A should see B and C, send B a request, B accepts it, and the two can chat. Marking C as Busy should make C disappear from A's list.

To check authentication, call a protected route without a token:

```bash
curl http://localhost:4000/dashboard
# {"error":"Missing access token"}
```

---

## Deployment

| Service | Host | Settings |
|---|---|---|
| Frontend | Vercel | Auto-detected as Next.js. Set the three `NEXT_PUBLIC_` variables. |
| API | Render (web service) | Build: `npm install && npm run build`. Start: `npm start`. Set `SUPABASE_URL`, `SUPABASE_SECRET_KEY` and `ALLOWED_ORIGINS` (the Vercel URL, plus `http://localhost:3000` if needed). |
| Database and auth | Supabase | Managed. |

Both Vercel and Render are connected to their GitHub repositories, so every push to `main` redeploys automatically. Environment variables are not part of the repository, so they must be set in each host's dashboard. The frontend and the API must be deployed together when an API change affects how the frontend calls it.

---

## Known limitations

These are real gaps, listed with the fix I would apply.

| Limitation | Fix |
|---|---|
| Chat is polling, not real time. | Socket.io or Supabase Realtime. |
| Every API request makes an extra call to Supabase Auth to verify the token, and chat polls every 3 seconds. | Verify the JWT locally against Supabase's public keys. |
| No rate limiting. | Add rate limiting middleware. |
| `ALLOWED_ORIGINS` must be set in production. If it is unset, every origin is allowed. | Fail on startup, or default to the production domain. |
| Matching has no concurrency handling. Simultaneous requests could create duplicates. | A database transaction or a unique constraint on the pair. |
| Availability is a single date and one time window. There is no timezone handling and no recurring schedule. | Weekly availability slots stored with a timezone. |
| Subjects are free text. "Data Structures" and "DSA" are different subjects. | A fixed subject list or a dropdown. |
| No notifications. A request is only noticed when the person opens the app. | Realtime push or email. |
| No unread counts in chat. | A last-read timestamp per conversation. |
| Conversation and message lists are not paginated. | Load the latest N items and fetch older ones on demand. |
| The sidebar endpoint runs one query per conversation. | A single SQL query or view. |
| Any 401 response signs the user out, including a short Supabase outage. | Retry once before signing out. |
| Free-tier hosting: Render sleeps when idle. | A paid always-on instance, or a keep-alive ping. |

---

## Roadmap

1. Real-time chat with Socket.io, with unread counts.
2. Notifications for new requests and messages.
3. Local JWT verification and rate limiting for the API.
4. Multiple subjects per profile and recurring weekly availability with timezones.
5. Smarter matching, for example ranking by shared topics, using the Gemini API.
6. Group study sessions.
7. Forgot-password flow.