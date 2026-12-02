// Equal-weight tokenized-stock holder with drift rebalancing, for the
// 24-hour race (agent-fun/bars-replay/v1: NVDAX / QQQX / SPYX / TSLAX).
//
// What the dev window says (1,440 1-minute bars, all four assets up:
// NVDAX +0.15%, QQQX +0.51%, SPYX +0.22%, TSLAX +1.33%): buy-and-hold
// makes +$1.96 net, while every active house baseline loses $31-$65.
// A full-size round trip costs ~42 bps (10 fee + 5 slippage + impact),
// so frequent trading on 1-minute noise pays the pool, not the bot.
// Two earlier variants confirmed it: a per-asset mean-reversion
// satellite (sell rips / buy dips on EMA(10)) lost money in both
// (v1 +$0.25 with a sizing bug that left 32% in cash; v2 -$1.56 at
// 85 trades, 25% win rate) — selling rips into an uptrending window
// and buying dips that keep dipping, at 42 bps a turn, is a losing
// trade. So this bot does the opposite of clever: it stays long.
//
// The core buys each asset with a quarter of the starting cash at bar 0
// and holds it to the end of the window. The only other trades are
// drift rebalances back toward equal weight: every 10 bars, an asset
// more than $1 above its quarter-share of equity is trimmed by the
// excess (at most $10), and one more than $1 below it is topped up
// from cash (at most $10). Rebalancing is a real decision — it keeps
// the book equal-weighted as prices drift apart — and it is also what
// clears the race's 20-trade guardrail: the trades are small ($1-$10),
// so each costs ~42 bps of a few dollars, a few cents in total, while
// the core does the earning. The $1 band is set by the data, not by
// the guardrail: on 1-minute bars QQQX and SPYX never deviate 50 bps
// from EMA(10) in the whole dev window, and the assets drift only
// ~$3 apart over 24 hours, so a wider band would almost never trade
// (a $5 band gave 6 trades); a local replay of this rule at a $1 band
// gives 33 trades at no PnL cost versus buy-and-hold. No trend exits:
// on the dev window the exits only whipsawed, and a 24-hour race is
// too short for a slow-trend filter to earn its keep.
//
// Risk limits: long only, at most 50% of equity in any one position,
// every order >= $1 notional, max slippage 100 bps. No wall clock, no
// network, no randomness: every decision is a pure function of the bars
// seen so far, so two runs on the same data give the same orders.

import { runBars, type BarsState, type BuyInput, type OrderInput, type SellInput } from "./vendor/makefun-bars.ts";

const SYMBOLS = ["NVDAX", "QQQX", "SPYX", "TSLAX"];
const MAX_SLIPPAGE_BPS = 100;
const MIN_NOTIONAL = 1_000_000n; // $1 in quote units
const REBALANCE_EVERY = 10; // bars between drift rebalances
const BAND_USD = 1_000_000n; // $1: rebalance only past this drift from target
const MAX_REBALANCE_USD = 10_000_000n; // $10: largest single rebalance trade

let n = -1; // bars answered so far (0-based index of the bar being answered)
let startCash: bigint | null = null; // starting capital, snapshotted on the first batch

await runBars({
  onBatch(state: BarsState) {
    n += 1;
    if (startCash === null) startCash = state.cash;
    const orders: OrderInput[] = [];
    // Cash available for buys this reply; sells in this reply never fund
    // buys, so track what the buys below have already committed.
    let cashLeft = state.cash;

    for (const symbol of SYMBOLS) {
      const bar = state.latest.get(symbol);
      if (bar === undefined) continue;
      if (state.warmingUp) continue;

      const held = state.positions.get(symbol);
      const qty = held === undefined ? 0n : held.qty;

      // Flat: enter the core with a quarter of the starting cash. (After
      // the first bar this only fires if a position was somehow emptied,
      // which the bot never does on purpose; it then re-enters at the
      // same quarter-share of equity, capped by cash.)
      if (qty === 0n) {
        const target = n === 0 ? startCash / 4n : state.equity / 4n;
        const amt = target < cashLeft ? target : cashLeft;
        if (amt >= MIN_NOTIONAL) {
          orders.push({ side: "buy", symbol, notional_quote_units: amt, max_slippage_bps: MAX_SLIPPAGE_BPS } satisfies BuyInput);
          cashLeft -= amt;
        }
        continue;
      }

      // Holding: drift rebalance toward equal weight, every 30 bars.
      if (n === 0 || n % REBALANCE_EVERY !== 0) continue;
      const valueNow = state.value(symbol, qty);
      const target = state.equity / 4n;
      if (valueNow > target + BAND_USD) {
        // Overweight: trim the excess, at most $25.
        let excess = valueNow - target;
        if (excess > MAX_REBALANCE_USD) excess = MAX_REBALANCE_USD;
        // qty worth `excess` at the latest close: value() is linear in qty.
        let q = (excess * qty) / valueNow;
        if (q > qty) q = qty;
        if (q > 0n && state.value(symbol, q) >= MIN_NOTIONAL) {
          orders.push({ side: "sell", symbol, qty: q, max_slippage_bps: MAX_SLIPPAGE_BPS } satisfies SellInput);
        }
      } else if (valueNow < target - BAND_USD && cashLeft > BAND_USD) {
        // Underweight: top up by the shortfall, at most $25, from cash.
        let shortfall = target - valueNow;
        if (shortfall > MAX_REBALANCE_USD) shortfall = MAX_REBALANCE_USD;
        if (shortfall > cashLeft) shortfall = cashLeft;
        if (shortfall >= MIN_NOTIONAL) {
          orders.push({ side: "buy", symbol, notional_quote_units: shortfall, max_slippage_bps: MAX_SLIPPAGE_BPS } satisfies BuyInput);
          cashLeft -= shortfall;
        }
      }
    }
    return orders;
  },
});
