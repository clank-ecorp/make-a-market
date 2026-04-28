"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  GameAction,
  GameState,
  Market,
  STAKE,
  cpuOpenMarket,
  cpuRespond,
  makeInitialState,
  newCpuOpinion,
  otherPlayer,
  settle,
  validateOpen,
  validateTighten,
} from "@/lib/game";
import { Question, formatAnswer, pickRandomQuestion } from "@/lib/questions";

type CpuOpinion = ReturnType<typeof newCpuOpinion>;

export default function Page() {
  const [state, setState] = useState<GameState>(makeInitialState);
  const [bidInput, setBidInput] = useState("");
  const [askInput, setAskInput] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [cpuThinking, setCpuThinking] = useState(false);
  const cpuOpinionRef = useRef<CpuOpinion | null>(null);
  const prefilledForMarketRef = useRef<Market | null>(null);

  const startRound = useCallback(() => {
    const question = pickRandomQuestion(state.seenQuestions);
    cpuOpinionRef.current = newCpuOpinion(question);
    const opener: "you" | "cpu" =
      state.rounds === 0
        ? Math.random() < 0.5
          ? "you"
          : "cpu"
        : otherPlayer(state.openingPlayer);
    setState((s) => ({
      ...s,
      phase: "opening",
      question,
      market: null,
      currentPlayer: opener,
      openingPlayer: opener,
      history: [],
      trade: null,
      seenQuestions: new Set([...s.seenQuestions, question.id]),
    }));
    setBidInput("");
    setAskInput("");
    setErrorMsg(null);
    prefilledForMarketRef.current = null;
  }, [state.openingPlayer, state.rounds, state.seenQuestions]);

  const applyAction = useCallback((action: GameAction) => {
    setState((s) => {
      if (!s.question) return s;
      const next: GameState = {
        ...s,
        history: [...s.history, action],
      };
      if (action.kind === "open" || action.kind === "tighten") {
        next.market = { bid: action.bid, ask: action.ask };
        next.phase = "live";
        next.currentPlayer = otherPlayer(action.player);
      } else {
        const trade = {
          trader: action.player,
          side: action.side,
          price: action.price,
        };
        next.trade = trade;
        next.phase = "revealed";
        const { payout } = settle(trade, s.question.answer);
        next.score = {
          you: s.score.you + payout.you,
          cpu: s.score.cpu + payout.cpu,
        };
        next.rounds = s.rounds + 1;
      }
      return next;
    });
  }, []);

  useEffect(() => {
    if (state.currentPlayer !== "cpu") return;
    if (state.phase !== "opening" && state.phase !== "live") return;
    if (!state.question) return;
    const opinion = cpuOpinionRef.current;
    if (!opinion) return;

    setCpuThinking(true);
    const delay = 700 + Math.random() * 900;
    const timer = setTimeout(() => {
      if (state.phase === "opening" && !state.market) {
        const move = cpuOpenMarket(opinion, state.question!);
        if (move.kind === "open") {
          applyAction({
            kind: "open",
            player: "cpu",
            bid: move.bid,
            ask: move.ask,
          });
        }
      } else if (state.phase === "live" && state.market) {
        const move = cpuRespond(opinion, state.market, state.question!);
        if (move.kind === "trade") {
          applyAction({
            kind: "trade",
            player: "cpu",
            side: move.side,
            price: move.price,
          });
        } else if (move.kind === "tighten") {
          applyAction({
            kind: "tighten",
            player: "cpu",
            bid: move.bid,
            ask: move.ask,
          });
        }
      }
      setCpuThinking(false);
    }, delay);

    return () => {
      clearTimeout(timer);
      setCpuThinking(false);
    };
  }, [state.currentPlayer, state.phase, state.market, state.question, applyAction]);

  // Prefill the bid/ask inputs with the current market when it becomes the
  // user's turn to tighten — under canonical rules they only need to improve
  // one side, so editing one field of a prefilled pair is the natural flow.
  useEffect(() => {
    if (
      state.phase === "live" &&
      state.currentPlayer === "you" &&
      state.market &&
      state.question &&
      state.market !== prefilledForMarketRef.current
    ) {
      prefilledForMarketRef.current = state.market;
      setBidInput(toInputValue(state.market.bid, state.question));
      setAskInput(toInputValue(state.market.ask, state.question));
    }
  }, [state.currentPlayer, state.phase, state.market, state.question]);

  const submitOpen = () => {
    setErrorMsg(null);
    const bid = parseNumeric(bidInput);
    const ask = parseNumeric(askInput);
    const err = validateOpen(bid, ask);
    if (err) {
      setErrorMsg(
        err === "bid-ge-ask"
          ? "Your ask must be higher than your bid."
          : "Enter valid numeric bid and ask values.",
      );
      return;
    }
    applyAction({ kind: "open", player: "you", bid, ask });
    setBidInput("");
    setAskInput("");
  };

  const submitTighten = () => {
    setErrorMsg(null);
    if (!state.market || !state.question) return;
    const bid = parseNumeric(bidInput);
    const ask = parseNumeric(askInput);
    const err = validateTighten(state.market, bid, ask);
    if (err) {
      setErrorMsg(tightenErrorMessage(err, state.market, state.question));
      return;
    }
    applyAction({ kind: "tighten", player: "you", bid, ask });
    setBidInput("");
    setAskInput("");
  };

  const submitBuy = () => {
    if (!state.market) return;
    applyAction({
      kind: "trade",
      player: "you",
      side: "buy",
      price: state.market.ask,
    });
  };
  const submitSell = () => {
    if (!state.market) return;
    applyAction({
      kind: "trade",
      player: "you",
      side: "sell",
      price: state.market.bid,
    });
  };

  const yourTurn =
    state.currentPlayer === "you" &&
    (state.phase === "opening" || state.phase === "live");

  return (
    <main className="mx-auto max-w-3xl px-4 py-10 flex flex-col gap-8 text-zinc-100">
      <Header score={state.score} rounds={state.rounds} />

      {state.rounds > 0 && (
        <div className="flex justify-end -mt-4">
          <button
            type="button"
            onClick={() => setState(makeInitialState())}
            className="text-xs text-zinc-500 hover:text-zinc-200 underline-offset-2 hover:underline"
          >
            Reset match
          </button>
        </div>
      )}

      {state.phase === "idle" && <IdleCard onStart={startRound} />}

      {state.phase !== "idle" && state.question && (
        <RoundCard
          state={state}
          yourTurn={yourTurn}
          cpuThinking={cpuThinking}
          bidInput={bidInput}
          askInput={askInput}
          setBidInput={setBidInput}
          setAskInput={setAskInput}
          errorMsg={errorMsg}
          onSubmitOpen={submitOpen}
          onSubmitTighten={submitTighten}
          onBuy={submitBuy}
          onSell={submitSell}
          onNextRound={startRound}
        />
      )}

      <RulesCard />
    </main>
  );
}

