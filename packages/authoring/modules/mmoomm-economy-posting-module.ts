import { ExtensionModule, OnEvent } from '@teknokomo/platformo-react-contracts/extension-sdk'

// Economy constants are baked as DEFENSIVE FALLBACKS only. The authoritative
// amounts come from server-stamped Operation row fields — the economy service
// resolves them from the EconomyConstants set (_app_constants) at trade time
// (UnitPrice per unit, TotalPrice = positive monetary magnitude, Quantity) —
// so re-publishing the constants changes service prices AND ledger amounts in
// lockstep without touching this module source.
const CURRENCY_CODE = 'CR'
const SELL_NOMENCLATURE_CODE = 'ORE'
const WALLET_LEDGER_CODE = 'WalletLedger'
const INVENTORY_LEDGER_CODE = 'InventoryLedger'

const toNumber = (value, fallback = 0) => {
  const numeric = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(numeric) ? numeric : fallback
}

const readText = (record, ...keys) => {
  if (!record || typeof record !== 'object') {
    return null
  }

  for (const key of keys) {
    const value = record[key]
    if (typeof value === 'string' && value.trim().length > 0) {
      return value.trim()
    }
  }

  return null
}

// DATE columns reach the module as pg Date instances (or ISO strings), so the
// OccurredAt fact accepts both shapes and normalizes to an ISO string.
const readOccurredAt = (record, ...keys) => {
  if (!record || typeof record !== 'object') {
    return null
  }

  for (const key of keys) {
    const value = record[key]
    if (value instanceof Date && !Number.isNaN(value.getTime())) {
      return value.toISOString()
    }
    if (typeof value === 'string' && value.trim().length > 0) {
      return value.trim()
    }
  }

  return null
}

