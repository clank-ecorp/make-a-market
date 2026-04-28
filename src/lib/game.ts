import type { Question } from "./questions";

export type Player = "you" | "cpu";
export const STAKE = 1000;

export type Market = { bid: number; ask: number };

export type Phase = "idle" | "opening" | "live" | "revealed";

export type Trade = {
  trader: Player;
  side: "buy" | "sell";
  price: number;
};

export type GameState = {
  phase: Phase;
  question: Question | null;
  market: Market | null;
  currentPlayer: Player;
  openingPlayer: Player;
  history: GameAction[];
  trade: Trade | null;
  score: { you: number; cpu: number };
  rounds: number;
  seenQuestions: Set<string>;
};

export type GameAction =
  | { kind: "open"; player: Player; bid: number; ask: number }
  | { kind: "tighten"; player: Player; bid: number; ask: number }
  | { kind: "trade"; player: Player; side: "buy" | "sell"; price: number };

export function makeInitialState(): GameState {
  return {
    phase: "idle",
    question: null,
    market: null,
    currentPlayer: "you",
    openingPlayer: "you",
    history: [],
    trade: null,
    score: { you: 0, cpu: 0 },
    rounds: 0,
    seenQuestions: new Set(),
  };
}

export type TightenError =
  | "bid-worse"
  | "ask-worse"
  | "no-improvement"
  | "non-finite"
  | "bid-ge-ask"
  | "no-market";

// Canonical "Trade or Tighten" rule (Austin Zhang via Moontower):
//   - Neither bid nor ask may be less aggressive than the previous market
//     (i.e. newBid >= oldBid, newAsk <= oldAsk).
//   - At least one of bid/ask must be strictly more aggressive.
//   - The market must remain valid (newBid < newAsk).
export function validateTighten(
  current: Market | null,
  newBid: number,
  newAsk: number,
): TightenError | null {
  if (!current) return "no-market";
  if (!Number.isFinite(newBid) || !Number.isFinite(newAsk)) return "non-finite";
  if (newBid < current.bid) return "bid-worse";
  if (newAsk > current.ask) return "ask-worse";
  if (newBid === current.bid && newAsk === current.ask) return "no-improvement";
  if (!(newAsk > newBid)) return "bid-ge-ask";
  return null;
}

export function validateOpen(
  bid: number,
  ask: number,
): "bid-ge-ask" | "non-finite" | null {
  if (!Number.isFinite(bid) || !Number.isFinite(ask)) return "non-finite";
  if (!(ask > bid)) return "bid-ge-ask";
  return null;
}

export function settle(trade: Trade, actual: number): {
  traderWon: boolean;
  payout: { you: number; cpu: number };
} {
  let traderWon: boolean;
  if (trade.side === "buy") {
    traderWon = actual > trade.price;
  } else {
    traderWon = actual < trade.price;
  }
  const traderDelta = traderWon ? STAKE : -STAKE;
  const counterDelta = -traderDelta;
  const counter: Player = trade.trader === "you" ? "cpu" : "you";
  const payout = { you: 0, cpu: 0 };
  payout[trade.trader] = traderDelta;
  payout[counter] = counterDelta;
  return { traderWon, payout };
}

export function otherPlayer(p: Player): Player {
  return p === "you" ? "cpu" : "you";
}

export type CpuOpinion = {
  estimate: number;
  uncertainty: number;
};

export function newCpuOpinion(question: Question): CpuOpinion {
  const trueValue = question.answer;
  const uncertaintyPct = randBetween(0.18, 0.45);
  const biasPct = (Math.random() - 0.5) * uncertaintyPct * 2;
  const estimate = trueValue * (1 + biasPct);
  const uncertainty = Math.abs(trueValue * uncertaintyPct);
  return {
    estimate: Math.max(estimate, 0),
    uncertainty: Math.max(uncertainty, 1),
  };
}

export type CpuMove =
  | { kind: "open"; bid: number; ask: number }
  | { kind: "tighten"; bid: number; ask: number }
  | { kind: "trade"; side: "buy" | "sell"; price: number };

export function cpuOpenMarket(opinion: CpuOpinion, question: Question): CpuMove {
  const halfSpread = opinion.uncertainty * randBetween(1.0, 1.5);
  const bid = roundForFormat(opinion.estimate - halfSpread, question);
  const ask = roundForFormat(opinion.estimate + halfSpread, question);
  if (ask <= bid) {
    return {
      kind: "open",
      bid: Math.max(bid - 1, 0),
      ask: Math.max(ask + 1, bid + 1),
    };
  }
  return { kind: "open", bid, ask };
}

export function cpuRespond(
  opinion: CpuOpinion,
  market: Market,
  question: Question,
): CpuMove {
  const fair = opinion.estimate;
  const lo = fair - opinion.uncertainty * 0.6;
  const hi = fair + opinion.uncertainty * 0.6;

  if (market.bid >= hi) {
    return { kind: "trade", side: "sell", price: market.bid };
  }
  if (market.ask <= lo) {
    return { kind: "trade", side: "buy", price: market.ask };
  }

  const spread = market.ask - market.bid;
  const minMeaningful = Math.max(opinion.uncertainty * 0.15, fair * 0.01, 1);

  if (spread <= minMeaningful) {
    if (market.ask - fair < fair - market.bid) {
      return { kind: "trade", side: "buy", price: market.ask };
    }
    return { kind: "trade", side: "sell", price: market.bid };
  }

  const targetSpread = Math.max(spread * randBetween(0.4, 0.7), minMeaningful);
  const center = clamp(fair, market.bid + targetSpread / 2, market.ask - targetSpread / 2);
  let newBid = roundForFormat(center - targetSpread / 2, question);
  let newAsk = roundForFormat(center + targetSpread / 2, question);

  if (newBid <= market.bid) newBid = market.bid + smallStep(question, market);
  if (newAsk >= market.ask) newAsk = market.ask - smallStep(question, market);

  if (newAsk <= newBid) {
    if (market.ask - fair < fair - market.bid) {
      return { kind: "trade", side: "buy", price: market.ask };
    }
    return { kind: "trade", side: "sell", price: market.bid };
  }

  return { kind: "tighten", bid: newBid, ask: newAsk };
}

function smallStep(question: Question, market: Market): number {
  const span = market.ask - market.bid;
  if (question.format === "year") return 1;
  if (question.format === "integer") return Math.max(1, Math.round(span * 0.05));
  return Math.max(span * 0.05, 1);
}

function roundForFormat(value: number, question: Question): number {
  if (question.format === "year" || question.format === "integer") {
    return Math.max(0, Math.round(value));
  }
  if (question.format === "decimal") {
    return Math.max(0, Number(value.toFixed(3)));
  }
  return Math.max(0, Math.round(value));
}

function randBetween(a: number, b: number): number {
  return a + Math.random() * (b - a);
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}
