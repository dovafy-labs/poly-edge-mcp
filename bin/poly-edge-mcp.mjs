#!/usr/bin/env node
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';
import { callPolyEdgeApi } from '../src/client.mjs';

const server = new Server(
  { name: 'poly-edge-mcp', version: '1.1.0' },
  { capabilities: { tools: {} } },
);

const TOOLS = [
  {
    name: 'polyedge_sample',
    description: 'Fetch a free live cached preview of Polymarket arbitrage and orderbook depth.',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'polyedge_markets_search',
    description:
      'Search active Polymarket markets by keyword or category to resolve slugs, conditionIds, and Yes/No CLOB tokenIds.',
    inputSchema: {
      type: 'object',
      required: ['query'],
      properties: {
        query: { type: 'string', description: 'Search keyword (e.g., bitcoin, fed, tariff, ethereum).' },
        category: {
          type: 'string',
          enum: ['crypto', 'macro', 'politics', 'sports'],
          description: 'Optional event category filter.',
        },
        limit: { type: 'integer', description: 'Max active markets to return (1-50, default 15).' },
      },
    },
  },
  {
    name: 'polyedge_arbitrage_scan',
    description:
      'Scan top 100 active Polymarket NegRisk and binary events for real orderbook complete-set arbitrage opportunities with APR.',
    inputSchema: {
      type: 'object',
      properties: {
        minEdgeBps: { type: 'number', description: 'Minimum net edge in basis points (default 20).' },
        sizeUsd: { type: 'number', description: 'Target USD deployment size (default 250).' },
        limit: { type: 'integer', description: 'Max opportunities to return (1-50, default 20).' },
        category: {
          type: 'string',
          enum: ['crypto', 'macro', 'politics', 'sports'],
          description: 'Optional event category filter.',
        },
      },
    },
  },
  {
    name: 'polyedge_market_depth',
    description:
      'Walk a live Polymarket CLOB orderbook to calculate exact VWAP, slippage bps, 2%/5% depth, and size ladder.',
    inputSchema: {
      type: 'object',
      properties: {
        tokenId: { type: 'string', description: 'Polymarket CLOB token ID.' },
        conditionId: { type: 'string', description: 'Polymarket market conditionId (0x...).' },
        slug: { type: 'string', description: 'Polymarket market or event slug.' },
        outcome: { type: 'string', enum: ['yes', 'no'], description: 'Outcome side (default yes).' },
        side: { type: 'string', enum: ['buy', 'sell'], description: 'Order side (default buy).' },
        sizeUsd: { type: 'number', description: 'Target notional size in USD (default 1000).' },
      },
    },
  },
  {
    name: 'polyedge_market_depth_batch',
    description:
      'Batch walk up to 10 Polymarket CLOB orderbooks in a single call to calculate exact VWAP, slippage bps, and risk flags.',
    inputSchema: {
      type: 'object',
      required: ['tokenIds'],
      properties: {
        tokenIds: {
          oneOf: [
            { type: 'string', description: 'Comma-separated list of 1 to 10 Polymarket CLOB token IDs.' },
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
        side: { type: 'string', enum: ['buy', 'sell'], description: 'Order side (default buy).' },
        sizeUsd: { type: 'number', description: 'Target notional size in USD per token (default 1000).' },
      },
    },
  },
  {
    name: 'polyedge_markets_compare',
    description:
      'Compare aligned Polymarket and Kalshi events with Kalshi parabolic fees, real Kalshi orderbook depth, and executable net spread.',
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Optional topic filter (e.g., fed, bitcoin, tariff).' },
        limit: { type: 'integer', description: 'Max matched pairs (1-50, default 15).' },
        minConfidence: { type: 'number', description: 'Min match confidence 0.2-1.0 (default 0.42).' },
      },
    },
  },
];

server.setRequestHandler(ListToolsRequestSchema, async () => ({ tools: TOOLS }));

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args = {} } = request.params;

  let result;
  if (name === 'polyedge_sample') {
    result = await callPolyEdgeApi('/v1/sample');
  } else if (name === 'polyedge_markets_search') {
    result = await callPolyEdgeApi('/v1/markets/search', args);
  } else if (name === 'polyedge_arbitrage_scan') {
    result = await callPolyEdgeApi('/v1/arbitrage/scan', args);
  } else if (name === 'polyedge_market_depth') {
    result = await callPolyEdgeApi('/v1/market/depth', args);
  } else if (name === 'polyedge_market_depth_batch') {
    result = await callPolyEdgeApi('/v1/market/depth/batch', args);
  } else if (name === 'polyedge_markets_compare') {
    result = await callPolyEdgeApi('/v1/markets/compare', args);
  } else {
    return {
      isError: true,
      content: [{ type: 'text', text: `Unknown tool: ${name}` }],
    };
  }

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
