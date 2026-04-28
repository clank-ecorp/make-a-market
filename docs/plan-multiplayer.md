# Plan: 2-Human Multiplayer

Plan for adding head-to-head multiplayer (two humans, remote) to Make a Market.

The current app is single-player vs. CPU and runs entirely client-side. Multiplayer requires server-authoritative state (so the answer can stay hidden from clients until reveal) and a real-time channel between the two players.

---

## 1. Goals & non-goals

### In scope (v1)

- Two humans play a head-to-head match over the internet.
- Host creates a room → gets a shareable URL or 6-char code.
- Guest joins via URL/code. No accounts, no signup.
- Server-authoritative game state: clients never see the answer until reveal, and all moves are validated server-side.
- Multi-round sessions: score persists across rounds within a room.
- CPU mode is preserved as a separate "play vs CPU" entry point.

### Out of scope (defer to v2+)

- Spectators, more than 2 players, tournaments, chat, custom question packs, persistent user profiles, leaderboards, mobile push notifications, AI opponents in multiplayer rooms.

---

## 2. Architecture

### Decision: Vercel API Routes + Upstash Redis + Pusher Channels

| Concern        | Choice                              | Why                                                                                         |
| -------------- | ----------------------------------- | ------------------------------------------------------------------------------------------- |
| Compute        | Next.js API routes on Vercel        | Already deployed there. No new platform.                                                    |
| State store    | **Upstash Redis** (REST API)        | Works from serverless functions. Free tier (10k cmds/day) covers many games. TTL per room.  |
| Realtime push  | **Pusher Channels**                 | Vercel-friendly, simple SDK, 200k msgs/day free. Stateless from our side.                   |
| Auth/identity  | Anonymous client ID in `localStorage` + signed room cookie | No accounts. Cookie binds player → seat in room. |

### Alternatives considered

- **Polling-only** (no Pusher): simplest, but ~1.5s lag per move feels sluggish for a game where each turn is a deliberate action. Keep in back pocket as a fallback if Pusher signup is friction.
- **Liveblocks / Partykit**: nice DX but heavyweight for a turn-based game. Their model fits collab cursors better than authoritative game state.
- **Supabase Realtime**: gives us DB + realtime + auth in one. Overkill — we don't need a relational DB for ephemeral game rooms, and Supabase free tier projects pause after 1 week of inactivity.
- **Long-running WebSocket server (Fly/Railway)**: cleanest model but adds a second platform to manage and pay for. Skip unless Pusher's pub-sub model proves limiting.

### High-level flow

```
Host browser ──POST /api/rooms─▶ Vercel API ──set room state─▶ Upstash Redis
                                       │
                                       └──pusher.trigger(room, "joined")─▶ Pusher
                                                                              │
Guest browser ◀──subscribes to channel `room-{id}`──────────────────────────┘
              ◀──move events arrive in real time──────────────────────────┘
```

Each move:
1. Client `POST /api/rooms/{id}/move` with action payload.
2. Server reads room from Redis, validates (turn, tighten constraints, etc.), writes back, broadcasts a `state` event via Pusher.
3. Both clients re-render from the broadcast payload (which omits the answer until phase=`revealed`).

---

## 3. Server state model

```ts
// stored in Redis under key `room:{id}`, TTL 2h sliding
type Room = {
  id: string;                       // 6-char base32, host-friendly
  createdAt: number;
  hostId: string;                   // anonymous client id
  guestId: string | null;
  seats: { host: Seat; guest: Seat | null };
  game: ServerGame;
  version: number;                  // monotonic, used for optimistic concurrency
};

type Seat = {
  clientId: string;
  displayName: string;              // "Player 1" until they pick one
  cookieToken: string;              // hashed, set as HttpOnly cookie on join
  connected: boolean;               // updated via Pusher presence events
};

type ServerGame = {
  phase: "lobby" | "opening" | "live" | "revealed";
  questionId: string | null;        // never expose .answer until phase = "revealed"
  market: { bid: number; ask: number } | null;
  currentSeat: "host" | "guest";
  openingSeat: "host" | "guest";
  history: GameAction[];
  trade: Trade | null;
  score: { host: number; guest: number };
  rounds: number;
};
```

### Wire shape (sent to clients)

A `RoomView` is a Room with the answer redacted and the receiving player's perspective normalized to `you` / `them`. The server picks which fields to include based on phase.

---

## 4. API surface

| Method | Path                          | Purpose                                                            |
| ------ | ----------------------------- | ------------------------------------------------------------------ |
| POST   | `/api/rooms`                  | Create a room. Returns `{ id, hostToken }`. Sets cookie.           |
| POST   | `/api/rooms/{id}/join`        | Guest joins. Sets cookie. Triggers `joined` event.                 |
| GET    | `/api/rooms/{id}`             | Fetch initial `RoomView` (used on first load + reconnect).         |
| POST   | `/api/rooms/{id}/start-round` | Either seat may start a new round. Server picks question.          |
| POST   | `/api/rooms/{id}/move`        | `{ kind: "open" \| "tighten" \| "trade", ... }` — validated server-side. |
| POST   | `/api/rooms/{id}/leave`       | Mark seat as left; if both gone, GC.                               |
| POST   | `/api/pusher/auth`            | Pusher private channel auth endpoint.                              |

### Pusher events on `private-room-{id}`

- `state` — full `RoomView` after every state change. (Simpler than diffs; payloads are <2KB.)
- `presence-changed` — seat connect/disconnect.

---

## 5. Frontend changes

### New screens

1. **Home / mode select** — "Play vs CPU" | "Play with a friend".
2. **Lobby (host)** — show shareable URL + 6-char code. Status: "Waiting for opponent…" Once guest joins, "Start round" button.
3. **Lobby (guest)** — name input, "Join". On success, drops into room.
4. **In-room** — same play UI as today, but with two named players, a connection indicator (green dot / "reconnecting"), and a "Leave room" button.

