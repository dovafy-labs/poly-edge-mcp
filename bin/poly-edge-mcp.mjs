#!/usr/bin/env node
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';
import { callPolyEdgeApi, validateToolArguments } from '../src/client.mjs';

const SERVER_INSTRUCTIONS =
  'Read-only deterministic Polymarket and Kalshi market microstructure analytics. ' +
  'Start with polyedge_sample (free, no credentials required) to inspect a live CLOB orderbook walkthrough, tightest NegRisk events, and cross-venue spread snapshot. ' +
  'Configure POLYEDGE_RAPIDAPI_KEY (100 free calls/mo on RapidAPI) to run polyedge_markets_search, polyedge_market_depth, polyedge_market_depth_batch, polyedge_arbitrage_scan, and polyedge_markets_compare across all live markets. ' +
  'Typical workflow: polyedge_markets_search -> polyedge_market_depth or polyedge_market_depth_batch -> polyedge_arbitrage_scan or polyedge_markets_compare. ' +
  'Prices represent implied probabilities in [0, 1] (USD per $1 payout share). Present outputs as deterministic market data, never as financial advice.';

const server = new Server(
  { name: 'poly-edge-mcp', version: '1.1.0' },
  {
    capabilities: { tools: {} },
    instructions: SERVER_INSTRUCTIONS,
  },
);

