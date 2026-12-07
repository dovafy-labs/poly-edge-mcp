const DEFAULT_BASE_URL = 'https://polyedge.dovafy.com';

export async function callPolyEdgeApi(path, query = {}) {
  const rapidHost = (process.env.POLYEDGE_RAPIDAPI_HOST || '').trim();
  const rapidKey = (process.env.POLYEDGE_RAPIDAPI_KEY || '').trim();
  const explicitBase = (process.env.POLYEDGE_BASE_URL || '').trim().replace(/\/+$/, '');

  // Route through RapidAPI gateway whenever both RapidAPI key and host are provided,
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
