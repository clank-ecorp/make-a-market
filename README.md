# Make a Market

A web-app implementation of the **Make a Market** game from quant trading floors, inspired by [@Amonahan's tweet](https://x.com/Amonahan/status/2048875226101141971) about the SIG trading-floor pastime.

Play against a CPU opponent. Each round, one of you opens a bid–ask market on a numeric trivia answer. Tighten the spread, hit the bid, lift the offer — try to come out ahead.

## How to play

1. A trivia question with a numeric answer is picked (e.g. *What is the population of Tanzania?*).
2. One player **makes a market** — quotes a bid (would buy at) and an ask (would sell at).
3. The other player can:
   - **Tighten** the market: raise the bid, lower the ask.
   - **Buy** at the ask — bet the actual answer is *higher* than the ask.
   - **Sell** at the bid — bet the actual answer is *lower* than the bid.
4. Players alternate. The round ends when someone trades.
5. The actual answer is revealed. Trader wins or loses $1,000.

## Running locally

```bash
npm install
npm run dev
```

Then open [http://localhost:3000](http://localhost:3000).

## Tech

- Next.js 16 (App Router) + TypeScript
- Tailwind CSS
- Client-side only — no server, no database
- CPU opponent uses a simple Bayesian-ish heuristic (noisy estimate + uncertainty interval) to decide whether to tighten or trade.

## Deploy

```bash
vercel
```