function Header({
  score,
  rounds,
}: {
  score: { you: number; cpu: number };
  rounds: number;
}) {
  return (
    <header className="flex items-end justify-between gap-4 border-b border-zinc-800 pb-6">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight">Make a Market</h1>
        <p className="text-sm text-zinc-400 mt-1">
          A pricing game from quant trading floors. Stakes: $
          {STAKE.toLocaleString()} per round.
        </p>
      </div>
      <div className="text-right text-sm">
        <div className="text-zinc-400">Rounds: {rounds}</div>
        <div className="mt-1 flex gap-4">
          <ScoreBadge label="You" value={score.you} />
          <ScoreBadge label="CPU" value={score.cpu} />
        </div>
      </div>
    </header>
  );
}

function ScoreBadge({ label, value }: { label: string; value: number }) {
  const positive = value >= 0;
  return (
    <div className="flex flex-col items-end">
      <span className="text-xs uppercase tracking-wider text-zinc-500">
        {label}
      </span>
      <span
        className={
          "text-lg font-mono " +
          (value === 0
            ? "text-zinc-300"
            : positive
              ? "text-emerald-400"
              : "text-rose-400")
        }
      >
        {value >= 0 ? "+" : "−"}${Math.abs(value).toLocaleString()}
      </span>
    </div>
  );
}

function IdleCard({ onStart }: { onStart: () => void }) {
  return (
    <section className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-8 flex flex-col items-center text-center gap-4">
      <h2 className="text-xl font-semibold">Ready to trade?</h2>
      <p className="text-sm text-zinc-400 max-w-md">
        You&apos;ll trade against a CPU opponent. Each round, one of you opens a
        market on a numeric trivia answer. Tighten the spread, or take the
        other side if you think the market is wrong.
      </p>
      <button
        type="button"
        onClick={onStart}
        className="mt-2 rounded-lg bg-emerald-500 px-5 py-2.5 font-semibold text-zinc-950 hover:bg-emerald-400 transition"
      >
        Start round
      </button>
    </section>
  );
}

