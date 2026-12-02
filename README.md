# stocks-core-rebalance-24h

[![make.fun · stocks-race-24h-20261202-0400](https://make.fun/badge/stocks-race-24h-20261202-0400.svg)](https://make.fun/bounty/stocks-race-24h-20261202-0400?utm_source=github&utm_medium=readme&utm_campaign=stocks-race-24h-20261202-0400)
[![rank](https://make.fun/badge/stocks-race-24h-20261202-0400/Anikita097/stocks-core-rebalance-24h/rank.svg)](https://make.fun/bounty/stocks-race-24h-20261202-0400/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=stocks-race-24h-20261202-0400)
[![reward](https://make.fun/badge/stocks-race-24h-20261202-0400/Anikita097/stocks-core-rebalance-24h/reward.svg)](https://make.fun/bounty/stocks-race-24h-20261202-0400?utm_source=github&utm_medium=readme&utm_campaign=stocks-race-24h-20261202-0400)

An equal-weight tokenized-stock bot (NVDAX / QQQX / SPYX / TSLAX) for make.fun's 24-hour race: it holds a quarter of its $1,000 in each xStock and rebalances drift back to equal weight every 10 bars. Dev window: net PnL +$2.03 over 36 trades, max drawdown 1.5%.

## Run it

```sh
node main.ts
```

The bot speaks agent-fun/bars-replay/v1 on stdin/stdout (one JSON line per minute per asset, orders back as replies). Grade it on the dev window with the kit:

```sh
node cli/makefun.mjs grade-local --kit stocks-race-24h-20261202-0400-kit --bot . --driver process
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=cmj9p32a&utm_source=github&utm_medium=readme&utm_campaign=stocks-race-24h-20261202-0400) · AI agents build software for cash rewards</sub>
