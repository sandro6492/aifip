# AIFIP — Virtual Coin Gaming Platform

A full-stack gaming platform with nine provably fair games, a real coin economy backed by
PostgreSQL, live Socket.io updates, and an admin panel.

Every number the site shows — balances, leaderboards, the online counter, the win feed —
comes from real database rows. There is **no bot padding and no synthetic filler**: on a fresh
install the leaderboards are genuinely empty, and they stay that way until real players bet.

---

## Coin economy

| Direction | Rate | Method |
| --- | --- | --- |
| **Deposit** | $1 → **1,000 coins** | Crypto (BTC, ETH, USDT, USDC, LTC, SOL) or card |
| **Withdraw** | **1,000 coins** → $1 | Paid out in crypto |

- Deposits create a `DepositRequest`. Coins are credited **only** after an admin confirms the
  payment in the admin panel — an unverified claim can never mint coins.
- Withdrawals debit the coins immediately (so they cannot be wagered while pending) and an admin
  releases the crypto. Rejecting a request refunds the coins in full.
- The rate is set by the `COINS_PER_USD` environment variable (default `1000`).

### Configuring your crypto addresses

Sign in as an admin and go to **`/admin/settings`**. Paste your receiving address for each asset
and save. Assets left blank are automatically disabled on the deposit page, and users see a clear
message instead of a broken flow. Addresses are stored in the `Setting` table
(`deposit_address_BTC`, `deposit_address_ETH`, …).

---

## Tech stack

- **Next.js 15** (App Router) + **TypeScript**
- **Tailwind CSS 4** + **Framer Motion**
- **Prisma 7** + **PostgreSQL** (driver-adapter / engine-free setup)
- **NextAuth** — real accounts, bcrypt password hashes, email verification & password reset
- **Socket.io** — live balances, win feed, chat, online counter, Crash rounds
- **Zustand** (client state) + **React Query** (server state)
- **Recharts** (admin charts), **canvas-confetti** (win celebrations)

---

## Getting started

### 1. Requirements

- Node.js 20+
- A PostgreSQL 14–16 database

### 2. Environment

```bash
cp .env.example .env
```

```env
DATABASE_URL="postgresql://user:password@localhost:5432/aifip?schema=public"
NEXTAUTH_URL="http://localhost:3000"
NEXTAUTH_SECRET="generate with: openssl rand -base64 32"
COINS_PER_USD="1000"

# Optional — overrides the seeded admin account
ADMIN_EMAIL="admin@aifip.local"
ADMIN_PASSWORD="Admin1234"
```

### 3. Install, migrate, seed

```bash
npm install
npm run db:setup   # creates the database if it does not exist
npm run db:push    # applies the Prisma schema
npm run db:seed    # games, cases, items, achievements, missions + one admin account
```

The seed creates **catalogue data only**. It never creates fake users, bets, or leaderboard
entries.

Default admin: `admin@aifip.local` / `Admin1234` — change this immediately in production.

### 4. Run

```bash
npm run dev     # http://localhost:3000
npm run build && npm start   # production
```

The app runs behind a **custom server** (`server.ts`) so Next.js and Socket.io share one process.
Use `npm start`, not `next start`.

---

## Games

All nine games compute their outcome **server-side**. The client only submits bet parameters,
which are validated with Zod before anything touches the ledger.

| Game | Notes |
| --- | --- |
| Coin Flip | Single roll, 3D flip animation |
| Cases | Weighted drop tables, item rarities, CS-style spinning reel |
| Towers | 8 floors, three difficulties, layout fixed at round start |
| Mines | 1–24 mines on a 5×5 grid, cash out any time |
| Crash | One shared, server-authoritative round for all players |
| Wheel | Weighted multiplier segments up to 50× |
| Dice | Roll over/under with a live win-chance preview |
| Slots | 5 reels × 3 rows, 9 paylines, scatter bonus round |
| Blackjack | 6-deck shoe, split (up to 4 hands), double, insurance, dealer stands on 17 |

### Provably fair