export default class MmoommEconomyPostingModule extends ExtensionModule {
  // TZ FR-015: composes WalletLedger + InventoryLedger movements for the
  // StarterGrant / Sell / Buy operations of the MMOOMM economy MVP.
  @OnEvent('beforePost')
  async buildEconomyMovements(payload) {
    const row =
      payload && typeof payload === 'object' && payload.previousRow && typeof payload.previousRow === 'object' ? payload.previousRow : null
    const rowId = row && typeof row.id === 'string' ? row.id : ''
    const entityCodename = typeof payload?.entityCodename === 'string' && payload.entityCodename ? payload.entityCodename : 'Operation'

    // The raw previousRow is keyed by physical cmp_<fieldId> columns, which a
    // module cannot resolve safely: metadata.getByCodename('component', ...) is
    // schema-scoped and ambiguous when several entities share a codename
    // (Quantity/OccurredAt exist on Operation and on the ledger registers).
    // The Record API returns the same row keyed by component CODENAMES with
    // NUMBER coercion applied, so it is the authoritative field surface here.
    // Fail closed (Thermos P1): a Record API failure must never degrade into
    // movements composed from empty defaults — rethrowing rolls the whole
    // posting transaction back instead of committing financially incorrect
    // facts. The station read stays lenient (Station is optional on the
    // entity and only feeds a display dimension).
    let operation = {}
    try {
      operation = (await this.ctx.records.get(entityCodename, rowId)) ?? {}
    } catch (error) {
      throw error ?? new Error('Economy operation record could not be read')
    }

    const walletRefId = readText(operation, 'Wallet')
    const nomenclatureRefId = readText(operation, 'Nomenclature')
    const stationRefId = readText(operation, 'Station')
    const operationTypeRefId = readText(operation, 'OperationType')
    const quantity = toNumber(operation.Quantity, 0)
    const unitPrice = toNumber(operation.UnitPrice, 0)
    // Normalized early: the Mine branch (declared below) validates the
    // zero-price contract before the fail-closed stamps section runs.
    const totalPrice = toNumber(operation.TotalPrice, 0)
    const occurredAt = readOccurredAt(operation, 'OccurredAt') ?? new Date().toISOString()

    // Every operation kind, including Mine, must originate from the economy
    // service. Missing fields must not collapse to zero-valued server stamps.
    if (operation.TotalPrice === undefined || operation.TotalPrice === null || operation.TotalPrice === '') {
      throw new Error('Economy operation is missing the server-stamped TotalPrice')
    }
    if (operation.Quantity === undefined || operation.Quantity === null || operation.Quantity === '') {
      throw new Error('Economy operation is missing the server-stamped Quantity')
    }
    if (operation.UnitPrice === undefined || operation.UnitPrice === null || operation.UnitPrice === '') {
      throw new Error('Economy operation is missing the server-stamped UnitPrice')
    }

    let wallet = null
    if (walletRefId) {
      try {
        wallet = await this.ctx.records.get('Wallet', walletRefId)
      } catch (error) {
        throw error ?? new Error('Economy wallet record could not be read')
      }
    }
    let nomenclature = null
    if (nomenclatureRefId) {
      try {
        nomenclature = await this.ctx.records.get('Nomenclature', nomenclatureRefId)
      } catch (error) {
        throw error ?? new Error('Economy nomenclature record could not be read')
      }
    }
    let station = null
    if (stationRefId) {
      try {
        station = await this.ctx.records.get('FlightStation', stationRefId)
      } catch {
        station = null
      }
    }

    // D6: Wallet.OwnerKey = the operation creator, so _upl_created_by is a safe
    // fallback that always matches the projection WalletKey filter (ctx.userId).
    const ownerKey = readText(wallet, 'OwnerKey') ?? readText(row, '_upl_created_by') ?? ''
    const currency = readText(wallet, 'Currency') ?? CURRENCY_CODE
    const nomenclatureCode = readText(nomenclature, 'Code') ?? ''
    // FlightStation exposes no readable Code component, so the station
    // dimension records the resolved Code when present, otherwise the REF id
    // (the economy summary resolves station identity server-side).
    const stationCode = station ? readText(station, 'Code') ?? stationRefId : stationRefId
    const operationKind = readText(operation, 'OperationKind')
    const asteroidCode = readText(operation, 'AsteroidCode')

    // Mission rewards are server-authored positive wallet movements. They do
    // not change inventory and must carry no quantity or client-derived price.
    if (operationKind === 'MissionReward') {
      if (quantity !== 0 || unitPrice !== 0 || !(totalPrice > 0) || !operationTypeRefId || !ownerKey) {
        throw new Error('Mission reward operation is missing valid server-stamped fields')
      }
      return {
        movements: [
          {
            ledgerCodename: WALLET_LEDGER_CODE,
            facts: [
              {
                data: {
                  WalletKey: ownerKey,
                  Currency: currency,
                  OperationType: operationTypeRefId,
                  Amount: totalPrice,
                  OccurredAt: occurredAt,
                  SourceObjectId: entityCodename,
                  SourceRowId: rowId,
                  SourceLineId: 'mmoomm-mission-reward-wallet'
                }
              }
            ]
          }
        ]
      }
    }

    // TZ §10.2: the server-stamped OperationKind is the primary
    // discriminator. Mine posts an InventoryLedger-ONLY movement group
    // (TZ FR-012: the wallet is untouched — mining is neither a purchase
    // nor a sale) and fails closed unless every server-stamped field is
    // consistent: Quantity > 0, zero prices, an AsteroidCode, the ORE
    // nomenclature, and a resolvable station dimension (never null).
    if (operationKind === 'Mine') {
      if (!(quantity > 0)) {
        throw new Error('Mine operation has a non-positive server-stamped Quantity')
      }
      if (unitPrice !== 0 || totalPrice !== 0) {
        throw new Error('Mine operation must post at zero price')
      }
      if (!asteroidCode) {
        throw new Error('Mine operation is missing the server-stamped AsteroidCode')
      }
      if (nomenclatureCode !== SELL_NOMENCLATURE_CODE) {
        throw new Error('Mine operation must target the ORE nomenclature')
      }
      if (!stationCode) {
        throw new Error('Mine operation could not resolve a station for the inventory dimension')
      }
      return {
        movements: [
          {
            ledgerCodename: INVENTORY_LEDGER_CODE,
            facts: [
              {
                data: {
                  OwnerKey: ownerKey,
                  StationCode: stationCode,
                  NomenclatureCode: nomenclatureCode,
                  Quantity: quantity,
                  Cost: 0,
                  OccurredAt: occurredAt,
                  SourceObjectId: entityCodename,
                  SourceRowId: rowId,
                  SourceLineId: 'mmoomm-economy-inventory'
                }
              }
            ]
          }
        ]
      }
    }

    // The OperationType enumeration value codename is not readable through the
    // Record API (enumeration values carry no components), so the semantic kind
    // is derived from server-authoritative row fields: UnitPrice === 0 marks the
    // once-only StarterGrant (posted at zero price by the economy service);
    // otherwise the market side mirrors runtimeEconomySupport MARKET_SIDE_CONFIGS
    // (ORE -> sell, FUEL -> buy). The ledger OperationType dimension carries the
    // enumeration value id passthrough for server-side label resolution.
    // TZ §10.3: rows authored before the OperationKind field keep this
    // heuristic; new StarterGrant/Sell/Buy/Mine rows are stamped server-side.
    const kind = unitPrice === 0 ? 'starterGrant' : nomenclatureCode === SELL_NOMENCLATURE_CODE ? 'sell' : 'buy'

    // TotalPrice is stamped by the economy service from the EconomyConstants
    // set: the positive monetary magnitude of the operation (trades: quantity
    // x server-resolved unit price; StarterGrant: StartingBalance).
    // (totalPrice was normalized early above — the Mine branch uses it too.)

    const walletAmount = kind === 'buy' ? -totalPrice : totalPrice
    const inventoryQuantity = kind === 'starterGrant' ? quantity : kind === 'sell' ? -quantity : quantity
    const inventoryCost = kind === 'starterGrant' ? 0 : totalPrice

    return {
      movements: [
        {
          ledgerCodename: WALLET_LEDGER_CODE,
          facts: [
            {
              data: {
                WalletKey: ownerKey,
                Currency: currency,
                OperationType: operationTypeRefId,
                Amount: walletAmount,
                OccurredAt: occurredAt,
                SourceObjectId: entityCodename,
                SourceRowId: rowId,
                SourceLineId: 'mmoomm-economy-wallet'
              }
            }
          ]
        },
        {
          ledgerCodename: INVENTORY_LEDGER_CODE,
          facts: [
            {
              data: {
                OwnerKey: ownerKey,
                StationCode: stationCode ?? null,
                NomenclatureCode: nomenclatureCode,
                Quantity: inventoryQuantity,
                Cost: inventoryCost,
                OccurredAt: occurredAt,
                SourceObjectId: entityCodename,
                SourceRowId: rowId,
                SourceLineId: 'mmoomm-economy-inventory'
              }
            }
          ]
        }
      ]
    }
  }
}