### State refactor

- Move types in `src/lib/game.ts` are reusable but the local-only `GameState` becomes `LocalCpuState`. Multiplayer uses `RoomView` straight from the server.
- Unify action-dispatch through a small store (`useGameSession`) with two transports: `local` (CPU mode, today's logic) and `remote` (Pusher + API routes). The UI components stay the same.

### Routing

- `/` — mode select
- `/cpu` — single-player (today's experience)
- `/r/{id}` — room (host or guest)

---

## 6. Server-authoritative move validation

The server is the only place that knows the answer and is the source of truth for legal moves. Client UI does optimistic disabling, but the server re-validates:

- `open`: only allowed if `phase=opening` and seat = `currentSeat`. Requires `ask > bid`.
- `tighten`: only allowed if `phase=live` and seat = `currentSeat`. Requires `newBid > bid`, `newAsk < ask`, `newAsk > newBid`.
- `trade`: only allowed if `phase=live` and seat = `currentSeat`. Price must equal current `bid` (sell) or `ask` (buy).

On invalid move: server returns 422 with reason; no state change.

### Concurrency

Each room has a `version` counter. Move requests carry the version they expect; server uses Redis `WATCH/MULTI/EXEC` (or Upstash's `Lua` script) to ensure atomic increment. If a stale move arrives, return 409 and the client refetches.

### Anti-cheat

- Question bank stays server-side only (`src/server/questions.ts`); client only ever receives `{ id, prompt, unit, format }` plus `{ answer }` when phase becomes `revealed`.
- Move the `QUESTIONS` constant out of the client bundle (it's currently importable client-side). The CPU flow keeps a client copy or fetches via `/api/cpu/round`.

---

## 7. Reconnect & failure modes

| Scenario                            | Behavior                                                                                  |
| ----------------------------------- | ----------------------------------------------------------------------------------------- |
| Player refreshes mid-game           | Cookie identifies them → `GET /api/rooms/{id}` returns current `RoomView` → they're back. |
| Player disconnects (Pusher offline) | Other player sees "Opponent reconnecting…" badge. Game pauses; no auto-forfeit in v1.     |
| Both leave / browser closed         | Room TTL (2h sliding) garbage-collects.                                                   |
| Pusher outage                       | Fall back to polling `GET /api/rooms/{id}` every 2s.                                      |
| Stale move (version mismatch)       | 409 → client refetches and re-prompts.                                                    |

---

## 8. Implementation milestones (suggested PR-per-step)

Roughly in order; each PR should be reviewable on its own.

1. **Server scaffolding** — add Upstash Redis client, Pusher SDK, env-var plumbing, `/api/health`. Move questions to `src/server/`. *No user-facing change.*
2. **Room CRUD** — `POST /api/rooms`, `POST /join`, `GET /{id}`, room cookie, lobby UI. Two browsers can join the same room and see each other's names. No game yet.
3. **Server-authoritative game loop** — port `game.ts` validation to the server. `start-round`, `move` endpoints. Pusher `state` broadcasts. UI re-renders from `RoomView`. CPU mode untouched.
4. **Polish** — reconnect, presence indicators, "leave room", error toasts, copy-link button, mobile layout pass.
5. **Hardening** — rate limiting (1 move/sec/seat), input size limits, simple structured logging, dev-only `?debug=1` query that surfaces version + last event.

---

## 9. Testing strategy

- **Unit**: validation functions (already tested implicitly via TypeScript; add Vitest cases for `validateOpen`, `validateTighten`, `settle`, server move handler).
- **Integration**: spin up Next.js test server with a mock Redis/Pusher; drive a room through a full round.
- **Manual**: two browser windows on `localhost`, then two devices via `vercel preview` URL.

---

## 10. Deployment & env vars

New env vars (set in Vercel project settings, mirrored in `.env.local`):

```
UPSTASH_REDIS_REST_URL=
UPSTASH_REDIS_REST_TOKEN=
PUSHER_APP_ID=
PUSHER_KEY=                 # public, exposed via NEXT_PUBLIC_PUSHER_KEY
PUSHER_SECRET=
PUSHER_CLUSTER=             # public, exposed via NEXT_PUBLIC_PUSHER_CLUSTER
ROOM_COOKIE_SECRET=         # for signing room cookies
```

Action items on Eric's side: create free Upstash + Pusher accounts and drop creds into Vercel's project env. (Estimated 5 min total, no credit card on either.)

---

## 11. Open questions

1. **Auto-resolve on disconnect?** v1 plan pauses indefinitely. If a player rage-quits the other can't claim the win without a forfeit timer. Add a 60s "reconnect window" then auto-forfeit?
2. **Shareable URL form** — `/r/abc123` works, but should the URL itself be the only join mechanism, or also support a code-entry box on the home page?
3. **Custom names** — name field on join, or keep "Player 1 / Player 2" for v1?
4. **Match length** — keep open-ended like CPU mode, or add "best of N" with an end-of-match summary?
5. **Pusher vs polling** — comfortable signing up for Pusher? If not, ship polling-only and revisit.
6. **Should CPU mode become a single-player room?** Cleaner architecture (one game loop), but adds latency and server cost to CPU mode. v1 plan keeps them separate.

---

## 12. Rough effort estimate

- Milestone 1 (scaffolding): ~2 hrs
- Milestone 2 (room CRUD + lobby): ~3 hrs
- Milestone 3 (game loop + realtime): ~4 hrs
- Milestone 4 (polish): ~2 hrs
- Milestone 5 (hardening): ~1 hr

Total: **~12 hours** of focused work, parallelizable across PRs after milestone 1 is in.
