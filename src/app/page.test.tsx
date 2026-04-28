import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

// Pin the question picker to a single known question (Tanzania, ~67M) and
// pin CPU's opinion to a fixed (estimate, uncertainty) so deterministic tests
// can predict CPU behavior.
vi.mock("@/lib/questions", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/lib/questions")>();
  const tanzania = original.QUESTIONS.find((q) => q.id === "tanzania-pop")!;
  return {
    ...original,
    pickRandomQuestion: vi.fn(() => tanzania),
  };
});

vi.mock("@/lib/game", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/lib/game")>();
  return {
    ...original,
    newCpuOpinion: vi.fn(() => ({
      estimate: 67_000_000,
      uncertainty: 20_000_000,
    })),
  };
});

import Page from "./page";

function mockMathRandom(value: number) {
  vi.spyOn(Math, "random").mockReturnValue(value);
}

describe("Page — Make a Market UI", () => {
  beforeEach(() => {
    // 0.1 < 0.5 → opener will be "you" on round 0; also keeps CPU heuristic
    // randoms low/deterministic.
    mockMathRandom(0.1);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("renders the idle screen with a Start round button", () => {
    render(<Page />);
    expect(
      screen.getByRole("heading", { name: /make a market/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /start round/i }),
    ).toBeInTheDocument();
  });

  it("starts a round and shows opening inputs when the human opens", async () => {
    const user = userEvent.setup();

    render(<Page />);
    await user.click(screen.getByRole("button", { name: /start round/i }));

    expect(screen.getByText(/population of tanzania/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/your bid/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/your ask/i)).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /make market/i }),
    ).toBeInTheDocument();
  });

  it("accepts an opening market and shows the resulting bid/ask in the market panel", async () => {
    const user = userEvent.setup();

    render(<Page />);
    await user.click(screen.getByRole("button", { name: /start round/i }));

    await user.type(screen.getByLabelText(/your bid/i), "30M");
    await user.type(screen.getByLabelText(/your ask/i), "100M");
    await user.click(screen.getByRole("button", { name: /make market/i }));

    expect(screen.getByText("30M")).toBeInTheDocument();
    expect(screen.getByText("100M")).toBeInTheDocument();
  });

  it("pre-fills bid/ask inputs with the current market when it becomes the human's turn", async () => {
    const user = userEvent.setup();

    render(<Page />);
    await user.click(screen.getByRole("button", { name: /start round/i }));
    await user.type(screen.getByLabelText(/your bid/i), "30M");
    await user.type(screen.getByLabelText(/your ask/i), "100M");
    await user.click(screen.getByRole("button", { name: /make market/i }));

    // CPU effect is setTimeout(700–1600ms). Flush 5s.
    // Wait for the CPU to take its turn and hand control back to the human.
    await screen.findByRole(
      "button",
      { name: /^tighten$/i },
      { timeout: 5000 },
    );

    // Prefill effect fires after render, so wait for the inputs to be populated.
    await waitFor(() => {
      const bid = screen.getByLabelText(/your bid/i) as HTMLInputElement;
      const ask = screen.getByLabelText(/your ask/i) as HTMLInputElement;
      expect(bid.value).not.toBe("");
      expect(ask.value).not.toBe("");
    });
  });

  it("accepts a tighten that improves only the ask (canonical rule, neither side worse)", async () => {
    const user = userEvent.setup();

    render(<Page />);
    await user.click(screen.getByRole("button", { name: /start round/i }));
    await user.type(screen.getByLabelText(/your bid/i), "30M");
    await user.type(screen.getByLabelText(/your ask/i), "100M");
    await user.click(screen.getByRole("button", { name: /make market/i }));
    // Wait for the CPU to take its turn and hand control back to the human.
    await screen.findByRole(
      "button",
      { name: /^tighten$/i },
      { timeout: 5000 },
    );

    // Leave bid alone, lower the ask only.
    const askInput = screen.getByLabelText(/your ask/i) as HTMLInputElement;
    await user.clear(askInput);
    await user.type(askInput, "70M");

    await user.click(screen.getByRole("button", { name: /^tighten$/i }));

    // The on-screen error string for "no improvement" specifically reads
     // "improve at least one side of the market" (with "of the market"). The
     // game banner uses similar wording but without that suffix, so this
     // regex matches only the error message.
    expect(
      screen.queryByText(/your bid can't be below/i),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText(/improve at least one side of the market/i),
    ).not.toBeInTheDocument();
    expect(screen.queryByText(/your ask can't be above/i)).not.toBeInTheDocument();
  });

  it("rejects a tighten with no improvement on either side", async () => {
    const user = userEvent.setup();

    render(<Page />);
    await user.click(screen.getByRole("button", { name: /start round/i }));
    await user.type(screen.getByLabelText(/your bid/i), "30M");
    await user.type(screen.getByLabelText(/your ask/i), "100M");
    await user.click(screen.getByRole("button", { name: /make market/i }));
    // Wait for the CPU to take its turn and hand control back to the human.
    await screen.findByRole(
      "button",
      { name: /^tighten$/i },
      { timeout: 5000 },
    );

    // Inputs are pre-filled with the current market — clicking Tighten without
    // editing should fail with "improve at least one side".
    await user.click(screen.getByRole("button", { name: /^tighten$/i }));
    expect(
      screen.getByText(/improve at least one side of the market/i),
    ).toBeInTheDocument();
  });

  it("rejects a tighten that worsens the ask", async () => {
    const user = userEvent.setup();

    render(<Page />);
    await user.click(screen.getByRole("button", { name: /start round/i }));
    await user.type(screen.getByLabelText(/your bid/i), "30M");
    await user.type(screen.getByLabelText(/your ask/i), "100M");
    await user.click(screen.getByRole("button", { name: /make market/i }));
    // Wait for the CPU to take its turn and hand control back to the human.
    await screen.findByRole(
      "button",
      { name: /^tighten$/i },
      { timeout: 5000 },
    );

    const askInput = screen.getByLabelText(/your ask/i) as HTMLInputElement;
    await user.clear(askInput);
    await user.type(askInput, "999M");

    await user.click(screen.getByRole("button", { name: /^tighten$/i }));
    expect(screen.getByText(/your ask can't be above/i)).toBeInTheDocument();
  });

  it("settles a buy as a loss when the actual answer is below the buy price", async () => {
    const user = userEvent.setup();

    render(<Page />);
    await user.click(screen.getByRole("button", { name: /start round/i }));
    // Open well above Tanzania (~67M) so the buy is way too high.
    await user.type(screen.getByLabelText(/your bid/i), "100M");
    await user.type(screen.getByLabelText(/your ask/i), "200M");
    await user.click(screen.getByRole("button", { name: /make market/i }));
    // CPU should sell into our too-high market on its first response (its
    // fair=67M is well below our bid=100M). Wait for the reveal panel.
    await screen.findByText(/you lost/i, undefined, { timeout: 5000 });
    expect(screen.getByText(/you lost/i)).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /next round/i }),
    ).toBeInTheDocument();
  });

  it("preserves cumulative score across rounds (multi-round game)", async () => {
    const user = userEvent.setup();

    render(<Page />);
    await user.click(screen.getByRole("button", { name: /start round/i }));
    await user.type(screen.getByLabelText(/your bid/i), "100M");
    await user.type(screen.getByLabelText(/your ask/i), "200M");
    await user.click(screen.getByRole("button", { name: /make market/i }));
    // CPU sells, round settles, reveal panel appears.
    await screen.findByText(/you lost/i, undefined, { timeout: 5000 });

    expect(screen.getByText(/rounds: 1/i)).toBeInTheDocument();

    // While the reveal panel is open both the score badge AND the reveal P&L
    // show "−$1,000". After Next round, only the score badge remains.
    expect(screen.getAllByText(/−\$1,000/).length).toBeGreaterThanOrEqual(1);

    await user.click(screen.getByRole("button", { name: /next round/i }));
    expect(screen.getByText(/rounds: 1/i)).toBeInTheDocument();
    // Now only one −$1,000 should remain on screen (the score badge).
    expect(screen.getByText(/−\$1,000/)).toBeInTheDocument();
  });
});
