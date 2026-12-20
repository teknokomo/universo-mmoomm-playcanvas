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
const MAX_OPERATION_AMOUNT_TEXT_LENGTH = 128
const MAX_OPERATION_AMOUNT_EXPONENT = 128
const MAX_SAFE_DECIMAL_COEFFICIENT = BigInt(Number.MAX_SAFE_INTEGER)
// Must match the canonical Operation.TotalPrice scale in generator/data.ts.
const MARKET_TOTAL_PRICE_SCALE = 3

const normalizeDecimal = (coefficient, scale) => {
  let normalizedCoefficient = coefficient
  let normalizedScale = scale
  while (normalizedScale > 0 && normalizedCoefficient % 10n === 0n) {
    normalizedCoefficient /= 10n
    normalizedScale -= 1
  }
  return { coefficient: normalizedCoefficient, scale: normalizedScale }
}

const parseExactDecimal = (raw) => {
  if (!raw || raw.length > MAX_OPERATION_AMOUNT_TEXT_LENGTH) return null
  const match = raw.match(/^([+-]?)(\d*)(?:\.(\d*))?(?:e([+-]?\d+))?$/iu)
  const integerDigits = match?.[2] ?? ''
  const fractionalDigits = match?.[3] ?? ''
  const exponent = Number(match?.[4] ?? '0')
  if (
    !match ||
    (!integerDigits && !fractionalDigits) ||
    !Number.isSafeInteger(exponent) ||
    Math.abs(exponent) > MAX_OPERATION_AMOUNT_EXPONENT
  ) {
    return null
  }

  let coefficient = BigInt(`${match[1] === '-' ? '-' : ''}${integerDigits || '0'}${fractionalDigits}`)
  let scale = fractionalDigits.length - exponent
  if (scale < 0) {
    coefficient *= 10n ** BigInt(-scale)
    scale = 0
  }
  return normalizeDecimal(coefficient, scale)
}

const parseServerStampedAmount = (value, fieldName) => {
  const raw = typeof value === 'number' && Number.isFinite(value) ? String(value) : typeof value === 'string' ? value.trim() : ''
  const decimal = parseExactDecimal(raw)
  const numeric = Number(raw)
  const roundTripDecimal = Number.isFinite(numeric) ? parseExactDecimal(String(numeric)) : null
  if (
    !decimal ||
    !Number.isFinite(numeric) ||
    (decimal.coefficient !== 0n && numeric === 0) ||
    decimal.coefficient < -MAX_SAFE_DECIMAL_COEFFICIENT ||
    decimal.coefficient > MAX_SAFE_DECIMAL_COEFFICIENT ||
    !roundTripDecimal ||
    decimal.coefficient !== roundTripDecimal.coefficient ||
    decimal.scale !== roundTripDecimal.scale
  ) {
    throw new Error(`Economy operation has an invalid server-stamped ${fieldName}`)
  }
  return { ...decimal, numeric }
}

const roundDecimalToScale = (decimal, targetScale) => {
  const scaleDelta = targetScale - decimal.scale
  if (scaleDelta >= 0) {
    return normalizeDecimal(decimal.coefficient * 10n ** BigInt(scaleDelta), targetScale)
  }

  const divisor = 10n ** BigInt(-scaleDelta)
  let roundedCoefficient = decimal.coefficient / divisor
  const remainder = decimal.coefficient % divisor
  const remainderMagnitude = remainder < 0n ? -remainder : remainder
  if (remainderMagnitude * 2n >= divisor) roundedCoefficient += decimal.coefficient < 0n ? -1n : 1n
  return normalizeDecimal(roundedCoefficient, targetScale)
}

const marketTotalMatches = (quantity, unitPrice, totalPrice) => {
  const exactProduct = normalizeDecimal(quantity.coefficient * unitPrice.coefficient, quantity.scale + unitPrice.scale)
  const expectedTotal = roundDecimalToScale(exactProduct, MARKET_TOTAL_PRICE_SCALE)
  const actualTotal = roundDecimalToScale(totalPrice, MARKET_TOTAL_PRICE_SCALE)
  return expectedTotal.coefficient === actualTotal.coefficient && expectedTotal.scale === actualTotal.scale
}

const resolveMarketOperationKind = (operationKind, nomenclatureCode, quantity, unitPrice, totalPrice) => {
  if (operationKind === 'StarterGrant') {
    if (!(quantity.numeric > 0) || unitPrice.numeric !== 0 || !(totalPrice.numeric > 0)) {
      throw new Error('Starter grant operation has invalid server-stamped amounts')
    }
    return 'starterGrant'
  }

  if (operationKind !== 'Sell' && operationKind !== 'Buy') {
    throw new Error('Economy operation has an unsupported server-stamped OperationKind')
  }
  if (!(quantity.numeric > 0) || !(unitPrice.numeric > 0) || !(totalPrice.numeric > 0)) {
    throw new Error('Economy operation has invalid server-stamped market amounts')
  }
  if (totalPrice.scale > MARKET_TOTAL_PRICE_SCALE) {
    throw new Error('Economy operation TotalPrice exceeds its canonical scale')
  }
  if (
    (operationKind === 'Sell' && nomenclatureCode !== SELL_NOMENCLATURE_CODE) ||
    (operationKind === 'Buy' && nomenclatureCode === SELL_NOMENCLATURE_CODE)
  ) {
    throw new Error('Economy operation kind does not match its server-stamped nomenclature')
  }
  if (!marketTotalMatches(quantity, unitPrice, totalPrice)) {
    throw new Error('Economy operation TotalPrice does not match its server-stamped quantity and unit price')
  }
  return operationKind === 'Sell' ? 'sell' : 'buy'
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

    const quantityAmount = parseServerStampedAmount(operation.Quantity, 'Quantity')
    const unitPriceAmount = parseServerStampedAmount(operation.UnitPrice, 'UnitPrice')
    const totalPriceAmount = parseServerStampedAmount(operation.TotalPrice, 'TotalPrice')
    const quantity = quantityAmount.numeric
    const unitPrice = unitPriceAmount.numeric
    const totalPrice = totalPriceAmount.numeric
    const occurredAt = readOccurredAt(operation, 'OccurredAt') ?? new Date().toISOString()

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

    // OperationKind is server-stamped by the economy service. This explicit
    // discriminator prevents a tiny nonzero price from becoming a grant after
    // numeric conversion and keeps the ledger side bound to the policy intent.
    const kind = resolveMarketOperationKind(operationKind, nomenclatureCode, quantityAmount, unitPriceAmount, totalPriceAmount)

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
