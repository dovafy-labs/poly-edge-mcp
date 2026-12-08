# PolyEdge MCP Server (Polymarket & Kalshi Orderbook Analytics)

[![dovafy-labs/poly-edge-mcp MCP server](https://glama.ai/mcp/servers/dovafy-labs/poly-edge-mcp/badges/score.svg)](https://glama.ai/mcp/servers/dovafy-labs/poly-edge-mcp)
[![npm version](https://img.shields.io/npm/v/poly-edge-mcp)](https://www.npmjs.com/package/poly-edge-mcp)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

Official Model Context Protocol (MCP) server and starter clients for **[PolyEdge](https://polyedge.dovafy.com)** — deterministic **Polymarket** CLOB orderbook VWAP/slippage walkthroughs, NegRisk & binary complete-set arbitrage scanning, and fee-adjusted **Polymarket vs. Kalshi** spread comparisons.

- **Remote Streamable HTTP MCP Endpoint:** `https://polyedge.dovafy.com/mcp`
- **Live 30s Slippage & Arbitrage Radar (free, no login):** https://polyedge.dovafy.com/live
- **Engineering Guides & Fee Math:** https://polyedge.dovafy.com/guides
- **API Docs & 9 Risk Flag Thresholds:** https://polyedge.dovafy.com/docs
- **RapidAPI (100 free calls/mo, Pro $9/mo):** https://rapidapi.com/musicton/api/polyedge-polymarket-kalshi-arbitrage-orderbook1
- **Apify Store Actor (Pay-per-event):** https://apify.com/dovafy/polyedge-prediction-market-scanner
- **npm Package (`poly-edge-mcp`):** https://www.npmjs.com/package/poly-edge-mcp

---

## Inspect & Test on Glama

View the tool catalog, quality score, and test live MCP introspection in [Glama MCP Inspector](https://glama.ai/mcp/servers/dovafy-labs/poly-edge-mcp):

- Browse all 6 prediction-market tools and their JSON Schemas
- Check server maintenance and quality score
- Test `polyedge_sample` online without an API key

---

## Quick Start

### Option 1: Remote Streamable HTTP MCP (zero install)

Connect directly to `https://polyedge.dovafy.com/mcp` from Claude Code, Cursor, Windsurf, or any Streamable HTTP MCP client:

```bash
claude mcp add --transport http polyedge https://polyedge.dovafy.com/mcp
```

Or in `mcp.json` (pass your free RapidAPI key to unlock all 6 tools; omit `headers` to try `polyedge_sample` free):

```json
{
  "mcpServers": {
    "polyedge": {
      "url": "https://polyedge.dovafy.com/mcp",
      "headers": {
        "X-RapidAPI-Key": "your_rapidapi_key"
      }
    }
  }
}
```

### Option 2: Local STDIO MCP Server (Claude Desktop / Cursor / Windsurf / Docker)

Without any API key, `polyedge_sample` works immediately against live cached data. Supply a free RapidAPI key (`100 calls/mo`) to unlock live market search, CLOB orderbook walkthroughs, batch 10-book walkthroughs, complete-set arbitrage scanning, and Polymarket vs. Kalshi comparisons:

```json
{
  "mcpServers": {
    "polyedge": {
      "command": "npx",
      "args": ["-y", "poly-edge-mcp"],
      "env": {
        "POLYEDGE_RAPIDAPI_KEY": "your_rapidapi_key",
        "POLYEDGE_RAPIDAPI_HOST": "polyedge-polymarket-kalshi-arbitrage-orderbook1.p.rapidapi.com"
      }
    }
  }
}
```

Run via Docker:

```bash
docker build -t poly-edge-mcp .
docker run -i --rm -e POLYEDGE_RAPIDAPI_KEY="your_rapidapi_key" poly-edge-mcp
```

---

## Exposed MCP Tools

| Tool | Auth | Purpose |
| --- | --- | --- |
| `polyedge_sample` | Free (no key) | Live cached snapshot (CLOB depth walkthrough, tightest NegRisk markets, cross-venue preview) |
| `polyedge_markets_search` | RapidAPI / x402 | Resolve keyword/category to active Polymarket `slug`, `conditionId`, `yesTokenId`, `noTokenId` |
| `polyedge_market_depth` | RapidAPI / x402 | Walk sorted CLOB bids/asks for exact VWAP, slippage bps, 2%/5% depth, `$100-$10k` size ladder, and risk flags |
| `polyedge_market_depth_batch` | RapidAPI / x402 | Batch-walk up to 10 CLOB orderbooks in one round trip |
| `polyedge_arbitrage_scan` | RapidAPI / x402 | Scan top 100 active NegRisk & binary events for fee-inclusive complete-set arbitrage with APR |
| `polyedge_markets_compare` | RapidAPI / x402 | Align Polymarket & Kalshi events with Kalshi parabolic fees (`0.07 * p * (1 - p)`), polarity/strike/expiry guards, and dual-book verification |

---

## Why Midpoints Mislead Prediction-Market Bots

Reading Gamma `outcomePrices` or `(bestBid + bestAsk) / 2` hides thin top-of-book liquidity, unsorted CLOB arrays, parabolic taker fees, Augmented NegRisk dilution, and Polymarket vs. Kalshi expiry divergence.

Real live CLOB walkthrough snapshot (`2026-12-07 09:23 UTC`) on an active Polymarket market with **$1.22M 24-hour volume**:

- Market: *Russia military action against an EU country by December 31, 2026?* (YES)
- Best Bid / Best Ask: `0.125 / 0.143` (Displayed midpoint: `0.134`, 2% band depth only `$7.16`)

| Target Buy Size | Walked CLOB VWAP | Real Slippage vs. Best Ask | Fillable |
| --- | ---: | ---: | --- |
| `$100` | `0.1676` | `1,723 bps` | Yes |
| `$500` | `0.1821` | `2,734 bps` | Yes |
| `$1,000` | `0.2159` | `5,095 bps` | Yes (20 CLOB levels) |
| `$2,000` | `0.2530` | `7,689 bps` | Yes |
| `$10,000` | `0.4003` | `17,996 bps` | Yes |

---

## 30-Second Zero-Key Python Quickstart (stdlib only)

No API key and no `pip install` needed:

```bash
python examples/python/check_slippage.py
python examples/python/scan_arbitrage.py --free
```

Query any market with a free RapidAPI key:

```bash
export POLYEDGE_RAPIDAPI_KEY="your_rapidapi_key"
python examples/python/check_slippage.py --search bitcoin
python examples/python/check_slippage.py --slug fed-decision-in-december --side buy --size 2000
python examples/python/scan_arbitrage.py --category crypto --min-edge-bps 20 --size 250
python examples/python/scan_arbitrage.py --compare fed
```

---

## Autonomous Agents via HTTP x402 (Base Mainnet USDC)

For autonomous agents paying per call (`$0.002` to `$0.008` Base USDC via PayAI, zero API keys, HTTP `400/404/5xx` never billed), see [`examples/node/x402_depth.mjs`](examples/node/x402_depth.mjs) and `https://polyedge.dovafy.com/.well-known/x402`.

## n8n / Make / No-Code Pipelines (Apify)

See [`examples/apify/n8n_make_workflow.md`](examples/apify/n8n_make_workflow.md) for ready-to-use JSON inputs for the Apify Store Actor (`dovafy/polyedge-prediction-market-scanner`).

## License

MIT License. See [LICENSE](LICENSE). Not financial advice.