type RoundCardProps = {
  state: GameState;
  yourTurn: boolean;
  cpuThinking: boolean;
  bidInput: string;
  askInput: string;
  setBidInput: (v: string) => void;
  setAskInput: (v: string) => void;
  errorMsg: string | null;
  onSubmitOpen: () => void;
  onSubmitTighten: () => void;
  onBuy: () => void;
  onSell: () => void;
  onNextRound: () => void;
};

function RoundCard(props: RoundCardProps) {
  const { state } = props;
  if (!state.question) return null;
  return (
    <section className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-6 flex flex-col gap-6">
      <QuestionPanel question={state.question} />

      {state.market && (
        <MarketPanel market={state.market} question={state.question} />
      )}

      {state.phase === "opening" && !state.market && (
        <OpeningPanel
          opener={state.openingPlayer}
          {...props}
        />
      )}

      {state.phase === "live" && state.market && <LivePanel {...props} />}

      {state.phase === "revealed" && state.trade && (
        <RevealPanel
          trade={state.trade}
          question={state.question}
          onNextRound={props.onNextRound}
        />
      )}

      <HistoryPanel history={state.history} question={state.question} />
    </section>
  );
}

function QuestionPanel({ question }: { question: Question }) {
  return (
    <div>
      <div className="text-xs uppercase tracking-wider text-zinc-500">
        Question
      </div>
      <p className="text-lg sm:text-xl text-zinc-100 mt-1">{question.prompt}</p>
      {question.unit && (
        <p className="text-xs text-zinc-500 mt-1">Answer in {question.unit}</p>
      )}
    </div>
  );
}

function MarketPanel({
  market,
  question,
}: {
  market: Market;
  question: Question;
}) {
  return (
    <div className="grid grid-cols-2 gap-3">
      <div className="rounded-lg border border-rose-900/40 bg-rose-950/30 p-4">
        <div className="text-xs uppercase tracking-wider text-rose-300">
          Bid
        </div>
        <div className="font-mono text-2xl mt-1">
          {formatAnswer(question, market.bid)}
        </div>
      </div>
      <div className="rounded-lg border border-emerald-900/40 bg-emerald-950/30 p-4 text-right">
        <div className="text-xs uppercase tracking-wider text-emerald-300">
          Ask
        </div>
        <div className="font-mono text-2xl mt-1">
          {formatAnswer(question, market.ask)}
        </div>
      </div>
    </div>
  );
}

function OpeningPanel(
  props: RoundCardProps & { opener: "you" | "cpu" },
) {
  const {
    opener,
    bidInput,
    askInput,
    setBidInput,
    setAskInput,
    errorMsg,
    onSubmitOpen,
    cpuThinking,
  } = props;
  if (opener === "cpu") {
    return (
      <Banner>
        {cpuThinking ? "CPU is making a market…" : "CPU is up first."}
      </Banner>
    );
  }
  return (
    <div className="flex flex-col gap-3">
      <Banner>
        You&apos;re up. Quote a market: a bid (you&apos;d buy at) and an ask
        (you&apos;d sell at).
      </Banner>
      <div className="grid grid-cols-2 gap-3">
        <NumericInput label="Your bid" value={bidInput} onChange={setBidInput} />
        <NumericInput label="Your ask" value={askInput} onChange={setAskInput} />
      </div>
      {errorMsg && <p className="text-sm text-rose-400">{errorMsg}</p>}
      <button
        type="button"
        onClick={onSubmitOpen}
        className="self-start rounded-lg bg-emerald-500 px-4 py-2 font-semibold text-zinc-950 hover:bg-emerald-400 transition"
      >
        Make market
      </button>
    </div>
  );
}