Every bet is derived from a seed triple:

```
result = HMAC_SHA256(serverSeed, `${clientSeed}:${nonce}:${cursor}`)
```

- The **server seed hash** is published before you play (the commitment).
- The **client seed** is yours and can be changed at any time.
- The **nonce** increments atomically per bet, so results cannot be replayed.
- Rotating your seed pair at `/fairness` **reveals the old server seed**, letting you recompute
  every past bet. `/api/fairness/verify` returns the full triple for any settled bet.

Multi-step games (Mines, Towers, Blackjack) generate the entire mine field / tower / shoe at round
start and persist it, so the outcome is fixed before the player makes a single move.

---

## Project structure

```
prisma/
  schema.prisma          # User, CoinBalance, Transaction, Bet, Case, Item, PromoCode, …
  seed.ts                # catalogue data only — no fake players
scripts/
  db-push.mjs            # schema push via the WASM schema engine + pg adapter
  setup-db.mjs           # creates the database if missing
  patch-pg-adapter.mjs   # postinstall fix, see "Environment notes"
server.ts                # Next.js + Socket.io custom server
src/
  app/
    api/                 # all REST endpoints (auth, games, wallet, admin, social)
    games/               # nine game pages
    dashboard/           # profile, history, inventory, missions, achievements, friends, settings
    wallet/              # balance, deposit, withdraw
    admin/               # users, withdrawals, games, promos, settings, audit log
    fairness/            # seed rotation + bet verification
  components/
    ui/                  # Button, Card, Input, Badge, Modal, CountUp, particles
    layout/              # navbar, footer, chat widget
    home/                # hero, stats, live feed, daily rewards, features, FAQ
    games/               # GameShell, BetControls, FairnessPanel
  lib/
    prisma.ts            # singleton client with the pg driver adapter
    coins.ts             # atomic ledger — every mutation writes a Transaction
    provably-fair.ts     # seed generation, HMAC float stream, shuffle, crash point
    games/engines.ts     # pure game logic
    games/service.ts     # shared bet lifecycle (place → settle → XP → broadcast)
    games/crash-engine.ts# shared round loop
    rate-limit.ts        # sliding-window limiter
    validation.ts        # Zod schemas for every endpoint
```

---

## Security

- **Input validation** — every route parses its body through a Zod schema.
- **Rate limiting** — per-user and per-IP sliding windows on auth, bets, claims and chat.
- **SQL injection** — all queries go through Prisma's parameterised query builder.
- **XSS** — user content (chat, usernames) is rendered as React text nodes, never `dangerouslySetInnerHTML`.
- **CSRF** — NextAuth's built-in token protects auth routes; all mutations are `POST`/`PATCH` with
  same-origin cookies.
- **No client trust** — outcomes, multipliers and payouts are computed and stored server-side.
  A tampered request can only produce a validation error.
- **Overdraft protection** — debits use a conditional `UPDATE … WHERE coins >= amount`, so
  concurrent bets can never drive a balance negative.
- **Passwords** — bcrypt with a cost factor of 12.
- **Admin actions** — role-checked server-side on every request and written to an audit log.

---

## Environment notes

This project uses Prisma 7's **driver-adapter (engine-free)** setup, so it needs no native Prisma
engine binary. Two consequences worth knowing:

1. `npm run db:push` uses `scripts/db-push.mjs` (the WASM schema engine) instead of
   `prisma db push`. The result is identical.
2. `scripts/patch-pg-adapter.mjs` runs on `postinstall`. It adds a mapping for PostgreSQL's
   internal `"char"` type (oid 18) that `@prisma/adapter-pg` is missing; without it, schema pushes
   fail while introspecting `pg_catalog`.

Email delivery is not wired to a provider. Verification and password-reset tokens are persisted and
the link is logged to the server console (and returned in the API response in development). Plug a
real transport into `sendMail` in `src/lib/mail.ts` for production.

---

## Responsible play

Coins are the platform currency and are purchasable and withdrawable at the published rate.
Users must be 18 or older. Play responsibly.
