import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import {
  STAKE,
  cpuOpenMarket,
  cpuRespond,
  newCpuOpinion,
  otherPlayer,
  settle,
  validateOpen,
  validateTighten,
} from "./game";
import type { Question } from "./questions";

const POPULATION_QUESTION: Question = {
  id: "test-pop",
  prompt: "What is the population of Tanzania?",
  answer: 67_000_000,
  unit: "people",
  format: "compact",
};

const YEAR_QUESTION: Question = {
  id: "test-year",
  prompt: "When did the Wright brothers fly?",
  answer: 1903,
  format: "year",
};

describe("validateOpen", () => {
  it("accepts a strictly increasing market", () => {
    expect(validateOpen(30, 100)).toBeNull();
  });

  it("rejects equal bid and ask", () => {
    expect(validateOpen(50, 50)).toBe("bid-ge-ask");
  });

  it("rejects bid > ask", () => {
    expect(validateOpen(80, 50)).toBe("bid-ge-ask");
  });

  it("rejects NaN inputs", () => {
    expect(validateOpen(NaN, 50)).toBe("non-finite");
    expect(validateOpen(50, NaN)).toBe("non-finite");
  });
});

describe("validateTighten — canonical 'Trade or Tighten' rules", () => {
  const market = { bid: 50, ask: 100 };

  it("accepts a strictly tighter market on both sides", () => {
    expect(validateTighten(market, 60, 90)).toBeNull();
  });

  it("accepts improving only the bid (ask unchanged)", () => {
    expect(validateTighten(market, 60, 100)).toBeNull();
  });

  it("accepts improving only the ask (bid unchanged)", () => {
    expect(validateTighten(market, 50, 90)).toBeNull();
  });

  it("rejects a market identical to the previous one", () => {
    expect(validateTighten(market, 50, 100)).toBe("no-improvement");
  });

  it("rejects a worse bid (lower than current)", () => {
    expect(validateTighten(market, 40, 90)).toBe("bid-worse");
  });

  it("rejects a worse ask (higher than current)", () => {
    expect(validateTighten(market, 60, 110)).toBe("ask-worse");
  });

  it("rejects a crossed market", () => {
    expect(validateTighten(market, 95, 90)).toBe("bid-ge-ask");
  });

  it("rejects when there is no current market", () => {
    expect(validateTighten(null, 50, 60)).toBe("no-market");
  });

  it("rejects NaN inputs", () => {
    expect(validateTighten(market, NaN, 90)).toBe("non-finite");
    expect(validateTighten(market, 60, NaN)).toBe("non-finite");
  });
});

describe("settle", () => {
  it("buyer wins when actual is strictly above buy price", () => {
    const result = settle({ trader: "you", side: "buy", price: 65 }, 72);
    expect(result.traderWon).toBe(true);
    expect(result.payout.you).toBe(STAKE);
    expect(result.payout.cpu).toBe(-STAKE);
  });

  it("buyer loses when actual equals buy price", () => {
    const result = settle({ trader: "you", side: "buy", price: 72 }, 72);
    expect(result.traderWon).toBe(false);
    expect(result.payout.you).toBe(-STAKE);
  });

  it("buyer loses when actual is below buy price", () => {
    const result = settle({ trader: "cpu", side: "buy", price: 80 }, 72);
    expect(result.traderWon).toBe(false);
    expect(result.payout.cpu).toBe(-STAKE);
    expect(result.payout.you).toBe(STAKE);
  });

  it("seller wins when actual is strictly below sell price", () => {
    const result = settle({ trader: "you", side: "sell", price: 80 }, 72);
    expect(result.traderWon).toBe(true);
    expect(result.payout.you).toBe(STAKE);
  });

  it("seller loses when actual equals sell price", () => {
    const result = settle({ trader: "you", side: "sell", price: 72 }, 72);
    expect(result.traderWon).toBe(false);
  });

  it("seller loses when actual is above sell price", () => {
    const result = settle({ trader: "cpu", side: "sell", price: 60 }, 72);
    expect(result.traderWon).toBe(false);
    expect(result.payout.cpu).toBe(-STAKE);
    expect(result.payout.you).toBe(STAKE);
  });
});

describe("otherPlayer", () => {
  it("flips you/cpu", () => {
    expect(otherPlayer("you")).toBe("cpu");
    expect(otherPlayer("cpu")).toBe("you");
  });
});

describe("CPU opponent", () => {
  beforeEach(() => {
    vi.spyOn(Math, "random").mockReturnValue(0.5);
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("opens a market that is strictly valid (ask > bid)", () => {
    const opinion = newCpuOpinion(POPULATION_QUESTION);
    const move = cpuOpenMarket(opinion, POPULATION_QUESTION);
    expect(move.kind).toBe("open");
    if (move.kind === "open") {
      expect(move.ask).toBeGreaterThan(move.bid);
    }
  });

  it("opens a market on year questions with whole-year bid/ask", () => {
    const opinion = newCpuOpinion(YEAR_QUESTION);
    const move = cpuOpenMarket(opinion, YEAR_QUESTION);
    if (move.kind === "open") {
      expect(Number.isInteger(move.bid)).toBe(true);
      expect(Number.isInteger(move.ask)).toBe(true);
    }
  });

  it("when it tightens, the resulting market obeys canonical rules", () => {
    const opinion = newCpuOpinion(POPULATION_QUESTION);
    const market = { bid: 30_000_000, ask: 100_000_000 };
    // Run many seeds to flush out edge cases
    for (let seed = 0; seed < 50; seed++) {
      vi.spyOn(Math, "random").mockReturnValue(seed / 50);
      const move = cpuRespond(opinion, market, POPULATION_QUESTION);
      if (move.kind === "tighten") {
        const err = validateTighten(market, move.bid, move.ask);
        expect(err).toBeNull();
      } else if (move.kind === "trade") {
        if (move.side === "buy") {
          expect(move.price).toBe(market.ask);
        } else {
          expect(move.price).toBe(market.bid);
        }
      }
    }
  });

  it("sells when the bid is far above its fair value estimate", () => {
    const opinion = { estimate: 50, uncertainty: 10 };
    const market = { bid: 1000, ask: 2000 };
    const move = cpuRespond(opinion, market, POPULATION_QUESTION);
    expect(move.kind).toBe("trade");
    if (move.kind === "trade") {
      expect(move.side).toBe("sell");
      expect(move.price).toBe(1000);
    }
  });

  it("buys when the ask is far below its fair value estimate", () => {
    const opinion = { estimate: 1000, uncertainty: 50 };
    const market = { bid: 10, ask: 20 };
    const move = cpuRespond(opinion, market, POPULATION_QUESTION);
    expect(move.kind).toBe("trade");
    if (move.kind === "trade") {
      expect(move.side).toBe("buy");
      expect(move.price).toBe(20);
    }
  });
});