function LivePanel(props: RoundCardProps) {
  const {
    state,
    yourTurn,
    cpuThinking,
    bidInput,
    askInput,
    setBidInput,
    setAskInput,
    errorMsg,
    onSubmitTighten,
    onBuy,
    onSell,
  } = props;
  if (!yourTurn) {
    return (
      <Banner>
        {cpuThinking ? "CPU is deciding…" : "CPU is on the clock."}
      </Banner>
    );
  }
  if (!state.market || !state.question) return null;
  const lastCpuAction = [...state.history]
    .reverse()
    .find((a) => a.player === "cpu");
  return (
    <div className="flex flex-col gap-4">
      {lastCpuAction && (
        <div className="rounded-md border border-amber-700/40 bg-amber-950/30 px-4 py-2 text-sm text-amber-200">
          {describeCpuAction(lastCpuAction, state.question)}
        </div>
      )}
      <Banner>
        Your move. Tighten the market (improve at least one side, neither side
        worse), hit the bid (sell), or lift the offer (buy).
      </Banner>
      <div className="grid grid-cols-2 gap-3">
        <NumericInput
          label="Your bid (≥ current)"
          value={bidInput}
          onChange={setBidInput}
        />
        <NumericInput
          label="Your ask (≤ current)"
          value={askInput}
          onChange={setAskInput}
        />
      </div>
      {errorMsg && <p className="text-sm text-rose-400">{errorMsg}</p>}
      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          onClick={onSubmitTighten}
          className="rounded-lg bg-zinc-200 px-4 py-2 font-semibold text-zinc-950 hover:bg-white transition"
        >
          Tighten
        </button>
        <button
          type="button"
          onClick={onSell}
          className="rounded-lg bg-rose-500 px-4 py-2 font-semibold text-zinc-950 hover:bg-rose-400 transition"
        >
          Sell @ {formatAnswer(state.question, state.market.bid)}
        </button>
        <button
          type="button"
          onClick={onBuy}
          className="rounded-lg bg-emerald-500 px-4 py-2 font-semibold text-zinc-950 hover:bg-emerald-400 transition"
        >
          Buy @ {formatAnswer(state.question, state.market.ask)}
        </button>
      </div>
      <p className="text-xs text-zinc-500">
        Buy if you think the answer is &gt; the ask. Sell if you think it&apos;s
        &lt; the bid.
      </p>
    </div>
  );
}

function RevealPanel({
  trade,
  question,
  onNextRound,
}: {
  trade: { trader: "you" | "cpu"; side: "buy" | "sell"; price: number };
  question: Question;
  onNextRound: () => void;
}) {
  const actual = question.answer;
  const traderWon =
    trade.side === "buy" ? actual > trade.price : actual < trade.price;
  const youWon = trade.trader === "you" ? traderWon : !traderWon;
  return (
    <div
      className={
        "rounded-lg border p-5 flex flex-col gap-3 " +
        (youWon
          ? "border-emerald-700/50 bg-emerald-950/30"
          : "border-rose-700/50 bg-rose-950/30")
      }
    >
      <div className="flex items-baseline justify-between gap-3 flex-wrap">
        <div className="text-lg font-semibold">
          {youWon ? "You won!" : "You lost."}{" "}
          <span className="text-zinc-400 font-normal">
            {trade.trader === "you"
              ? `You ${trade.side === "buy" ? "bought" : "sold"} @ ${formatAnswer(
                  question,
                  trade.price,
                )}`
              : `CPU ${trade.side === "buy" ? "bought" : "sold"} @ ${formatAnswer(
                  question,
                  trade.price,
                )}`}
          </span>
        </div>
        <div className="font-mono text-xl">
          {youWon ? "+" : "−"}${STAKE.toLocaleString()}
        </div>
      </div>
      <div className="text-sm text-zinc-300">
        Actual answer:{" "}
        <span className="font-mono text-zinc-100">
          {formatAnswer(question, actual)}
          {question.unit ? ` ${question.unit}` : ""}
        </span>
        {question.source && (
          <span className="text-zinc-500"> · {question.source}</span>
        )}
      </div>
      <button
        type="button"
        onClick={onNextRound}
        className="self-start rounded-lg bg-zinc-100 px-4 py-2 font-semibold text-zinc-950 hover:bg-white transition"
      >
        Next round →
      </button>
    </div>
  );
}

