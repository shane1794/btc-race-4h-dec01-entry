# BTC scalp race bot — btc-race-4h-20261201-1000

Long-only cbBTC/USDC 1-minute-bar trader for the make.fun BTC scalp race
(4h window, $1,000 paper, $100 top 50).

## Strategy: pullback-reclaim trend rider

- **Entry.** Buy when all three hold: a real pullback (>=30 bps below the
  trailing 20-bar high within the last 10 bars), a reclaim (close back
  above the 12-bar SMA), and an uptrend (close above the 60-bar SMA).
  Full equity per entry; each buy is at least $100.
- **Exit.** A trailing stop 100 bps below the highest close since entry
  (lets the trend run), a wide stop floor at -80 bps, and a wide
  take-profit cap at +250 bps. No short time exit.

## Dev-window result (kit grade-local, --driver process)

- Net PnL: **+$0.38** (return +0.04%)
- Trades: 13, rejected 0
- Win rate: 28.6%
- Max drawdown: 4.11% (guardrail 25%)
- Fees: $5.51

Passes the dev gate (PnL > $0) with a thin margin. Trade count is low:
the 13 dev trades scale to roughly 2 trades on the 240-bar race window,
below the 20-trade bar, so the entry ranks below bar-meeting entries.

## Run

```
node cli/makefun.mjs grade-local --kit <kit> --bot . --driver process --worktree
```

Entry point: `main.ts` (Node 22, TypeScript). License: MIT.
