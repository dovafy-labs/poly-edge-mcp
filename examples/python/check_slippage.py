#!/usr/bin/env python3
"""
PolyEdge Thin Client: Polymarket CLOB Slippage & VWAP Inspector

Uses only the Python standard library (zero pip dependencies).
- No API key: fetches live cached snapshot from https://polyedge.dovafy.com/v1/sample
- With POLYEDGE_RAPIDAPI_KEY: searches markets or walks any live CLOB orderbook
"""

from __future__ import annotations

import argparse
import json
import os
import sys
import urllib.error
import urllib.parse
import urllib.request

BASE_URL = "https://polyedge.dovafy.com"
RAPIDAPI_HOST = os.environ.get(
    "POLYEDGE_RAPIDAPI_HOST",
    "polyedge-polymarket-kalshi-arbitrage-orderbook1.p.rapidapi.com",
)


def fetch_json(url: str, headers: dict[str, str] | None = None) -> dict:
    req = urllib.request.Request(
        url,
        headers={
            "Accept": "application/json",
            "User-Agent": "polyedge-starter-python/1.0",
            **(headers or {}),
        },
    )
    try:
        with urllib.request.urlopen(req, timeout=20) as resp:
            return json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as exc:
        body = exc.read().decode("utf-8", errors="replace")
        print(f"HTTP {exc.code} from {url}\n{body}", file=sys.stderr)
        sys.exit(1)


def print_depth_report(depth: dict) -> None:
    market = depth.get("market") or {}
    w = depth.get("walkthrough") or {}
    ladder = depth.get("sizeLadder") or []
    flags = depth.get("riskFlags") or []

    print("\n=== Polymarket CLOB Orderbook Walkthrough ===")
    print(f"Question    : {market.get('question') or market.get('slug')}")
    print(f"Slug        : {market.get('slug')}")
    print(f"Outcome     : {market.get('outcomeLabel') or market.get('outcome')}")
    print(f"24h Volume  : ${market.get('volume24hr') or 0:,.2f}")
    print(f"Best Bid/Ask: {w.get('bestBid')} / {w.get('bestAsk')} (mid {w.get('midPrice')})")
    print(f"Spread      : {w.get('spreadBps')} bps")
    print(f"Target Size : ${w.get('requestedSizeUsd')} ({w.get('side')})")
    print(f"Real VWAP   : {w.get('vwap')} (worst fill {w.get('worstFillPrice')})")
    print(f"Slippage    : {w.get('slippageBps')} bps ({w.get('levelsConsumed')} CLOB levels)")
    print(f"2% / 5% Book: ${w.get('depth2PctUsd')} / ${w.get('depth5PctUsd')}")
    print(f"Risk Level  : {depth.get('riskLevel')} | Flags: {', '.join(flags) if flags else 'NONE'}")

    if ladder:
        print("\nSize Ladder (Same Orderbook):")
        print(f"{'Size USD':>10} | {'VWAP':>10} | {'Slippage bps':>14} | {'Fillable':>10}")
        print("-" * 54)
        for tier in ladder:
            size = f"${tier.get('sizeUsd', 0):,.0f}"
            vwap = f"{tier.get('vwap'):.4f}" if isinstance(tier.get("vwap"), (int, float)) else "n/a"
            slip = (
                f"{tier.get('slippageBps'):,.1f}"
                if isinstance(tier.get("slippageBps"), (int, float))
                else "n/a"
            )
            ok = "YES" if tier.get("fullyFillable") else "NO"
            print(f"{size:>10} | {vwap:>10} | {slip:>14} | {ok:>10}")


def rapidapi_headers() -> dict[str, str]:
    api_key = os.environ.get("POLYEDGE_RAPIDAPI_KEY", "").strip()
    if not api_key:
        print(
            "POLYEDGE_RAPIDAPI_KEY is required for --slug / --token-id / --search.\n"
            "Get a free 100 calls/month key at:\n"
            "https://rapidapi.com/musicton/api/polyedge-polymarket-kalshi-arbitrage-orderbook1\n"
            "Or run without flags to inspect the free live snapshot at /v1/sample.",
            file=sys.stderr,
        )
        sys.exit(2)
    return {
        "X-RapidAPI-Key": api_key,
        "X-RapidAPI-Host": RAPIDAPI_HOST,
    }


def main() -> None:
    parser = argparse.ArgumentParser(description="Inspect real Polymarket CLOB VWAP & slippage.")
    parser.add_argument("--search", help="Search active Polymarket markets by keyword")
    parser.add_argument("--slug", help="Polymarket market slug for /v1/market/depth")
    parser.add_argument("--token-id", help="Polymarket CLOB tokenId for /v1/market/depth")
    parser.add_argument("--outcome", default="yes", choices=["yes", "no"])
    parser.add_argument("--side", default="buy", choices=["buy", "sell"])
    parser.add_argument("--size", type=float, default=1000.0, help="Target order size in USD")
    args = parser.parse_args()

    if args.search:
        qs = urllib.parse.urlencode({"query": args.search, "limit": 10})
        data = fetch_json(f"https://{RAPIDAPI_HOST}/v1/markets/search?{qs}", rapidapi_headers())
        print(f"\nFound {data.get('count', 0)} active Polymarket markets for '{args.search}':")
        for item in data.get("markets", []):
            print(
                f"- {item.get('question')}\n"
                f"  slug={item.get('slug')} | 24h=${item.get('volume24hr', 0):,.0f} | "
                f"bid/ask={item.get('bestBid')}/{item.get('bestAsk')}"
            )
        return

    if args.slug or args.token_id:
        params: dict[str, str | float] = {
            "side": args.side,
            "sizeUsd": args.size,
        }
        if args.slug:
            params["slug"] = args.slug
            params["outcome"] = args.outcome
        if args.token_id:
            params["tokenId"] = args.token_id
        qs = urllib.parse.urlencode(params)
        depth = fetch_json(f"https://{RAPIDAPI_HOST}/v1/market/depth?{qs}", rapidapi_headers())
        print_depth_report(depth)
        return

    sample = fetch_json(f"{BASE_URL}/v1/sample")
    print(f"Live Snapshot UTC: {sample.get('timestamp')}")
    if sample.get("sampleDepth"):
        print_depth_report(sample["sampleDepth"])
    tightest = sample.get("tightestMarkets") or []
    if tightest:
        print("\n=== Tightest Live NegRisk Complete-Set Markets ===")
        for m in tightest:
            guard = "EXHAUSTIVE" if m.get("isExhaustive") else "AUGMENTED_RISK"
            print(
                f"- {m.get('title')} ({m.get('outcomeCount')} legs, {guard}): "
                f"sumBestAsk={m.get('sumBestAsk')}, gap={m.get('gapToArbBps')} bps"
            )


if __name__ == "__main__":
    main()