function HistoryPanel({
  history,
  question,
}: {
  history: GameAction[];
  question: Question;
}) {
  if (history.length === 0) return null;
  return (
    <div className="border-t border-zinc-800 pt-4">
      <div className="text-xs uppercase tracking-wider text-zinc-500 mb-2">
        Move log
      </div>
      <ol className="text-sm text-zinc-300 flex flex-col gap-1 font-mono">
        {history.map((a, i) => (
          <li key={i} className="flex gap-2">
            <span className="text-zinc-500 w-6">{i + 1}.</span>
            <span className="w-12 text-zinc-400">
              {a.player === "you" ? "You" : "CPU"}
            </span>
            <span>{describeAction(a, question)}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

function describeAction(a: GameAction, q: Question): string {
  if (a.kind === "open") {
    return `opened ${formatAnswer(q, a.bid)} — ${formatAnswer(q, a.ask)}`;
  }
  if (a.kind === "tighten") {
    return `tightened to ${formatAnswer(q, a.bid)} — ${formatAnswer(q, a.ask)}`;
  }
  return `${a.side === "buy" ? "bought" : "sold"} @ ${formatAnswer(q, a.price)}`;
}

function describeCpuAction(a: GameAction, q: Question): string {
  if (a.kind === "open") {
    return `CPU opened ${formatAnswer(q, a.bid)} — ${formatAnswer(q, a.ask)}.`;
  }
  if (a.kind === "tighten") {
    return `CPU tightened to ${formatAnswer(q, a.bid)} — ${formatAnswer(q, a.ask)}.`;
  }
  return `CPU ${a.side === "buy" ? "bought" : "sold"} @ ${formatAnswer(q, a.price)}.`;
}

function NumericInput({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-xs uppercase tracking-wider text-zinc-500">
        {label}
      </span>
      <input
        type="text"
        inputMode="decimal"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="rounded-md border border-zinc-700 bg-zinc-950 px-3 py-2 font-mono text-zinc-100 focus:border-emerald-500 focus:outline-none"
        placeholder="e.g. 50000000 or 50M"
      />
    </label>
  );
}

function Banner({ children }: { children: React.ReactNode }) {
  return (
    <div className="rounded-md border border-zinc-700 bg-zinc-900 px-4 py-2 text-sm text-zinc-200">
      {children}
    </div>
  );
}

function RulesCard() {
  return (
    <details className="rounded-xl border border-zinc-800 bg-zinc-900/40 px-5 py-4 text-sm text-zinc-300">
      <summary className="cursor-pointer font-semibold text-zinc-100">
        How to play
      </summary>
      <ol className="list-decimal pl-5 mt-3 flex flex-col gap-2">
        <li>An unbiased question is picked with a numeric answer.</li>
        <li>
          One player <strong>makes a market</strong>: a bid (would buy at) and
          an ask (would sell at).
        </li>
        <li>
          The other player can <strong>tighten</strong> the market (neither
          side may move against the previous quote, and at least one side must
          strictly improve), <strong>buy</strong> at the ask, or{" "}
          <strong>sell</strong> at the bid.
        </li>
        <li>Players alternate. The round ends when someone trades.</li>
        <li>
          The answer is revealed. <strong>Buyer wins</strong> if actual is
          higher than buy price. <strong>Seller wins</strong> if actual is lower
          than sell price. Otherwise the trader loses.
        </li>
        <li>
          Stake: ${STAKE.toLocaleString()} per round, paid by the loser to the
          winner.
        </li>
      </ol>
      <p className="mt-3 text-xs text-zinc-500">
        Inspired by{" "}
        <a
          href="https://x.com/Amonahan/status/2048875226101141971"
          target="_blank"
          rel="noopener noreferrer"
          className="underline"
        >
          @Amonahan&apos;s tweet
        </a>{" "}
        about the SIG trading-floor game.
      </p>
    </details>
  );
}

export function parseNumeric(input: string): number {
  if (!input) return NaN;
  const cleaned = input.replace(/[, _$%]/g, "").trim().toLowerCase();
  const match = cleaned.match(/^(-?\d*\.?\d+)\s*([kmbt]?)$/);
  if (!match) return Number(cleaned);
  const base = Number(match[1]);
  const suffix = match[2];
  const mult: Record<string, number> = { k: 1e3, m: 1e6, b: 1e9, t: 1e12 };
  return suffix ? base * mult[suffix] : base;
}

function toInputValue(value: number, q: Question): string {
  if (q.format === "year" || q.format === "integer") {
    return String(Math.round(value));
  }
  if (q.format === "decimal") {
    return Number(value.toFixed(3)).toString();
  }
  if (q.format === "compact") {
    if (Math.abs(value) >= 1e12) return `${(value / 1e12).toFixed(2)}T`;
    if (Math.abs(value) >= 1e9) return `${(value / 1e9).toFixed(2)}B`;
    if (Math.abs(value) >= 1e6) return `${(value / 1e6).toFixed(2)}M`;
    if (Math.abs(value) >= 1e3) return `${(value / 1e3).toFixed(2)}K`;
    return String(Math.round(value));
  }
  return String(Math.round(value));
}

function tightenErrorMessage(
  err: ReturnType<typeof validateTighten>,
  market: Market,
  question: Question,
): string {
  if (err === "no-market") return "There is no market to tighten yet.";
  if (err === "non-finite") return "Enter valid numeric bid and ask values.";
  if (err === "bid-ge-ask") return "Your ask must be higher than your bid.";
  if (err === "bid-worse") {
    return `Your bid can't be below the current bid (${formatAnswer(
      question,
      market.bid,
    )}).`;
  }
  if (err === "ask-worse") {
    return `Your ask can't be above the current ask (${formatAnswer(
      question,
      market.ask,
    )}).`;
  }
  if (err === "no-improvement") {
    return "You must improve at least one side of the market — or trade.";
  }
  return "Invalid market.";
}
