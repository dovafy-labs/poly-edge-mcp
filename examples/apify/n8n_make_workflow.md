# Automating PolyEdge in n8n, Make, or Google Sheets via Apify

Actor URL: https://apify.com/dovafy/polyedge-prediction-market-scanner

## Example 1: Scheduled Crypto Complete-Set Arbitrage Monitor

Configure the Apify module in n8n or Make with actor `dovafy/polyedge-prediction-market-scanner` and input JSON:

```json
{
  "mode": "arbitrage_scan",
  "category": "crypto",
  "minEdgeBps": 20,
  "sizeUsd": 250,
  "limit": 20
}
```

When zero markets pass your threshold, the Actor writes 0 rows to the default Dataset (zero per-result dataset charge) and stores a clean status summary in Key-Value Store key `OUTPUT`.

## Example 2: Daily Slippage Report for a Specific Polymarket Slug

```json
{
  "mode": "market_depth",
  "slug": "fed-decision-in-december",
  "outcome": "yes",
  "side": "buy",
  "sizeUsd": 2000
}
```

## Example 3: Polymarket vs. Kalshi Topic Comparison

```json
{
  "mode": "markets_compare",
  "query": "fed",
  "limit": 15,
  "minConfidence": 0.45
}
```
