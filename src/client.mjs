const DEFAULT_BASE_URL = 'https://polyedge.dovafy.com';
const DEFAULT_RAPIDAPI_HOST = 'polyedge-polymarket-kalshi-arbitrage-orderbook1.p.rapidapi.com';
const VALID_CATEGORIES = new Set(['crypto', 'macro', 'politics', 'sports']);

function validateNumber(raw, min, max, name, details) {
  if (raw === undefined || raw === null || String(raw).trim() === '') return;
  const n = Number(raw);
  if (!Number.isFinite(n)) {
    details.push(`Parameter '${name}' must be a valid finite number.`);
  } else if (n < min || n > max) {
    details.push(`Parameter '${name}' must be between ${min} and ${max}.`);
  }
}

export function validateToolArguments(toolName, args = {}) {
  if (args === null || typeof args !== 'object' || Array.isArray(args)) {
    return { ok: false, details: ['Tool arguments must be a JSON object.'] };
  }

  const details = [];

  if (toolName === 'polyedge_markets_search') {
    const q = args.query === undefined || args.query === null ? '' : String(args.query).trim();
    if (!q) details.push("Parameter 'query' is required (e.g., bitcoin, fed, tariff).");
    else if (q.length > 100) details.push("Parameter 'query' must be 100 characters or fewer.");
    if (args.category && !VALID_CATEGORIES.has(String(args.category).trim().toLowerCase())) {
      details.push("Parameter 'category' must be one of: crypto, macro, politics, sports.");
    }
    validateNumber(args.limit, 1, 50, 'limit', details);
  } else if (toolName === 'polyedge_market_depth') {
    const hasId = Boolean(
      (args.tokenId && String(args.tokenId).trim()) ||
        (args.conditionId && String(args.conditionId).trim()) ||
        (args.slug && String(args.slug).trim()),
    );
    if (!hasId) {
      details.push("At least one market identifier is required: 'tokenId', 'conditionId', or 'slug'.");
    }
    if (args.side && !['buy', 'sell'].includes(String(args.side).trim().toLowerCase())) {
      details.push("Parameter 'side' must be either 'buy' or 'sell'.");
    }
    if (args.outcome && !['yes', 'no'].includes(String(args.outcome).trim().toLowerCase())) {
      details.push("Parameter 'outcome' must be either 'yes' or 'no'.");
    }
    validateNumber(args.sizeUsd, 1, 1_000_000, 'sizeUsd', details);
  } else if (toolName === 'polyedge_market_depth_batch') {
    const ids = Array.isArray(args.tokenIds)
      ? args.tokenIds.map((v) => String(v).trim()).filter(Boolean)
      : typeof args.tokenIds === 'string'
        ? args.tokenIds
            .split(',')
            .map((v) => v.trim())
            .filter(Boolean)
        : [];
    const uniqueCount = new Set(ids).size;
    if (uniqueCount === 0) {
      details.push("Parameter 'tokenIds' is required (1 to 10 Polymarket CLOB token IDs).");
    } else if (uniqueCount > 10) {
      details.push("Parameter 'tokenIds' supports at most 10 unique token IDs per batch.");
    }
    if (args.side && !['buy', 'sell'].includes(String(args.side).trim().toLowerCase())) {
      details.push("Parameter 'side' must be either 'buy' or 'sell'.");
    }
    validateNumber(args.sizeUsd, 1, 1_000_000, 'sizeUsd', details);
  } else if (toolName === 'polyedge_arbitrage_scan') {
    validateNumber(args.minEdgeBps, 0, 5000, 'minEdgeBps', details);
    validateNumber(args.sizeUsd, 1, 500_000, 'sizeUsd', details);
    validateNumber(args.limit, 1, 50, 'limit', details);
    if (args.category && !VALID_CATEGORIES.has(String(args.category).trim().toLowerCase())) {
      details.push("Parameter 'category' must be one of: crypto, macro, politics, sports.");
    }
  } else if (toolName === 'polyedge_markets_compare') {
    if (args.query && String(args.query).trim().length > 100) {
      details.push("Parameter 'query' must be 100 characters or fewer.");
    }
    validateNumber(args.limit, 1, 50, 'limit', details);
    validateNumber(args.minConfidence, 0.2, 1, 'minConfidence', details);
  }

  return details.length === 0 ? { ok: true, details: [] } : { ok: false, details };
}

export async function callPolyEdgeApi(path, query = {}) {
  const rapidKey = (process.env.POLYEDGE_RAPIDAPI_KEY || '').trim();
  const rapidHost = (
    process.env.POLYEDGE_RAPIDAPI_HOST || (rapidKey ? DEFAULT_RAPIDAPI_HOST : '')
  ).trim();
  const explicitBase = (process.env.POLYEDGE_BASE_URL || '').trim().replace(/\/+$/, '');

  // Route through RapidAPI gateway whenever RapidAPI key and host are provided,
  // even if POLYEDGE_BASE_URL is left at the default direct URL.
  const useRapidGateway = Boolean(
    rapidKey && rapidHost && (!explicitBase || explicitBase === DEFAULT_BASE_URL),
  );
  const baseUrl = (
    useRapidGateway ? `https://${rapidHost}` : explicitBase || DEFAULT_BASE_URL
  ).replace(/\/+$/, '');

  const url = new URL(`${baseUrl}${path}`);

  for (const [key, value] of Object.entries(query)) {
    if (Array.isArray(value)) {
      const joined = value
        .map((v) => String(v).trim())
        .filter(Boolean)
        .join(',');
      if (joined) url.searchParams.set(key, joined);
    } else if (value !== undefined && value !== null && String(value).trim() !== '') {
      url.searchParams.set(key, String(value));
    }
  }

  const headers = {
    accept: 'application/json',
    'user-agent': 'poly-edge-mcp/1.1.0',
  };

  if (rapidKey && useRapidGateway) {
    headers['X-RapidAPI-Key'] = rapidKey;
    headers['X-RapidAPI-Host'] = rapidHost;
  }
  if (process.env.POLYEDGE_PAYMENT_SIGNATURE) {
    headers['PAYMENT-SIGNATURE'] = process.env.POLYEDGE_PAYMENT_SIGNATURE;
  }

  try {
    const res = await fetch(url, {
      headers,
      signal: AbortSignal.timeout(25_000),
    });

    const text = await res.text();
    let parsed;
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = { raw: text };
    }

    return {
      status: res.status,
      ok: res.ok,
      paymentRequiredHeader: res.headers.get('PAYMENT-REQUIRED'),
      data: parsed,
    };
  } catch (err) {
    return {
      status: 0,
      ok: false,
      paymentRequiredHeader: null,
      data: {
        error: 'NETWORK_ERROR',
        message: err instanceof Error ? err.message : 'Failed to reach PolyEdge API',
      },
    };
  }
}
