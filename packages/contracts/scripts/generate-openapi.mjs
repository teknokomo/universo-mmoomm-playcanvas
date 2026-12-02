import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import process from 'node:process'
import { z } from 'zod'
import {
  economyMineRequestSchema,
  economyMineResponseSchema,
  economyMiningStateSchema,
  economySummarySchema,
  economyTradeRequestSchema,
  economyTradeResponseSchema
} from '../dist/esm/economy/economyRuntime.js'

const packageRoot = process.cwd()
const outputRoot = path.join(packageRoot, 'dist', 'openapi')
const component = (schema) => z.toJSONSchema(schema, { target: 'draft-2020-12' })

const components = {
  EconomyTradeRequest: component(economyTradeRequestSchema),
  EconomyTradeResponse: component(economyTradeResponseSchema),
  EconomySummary: component(economySummarySchema),
  EconomyMineRequest: component(economyMineRequestSchema),
  EconomyMineResponse: component(economyMineResponseSchema),
  EconomyMiningState: component(economyMiningStateSchema)
}

const openapi = {
  openapi: '3.1.0',
  info: {
    title: 'Universo MMOOMM Economy and Mining Runtime API',
    version: '0.1.0'
  },
  paths: {
    '/runtime/economy/summary': {
      get: {
        operationId: 'getEconomySummary',
        responses: {
          200: {
            description: 'Current wallet, cargo, market and operation state',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/EconomySummary' } } }
          }
        }
      }
    },
    '/runtime/economy/trade': {
      post: {
        operationId: 'tradeEconomyItem',
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/EconomyTradeRequest' } } }
        },
        responses: {
          200: {
            description: 'Trade result',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/EconomyTradeResponse' } } }
          }
        }
      }
    },
    '/runtime/economy/mining/state': {
      get: {
        operationId: 'getMiningState',
        responses: {
          200: {
            description: 'Asteroid belt and mining constants',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/EconomyMiningState' } } }
          }
        }
      }
    },
    '/runtime/economy/mining/fire': {
      post: {
        operationId: 'fireMiningTarget',
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/EconomyMineRequest' } } }
        },
        responses: {
          200: {
            description: 'Mining result',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/EconomyMineResponse' } } }
          }
        }
      }
    }
  },
  components: {
    schemas: Object.fromEntries(Object.entries(components).map(([name, schema]) => [name, schema]))
  }
}

await mkdir(outputRoot, { recursive: true })
await writeFile(path.join(outputRoot, 'mmoomm-economy.json'), `${JSON.stringify(openapi, null, 2)}\n`)
const packageManifest = JSON.parse(await readFile(path.join(packageRoot, 'package.json'), 'utf8'))
if (packageManifest.version !== openapi.info.version) {
  throw new Error('OpenAPI document version must match the product contracts package version')
}