const TOOLS = [
  {
    name: 'polyedge_sample',
    title: 'Live Market Sample Snapshot',
    description:
      'Fetch a free live cached snapshot (30s TTL, no API key required) showing a real Polymarket CLOB orderbook VWAP/slippage walkthrough with a $100-$10,000 size ladder, tightest NegRisk events, and Polymarket vs. Kalshi spread preview.',
    inputSchema: {
      $schema: 'http://json-schema.org/draft-07/schema#',
      type: 'object',
      properties: {},
      additionalProperties: false,
    },
    annotations: {
      title: 'Live Market Sample Snapshot',
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
  },
  {
    name: 'polyedge_markets_search',
    title: 'Search Active Polymarket Markets',
    description:
      'Search active Polymarket markets by keyword or category to resolve exact slugs, conditionIds, and Yes/No CLOB tokenIds before inspecting orderbook depth.',
    inputSchema: {
      $schema: 'http://json-schema.org/draft-07/schema#',
      type: 'object',
      required: ['query'],
      properties: {
        query: {
          type: 'string',
          minLength: 1,
          maxLength: 100,
          description: 'Search keyword (e.g., bitcoin, fed, tariff, ethereum).',
        },
        category: {
          type: 'string',
          enum: ['crypto', 'macro', 'politics', 'sports'],
          description: 'Optional event category filter.',
        },
        limit: {
          type: 'integer',
          minimum: 1,
          maximum: 50,
          default: 15,
          description: 'Max active markets to return (1-50, default 15).',
        },
      },
      additionalProperties: false,
    },
    annotations: {
      title: 'Search Active Polymarket Markets',
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
  },
  {
    name: 'polyedge_market_depth',
    title: 'CLOB Orderbook VWAP & Slippage Walkthrough',
    description:
      'Walk a live Polymarket CLOB orderbook level by level to calculate exact VWAP, slippage bps, 2%/5% price-band liquidity depth, a $100-$10,000 size ladder, and deterministic risk flags. Supply tokenId, conditionId, or slug.',
    inputSchema: {
      $schema: 'http://json-schema.org/draft-07/schema#',
      type: 'object',
      properties: {
        tokenId: {
          type: 'string',
          maxLength: 160,
          description: 'Polymarket CLOB ERC-1155 token ID.',
        },
        conditionId: {
          type: 'string',
          maxLength: 160,
          description: 'Polymarket market conditionId (0x...).',
        },
        slug: {
          type: 'string',
          maxLength: 160,
          description: 'Polymarket market or event slug.',
        },
        outcome: {
          type: 'string',
          enum: ['yes', 'no'],
          description: 'Outcome token to inspect (default yes when resolving via slug/conditionId).',
        },
        side: {
          type: 'string',
          enum: ['buy', 'sell'],
          default: 'buy',
          description: 'Order side: buy walks asks, sell walks bids (default buy).',
        },
        sizeUsd: {
          type: 'number',
          minimum: 1,
          maximum: 1_000_000,
          default: 1000,
          description: 'Target notional size in USD (1-1,000,000, default 1000).',
        },
      },
      additionalProperties: false,
    },
    annotations: {
      title: 'CLOB Orderbook VWAP & Slippage Walkthrough',
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
  },
  {
    name: 'polyedge_market_depth_batch',
    title: 'Batch CLOB Orderbook Depth Walkthrough',
    description:
      'Batch-walk up to 10 Polymarket CLOB orderbooks in a single round trip to calculate exact VWAP, slippage bps, size ladders, and risk flags.',
    inputSchema: {
      $schema: 'http://json-schema.org/draft-07/schema#',
      type: 'object',
      required: ['tokenIds'],
      properties: {
        tokenIds: {
          oneOf: [
            {
              type: 'string',
              description: 'Comma-separated list of 1 to 10 Polymarket CLOB token IDs.',
            },
            {
              type: 'array',
              items: { type: 'string' },
              minItems: 1,
              maxItems: 10,
              description: 'Array of 1 to 10 Polymarket CLOB token IDs.',
            },
          ],
          description: '1 to 10 Polymarket CLOB ERC-1155 token IDs (comma-separated string or array).',
        },
        side: {
          type: 'string',
          enum: ['buy', 'sell'],
          default: 'buy',
          description: 'Order side applied to all books (default buy).',
        },
        sizeUsd: {
          type: 'number',
          minimum: 1,
          maximum: 1_000_000,
          default: 1000,
          description: 'Target notional size in USD per token (1-1,000,000, default 1000).',
        },
      },
      additionalProperties: false,
    },
    annotations: {
      title: 'Batch CLOB Orderbook Depth Walkthrough',
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
  },
  {
    name: 'polyedge_arbitrage_scan',
    title: 'NegRisk & Binary Complete-Set Arbitrage Scanner',
    description:
      'Scan the top 100 active Polymarket NegRisk and binary events for fee-inclusive real-orderbook complete-set arbitrage opportunities with max fillable USD capacity and annualized APR.',
    inputSchema: {
      $schema: 'http://json-schema.org/draft-07/schema#',
      type: 'object',
      properties: {
        minEdgeBps: {
          type: 'number',
          minimum: 0,
          maximum: 5000,
          default: 20,
          description: 'Minimum net edge in basis points after fees (0-5000, default 20).',
        },
        sizeUsd: {
          type: 'number',
          minimum: 1,
          maximum: 500_000,
          default: 250,
          description: 'Target USD deployment budget (1-500,000, default 250).',
        },
        limit: {
          type: 'integer',
          minimum: 1,
          maximum: 50,
          default: 20,
          description: 'Max opportunities to return (1-50, default 20).',
        },
        category: {
          type: 'string',
          enum: ['crypto', 'macro', 'politics', 'sports'],
          description: 'Optional event category filter.',
        },
      },
      additionalProperties: false,
    },
    annotations: {
      title: 'NegRisk & Binary Complete-Set Arbitrage Scanner',
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
  },
  {
    name: 'polyedge_markets_compare',
    title: 'Polymarket vs. Kalshi Cross-Venue Comparison',
    description:
      'Compare aligned Polymarket and Kalshi events with directional polarity guards, numeric strike parity, Kalshi parabolic fees, live Kalshi orderbook depth, and executable net spread verification.',
    inputSchema: {
      $schema: 'http://json-schema.org/draft-07/schema#',
      type: 'object',
      properties: {
        query: {
          type: 'string',
          maxLength: 100,
          description: 'Optional topic filter (e.g., fed, bitcoin, tariff).',
        },
        limit: {
          type: 'integer',
          minimum: 1,
          maximum: 50,
          default: 15,
          description: 'Max matched pairs to return (1-50, default 15).',
        },
        minConfidence: {
          type: 'number',
          minimum: 0.2,
          maximum: 1,
          default: 0.42,
          description: 'Minimum deterministic match confidence score (0.2-1.0, default 0.42).',
        },
      },
      additionalProperties: false,
    },
    annotations: {
      title: 'Polymarket vs. Kalshi Cross-Venue Comparison',
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
  },
];

const TOOL_PATHS = {
  polyedge_sample: '/v1/sample',
  polyedge_markets_search: '/v1/markets/search',
  polyedge_arbitrage_scan: '/v1/arbitrage/scan',
  polyedge_market_depth: '/v1/market/depth',
  polyedge_market_depth_batch: '/v1/market/depth/batch',
  polyedge_markets_compare: '/v1/markets/compare',
};

server.setRequestHandler(ListToolsRequestSchema, async () => ({ tools: TOOLS }));

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args = {} } = request.params;
  const endpointPath = TOOL_PATHS[name];

  if (!endpointPath) {
    return {
      isError: true,
      content: [
        {
          type: 'text',
          text: JSON.stringify(
            {
              error: 'UNKNOWN_TOOL',
              message: `Unknown tool: ${name}. Available tools: ${Object.keys(TOOL_PATHS).join(', ')}`,
            },
            null,
            2,
          ),
        },
      ],
    };
  }

  const validation = validateToolArguments(name, args);
  if (!validation.ok) {
    return {
      isError: true,
      content: [
        {
          type: 'text',
          text: JSON.stringify(
            {
              error: 'INVALID_PARAMETERS',
              message: 'Tool arguments failed client-side validation. No API quota or payment was consumed.',
              details: validation.details,
            },
            null,
            2,
          ),
        },
      ],
    };
  }

  const result = await callPolyEdgeApi(endpointPath, name === 'polyedge_sample' ? {} : args);

  return {
    isError: !result.ok,
    content: [
      {
        type: 'text',
        text: JSON.stringify(result, null, 2),
      },
    ],
  };
});

const transport = new StdioServerTransport();
await server.connect(transport);
