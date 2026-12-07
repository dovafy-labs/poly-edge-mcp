#!/usr/bin/env python3
"""
PolyEdge Thin Client: NegRisk Complete-Set Arbitrage & Polymarket vs. Kalshi Scanner

Uses only Python stdlib.
- Run with --free (or without POLYEDGE_RAPIDAPI_KEY) to inspect free /v1/sample output
- Set POLYEDGE_RAPIDAPI_KEY to scan Top 100 active markets or compare Polymarket vs. Kalshi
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
        with urllib.request.urlopen(req, timeout=25) as resp:
            return json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as exc:
        body = exc.read().decode("utf-8", errors="replace")
        print(f"HTTP {exc.code} from {url}\n{body}", file=sys.stderr)
        sys.exit(1)


def main() -> None:
    parser = argparse.ArgumentParser(description="Scan Polymarket arbitrage or compare with Kalshi.")
    parser.add_argument("--category", choices=["crypto", "macro", "politics", "sports"])
    parser.add_argument("--min-edge-bps", type=float, default=20.0)
    parser.add_argument("--size", type=float, default=250.0)
    parser.add_argument("--limit", type=int, default=15)
    parser.add_argument("--compare", help="Compare Polymarket vs. Kalshi for a topic query (e.g. fed)")
    parser.add_argument("--free", action="store_true", help="Inspect free /v1/sample without API key")
    args = parser.parse_args()

    api_key = os.environ.get("POLYEDGE_RAPIDAPI_KEY", "").strip()
    if args.free or not api_key:
        sample = fetch_json(f"{BASE_URL}/v1/sample")
        print(f"[Free Preview] Timestamp: {sample.get('timestamp')}")
        print(f"Arbitrage opportunities in preview: {len(sample.get('sampleArbitrage') or [])}")
        for m in sample.get("tightestMarkets") or []:
            print(
                f"  Tightest: {m.get('title')} | sumBestAsk={m.get('sumBestAsk')} | "
                f"gap={m.get('gapToArbBps')} bps | exhaustive={m.get('isExhaustive')}"
            )
        for c in sample.get("sampleComparisons") or []:
            arb = c.get("crossArbitrage") or {}
            print(
                f"  Compare: {c['polymarket'].get('title')} vs {c['kalshi'].get('marketTicker')} | "
                f"probDiff={c.get('impliedProbDiffBps')} bps | executable={arb.get('executable')} | "
                f"flags={c.get('riskFlags')}"
            )
        if not api_key:
            print(
                "\nTip: Export POLYEDGE_RAPIDAPI_KEY (free 100/mo tier) to scan Top 100 markets:\n"
                "https://rapidapi.com/musicton/api/polyedge-polymarket-kalshi-arbitrage-orderbook1"
            )
        return

    headers = {"X-RapidAPI-Key": api_key, "X-RapidAPI-Host": RAPIDAPI_HOST}

    if args.compare:
        qs = urllib.parse.urlencode({"query": args.compare, "limit": args.limit})
        data = fetch_json(f"https://{RAPIDAPI_HOST}/v1/markets/compare?{qs}", headers)
        print(f"\nPolymarket vs. Kalshi matches for '{args.compare}' ({data.get('count', 0)}):")
        for c in data.get("comparisons") or []:
            arb = c.get("crossArbitrage") or {}
            print(
                f"- {c['polymarket'].get('marketQuestion')}\n"
                f"  Kalshi={c['kalshi'].get('marketTicker')} | conf={c.get('matchConfidence')} | "
                f"netEdgeBps={arb.get('netEdgeBps')} | executable={arb.get('executable')} | "
                f"flags={c.get('riskFlags')}"
            )
        return

    params: dict[str, str | float | int] = {
        "minEdgeBps": args.min_edge_bps,
        "sizeUsd": args.size,
        "limit": args.limit,
    }
    if args.category:
        params["category"] = args.category
    qs = urllib.parse.urlencode(params)
    data = fetch_json(f"https://{RAPIDAPI_HOST}/v1/arbitrage/scan?{qs}", headers)
    print(
        f"\nScanned {data.get('scannedNegRiskEvents')} NegRisk events & "
        f"{data.get('scannedBinaryMarkets')} binary markets ({data.get('scannedOrderbooks')} books):"
    )
    opps = data.get("opportunities") or []
    if not opps:
        print("No fee-positive opportunities above threshold right now. Tightest markets:")
        for m in data.get("tightestMarkets") or []:
            print(
                f"  - {m.get('title')} | sumBestAsk={m.get('sumBestAsk')} | "
                f"gap={m.get('gapToArbBps')} bps | exhaustive={m.get('isExhaustive')}"
            )
        return
    for o in opps:
        print(
            f"- {o.get('title')} [{o.get('direction')}] | netEdge={o.get('netEdgeBps')} bps | "
            f"APR={o.get('annualizedAprPct')}% | maxSize=${o.get('maxSizeUsd')}"
        )


if __name__ == "__main__":
    main()
