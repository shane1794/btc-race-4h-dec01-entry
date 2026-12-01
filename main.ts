// BTC scalp race bot v10: pullback-reclaim trend rider, wide trailing stop.
// Fresh design for btc-race-4h-20261201-1000. Long only, $1,000 paper.
// Entry: a real pullback (>=30 bps below the 20-bar high within the last
// 10 bars) AND a reclaim (close back above the 12-bar SMA) AND an uptrend
// (close above the 60-bar SMA). Exit: a trailing stop (100 bps below the
// highest close since entry) so the trend can run, a wide stop floor, and
// a wide take-profit cap. No short time exit.
import { runBars, type OrderInput } from './vendor/makefun-bars.ts';

const SYM = 'CBBTC';
const DIP_BPS = 30; // pullback below trailing 20-bar high
const TP_BPS = 250; // take profit cap (unrealised bps vs cost)
const STOP_BPS = -80; // stop loss floor (unrealised bps vs cost)
const TRAIL_BPS = 100; // trailing stop below the highest close since entry
const SLIP_BPS = 300; // max slippage bound for orders
const MIN_NOTIONAL = 100_000_000n; // $100 in USDC raw units

const closes: bigint[] = [];
let maxSinceEntry = 0n;

function sma(n: number): bigint {
  const start = Math.max(0, closes.length - n);
  let s = 0n;
  let c = 0;
  for (let i = start; i < closes.length; i++) {
    s += closes[i]!;
    c++;
  }
  return c ? s / BigInt(c) : 0n;
}

function dippedRecently(): boolean {
  // a >=DIP_BPS pullback below the trailing 20-bar high in the last 10 bars
  const start = Math.max(0, closes.length - 10);
  for (let j = start; j < closes.length; j++) {
    let hi = 0n;
    const hs = Math.max(0, j - 20);
    for (let k = hs; k <= j; k++) if (closes[k]! > hi) hi = closes[k]!;
    if (hi > 0n && closes[j]! <= (hi * BigInt(10000 - DIP_BPS)) / 10000n) return true;
  }
  return false;
}

await runBars({
  onBatch(state) {
    if (state.warmingUp) return [];
    const bar = state.latest.get(SYM);
    if (!bar) return [];
    const close = BigInt(bar.c);
    closes.push(close);
    if (closes.length > 120) closes.shift();
    const pos = state.positions.get(SYM);
    const qty = pos?.qty ?? 0n;
    const cost = pos?.cost ?? 0n;
    if (qty === 0n) maxSinceEntry = 0n;
    const orders: OrderInput[] = [];
    // --- holding: trailing stop lets the trend run ---
    if (qty > 0n && cost > 0n) {
      if (close > maxSinceEntry) maxSinceEntry = close;
      const val = state.value(SYM, qty);
      const pnlBps = Number(((val - cost) * 10000n) / cost);
      const trailHit = maxSinceEntry > 0n && close <= (maxSinceEntry * BigInt(10000 - TRAIL_BPS)) / 10000n;
      if (pnlBps >= TP_BPS || pnlBps <= STOP_BPS || trailHit) {
        orders.push({ side: 'sell', symbol: SYM, qty, max_slippage_bps: SLIP_BPS });
        return orders;
      }
      return orders;
    }
    // --- flat: pullback + reclaim + uptrend ---
    if (closes.length >= 60) {
      const up = close > sma(60);
      const aboveSma12 = close > sma(12);
      if (up && aboveSma12 && dippedRecently()) {
        const room = state.weightRoom(SYM);
        const spend = room < state.cash ? room : state.cash;
        if (spend >= MIN_NOTIONAL) {
          orders.push({ side: 'buy', symbol: SYM, notional_quote_units: spend, max_slippage_bps: SLIP_BPS });
          maxSinceEntry = close;
        }
      }
    }
    return orders;
  },
});
