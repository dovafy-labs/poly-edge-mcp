/**
 * PolyEdge Thin Client: Autonomous HTTP x402 Base Mainnet USDC Pay-Per-Call Example
 *
 * Pays $0.002 Base USDC per /v1/market/depth HTTP 200 response via PayAI.
 * HTTP 400 / 404 / 5xx responses are never billed on-chain.
 *
 * Usage:
 *   npm install
 *   EVM_PRIVATE_KEY=0x... node examples/node/x402_depth.mjs [slug] [sizeUsd]
 */

import { wrapFetchWithPayment, x402Client } from '@x402/fetch';
import { registerExactEvmScheme } from '@x402/evm/exact/client';
import { privateKeyToAccount } from 'viem/accounts';

const privateKey = process.env.EVM_PRIVATE_KEY;
if (!privateKey || !privateKey.startsWith('0x')) {
  console.error('Set EVM_PRIVATE_KEY (0x-prefixed Base mainnet wallet with USDC) before running.');
  console.error('Or test free live data with: curl -sS https://polyedge.dovafy.com/v1/sample');
  process.exit(2);
}

const slug = process.argv[2] || 'fed-decision-in-december';
const sizeUsd = process.argv[3] || '1000';

const signer = privateKeyToAccount(privateKey);
const client = new x402Client();
registerExactEvmScheme(client, { signer });
const fetchWithPayment = wrapFetchWithPayment(fetch, client);

const url = new URL('https://polyedge.dovafy.com/v1/market/depth');
url.searchParams.set('slug', slug);
url.searchParams.set('side', 'buy');
url.searchParams.set('sizeUsd', sizeUsd);

const res = await fetchWithPayment(url.toString());
const data = await res.json();
console.log(JSON.stringify(data, null, 2));
