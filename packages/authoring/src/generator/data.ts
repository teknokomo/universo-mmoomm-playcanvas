import { MMOOMM_DOMAIN_DATA } from './domainData.js'
import { localizedInput } from './localizedInput.js'
export {
  FLIGHT_WORLD_CODE,
  FLIGHT_GATE_CODE,
  FLIGHT_SHIP_CODE,
  FLIGHT_GATE_TRANSFER_CODE,
  PRODUCTION_CATALOG_CODE,
  PRODUCTION_FACILITY_CODE,
  PRODUCTION_STATE_CODE,
  MISSION_CATALOG_CODE,
  PLAYER_MISSION_CODE,
  MISSION_JOURNAL_ENTRY_CODE,
  PRODUCTION_CATALOG_ROW_CODE,
  PRODUCTION_CATALOG_JSON_MAX_LENGTH,
  MISSION_CATALOG_JSON_MAX_LENGTH,
  PRODUCTION_RECIPE_CATALOG_JSON,
  PRODUCTION_STARTER_INVENTORY_JSON
} from './domainData.js'
export { localizedInput } from './localizedInput.js'
export type { MmoommLocalizedText } from './localizedInput.js'
export const STABLE_TIMESTAMP = '1970-01-01T00:00:00.000Z'

export const SPACE_SECTION_CODENAME = 'FlightWorld'
export const VISUAL_LINKUP_LAB_SECTION_CODENAME = 'VisualLinkupLab'
export const WELCOME_SECTION_CODENAME = 'WelcomePage'
export const APP_RUNTIME_TIMEOUT = 180_000

// Economy values are also baked into the posting module as defensive fallbacks.
// Keep the product definition and packages/authoring/modules source in lockstep.
export const NOMENCLATURE_CODE = 'Nomenclature'
export const WALLET_CODE = 'Wallet'
export const OPERATION_CODE = 'Operation'
export const OPERATION_TYPE_ENUM = 'OperationType'
export const UNIT_ENUM = 'Unit'
export const ECONOMY_CONSTANTS_CODE = 'EconomyConstants'
export const WALLET_LEDGER_CODE = 'WalletLedger'
export const INVENTORY_LEDGER_CODE = 'InventoryLedger'
export const ECONOMY_POSTING_MODULE_CODE = 'mmoomm-economy-posting-module'
export const ECONOMY_POSTING_MODULE_NAME = {
  en: 'Mmoomm Economy Posting Module',
  ru: 'Модуль проведения операций экономики MMOOMM'
} as const

export const ASTEROID_CODE = 'Asteroid'
export const ASTEROID_STATUS_ENUM = 'AsteroidStatus'
export const MINING_CONSTANTS_CODE = 'MiningConstants'
export const MINING_RADIUS_METERS = 80
export const MINING_COOLDOWN_MS = 350
export const CHUNKS_PER_HIT_MIN = 1
export const CHUNKS_PER_HIT_MAX = 3
export const CHUNK_MASS_MIN_KG = 0.8
export const CHUNK_MASS_MAX_KG = 3.2
export const CHUNK_MASS_SKEW = 1.6
export const CHUNK_VISUAL_LIFETIME_MS = 900
export const MINING_STATE_POLL_MS = 2000

export const CURRENCY_CODE = 'CR'
export const STARTING_BALANCE = 1000
export const STARTING_ORE_KG = 10
export const ORE_PRICE_PER_KG = 10
export const FUEL_PRICE_PER_LITER = 5
export const MAX_CARGO_MASS_KG = 100
export const MARKET_RADIUS_METERS = 80

export const localizedText = (en: string, ru: string, primary: 'en' | 'ru' = 'en') => ({
  _schema: '1',
  locales: {
    en: { content: en, version: 1, isActive: true, createdAt: STABLE_TIMESTAMP, updatedAt: STABLE_TIMESTAMP },
    ru: { content: ru, version: 1, isActive: true, createdAt: STABLE_TIMESTAMP, updatedAt: STABLE_TIMESTAMP }
  },
  _primary: primary
})

export const MMOOMM_PLATFORM_COMPATIBILITY = {
  platformRevision: '62cc34c4315a8fc9283ce4dc67539a8daa1ffeb2',
  editor: 'v2.30.4',
  // Baseline profile. A Platformo host injects its current revision and lock
  // fingerprint when preparing an integration plan.
  editorBuildLockHash: 'sha256:fd1a6bb914290a43198473b94f1ec0f01e59bd6a5a116898320491023bfe1f0c',
  runtimeEngine: '2.21.4',
  colyseusProtocol: 2
} as const

export const MMOOMM_AUTHORING_PROJECT = {
  codename: 'mmoomm_authoring',
  name: localizedInput('MMOOMM Authoring', 'MMOOMM Authoring'),
  manifestFile: 'packages/authoring/projects/mmoomm-authoring/manifest.json',
  defaultSceneCodename: 'main-scene'
} as const

export const MMOOMM_VISUAL_LINKUP_LAB_PROJECT = {
  codename: 'mmoomm_visual_linkup_lab',
  name: localizedInput('MMOOMM Visual Linkup Lab', 'MMOOMM Visual Linkup Lab'),
  manifestFile: 'packages/authoring/projects/visual-linkup-lab/manifest.json',
  defaultSceneCodename: 'main-scene'
} as const

/** Runtime module files are canonical source assets, not generated wrappers. */
export const MMOOMM_RUNTIME_MODULES = [
  {
    codename: 'flight-math',
    name: localizedInput('Flight Math', 'Математика полёта'),
    role: 'library',
    scope: 'general',
    capabilities: [],
    file: 'packages/authoring/projects/mmoomm-authoring/scripts/libraries/flight-math.ts'
  },
  {
    codename: 'fixed-tick-flight-runtime',
    name: localizedInput('Fixed Tick Flight Runtime', 'Runtime полёта с фиксированным шагом'),
    role: 'module',
    scope: 'metahub',
    capabilities: ['metadata.read', 'records.read'],
    file: 'packages/authoring/modules/fixed-tick-flight-runtime.ts'
  },
  {
    codename: ECONOMY_POSTING_MODULE_CODE,
    name: ECONOMY_POSTING_MODULE_NAME,
    role: 'module',
    scope: 'metahub',
    capabilities: ['lifecycle', 'metadata.read', 'records.read'],
    file: 'packages/authoring/modules/mmoomm-economy-posting-module.ts'
  }
] as const

export const MMOOMM_GENERATOR_DEFINITION = {
  metahub: {
    name: localizedInput('Universo MMOOMM', 'Universo MMOOMM'),
    description: localizedInput(
      'Browser-authored MMOOMM metahub with PlayCanvas Editor authoring data and Colyseus runtime.',
      'Созданный через браузер метахаб MMOOMM с данными PlayCanvas Editor и runtime Colyseus.'
    ),
    codename: 'UniversoMmoomm',
    template: 'playcanvas'
  },
  packages: [
    {
      label: 'PlayCanvas Editor',
      packageName: '@universo-react/playcanvas-editor-frontend',
      version: '0.1.0',
      target: null,
      upstreamVersion: '2.30.4'
    },
    {
      label: 'PlayCanvas Engine',
      packageName: '@universo-react/playcanvas-engine',
      version: '0.1.0',
      target: 'client',
      upstreamVersion: '2.21.4'
    },
    {
      label: 'Colyseus Client',
      packageName: '@universo-react/colyseus-client',
      version: '0.1.0',
      target: 'client',
      upstreamVersion: '0.17.43'
    },
    {
      label: 'Colyseus Server',
      packageName: '@universo-react/colyseus-server',
      version: '0.1.0',
      target: 'server',
      upstreamVersion: '0.17.50'
    }
  ],
  projects: [MMOOMM_AUTHORING_PROJECT, MMOOMM_VISUAL_LINKUP_LAB_PROJECT],
  runtimeModules: MMOOMM_RUNTIME_MODULES,
  defaultProjectCodename: MMOOMM_AUTHORING_PROJECT.codename,
  objectCollections: [
    { codename: SPACE_SECTION_CODENAME, name: localizedInput('Space', 'Космос'), showInMenu: true, menuIcon: 'apps' },
    {
      codename: VISUAL_LINKUP_LAB_SECTION_CODENAME,
      name: localizedInput('Visual Linkup Lab', 'Визуальная лаборатория'),
      showInMenu: true,
      menuIcon: 'analytics'
    },
    { codename: 'FlightStation', name: localizedInput('Flight Station', 'Станция') }
  ],
  domainData: MMOOMM_DOMAIN_DATA,
  movementCommands: {
    name: localizedInput('Movement Commands', 'Команды движения'),
    codename: 'MovementCommands',
    values: [
      { codename: 'MoveToPoint', name: localizedInput('Move to point', 'Перейти в точку'), isDefault: true },
      { codename: 'MoveToObject', name: localizedInput('Move to object', 'Перейти к объекту'), isDefault: false },
      { codename: 'Stop', name: localizedInput('Stop', 'Остановиться'), isDefault: false }
    ]
  },
  simulationConstants: {
    name: localizedInput('Flight Simulation Constants', 'Константы симуляции полёта'),
    codename: 'FlightSimulationConstants',
    values: [
      { codename: 'CruiseSpeedMetersPerSecond', name: localizedInput('Cruise speed, m/s', 'Скорость, м/с'), value: 36 },
      {
        codename: 'AccelerationMetersPerSecond2',
        name: localizedInput('Acceleration, m/s2', 'Ускорение, м/с2'),
        value: 48
      },
      {
        codename: 'DecelerationMetersPerSecond2',
        name: localizedInput('Deceleration, m/s2', 'Замедление, м/с2'),
        value: 48
      },
      { codename: 'ArrivalRadiusMeters', name: localizedInput('Arrival radius, m', 'Радиус прибытия, м'), value: 0.5 }
    ]
  },
  welcomePage: {
    codename: WELCOME_SECTION_CODENAME,
    name: localizedInput('Welcome', 'Добро пожаловать'),
    text: 'Welcome to Universo MMOOMM'
  },
  economy: {
    enumerations: [
      {
        name: localizedInput('Operation Type', 'Тип операции'),
        codename: OPERATION_TYPE_ENUM,
        values: [
          { codename: 'StarterGrant', name: localizedInput('Starter grant', 'Стартовый грант'), isDefault: true },
          { codename: 'MissionReward', name: localizedInput('Mission reward', 'Награда за миссию'), isDefault: false },
          { codename: 'Sell', name: localizedInput('Sell', 'Продажа'), isDefault: false },
          { codename: 'Buy', name: localizedInput('Buy', 'Покупка'), isDefault: false },
          { codename: 'Mine', name: localizedInput('Mine', 'Добыча'), isDefault: false },
          { codename: 'Fee', name: localizedInput('Fee', 'Комиссия'), isDefault: false }
        ]
      },
      {
        name: localizedInput('Unit', 'Единица измерения'),
        codename: UNIT_ENUM,
        values: [
          { codename: 'Kg', name: localizedInput('Kilogram', 'Килограмм'), isDefault: true },
          { codename: 'Liter', name: localizedInput('Liter', 'Литр'), isDefault: false },
          { codename: 'Unit', name: localizedInput('Unit', 'Штука'), isDefault: false },
          { codename: 'M3', name: localizedInput('Cubic meter', 'Кубический метр'), isDefault: false }
        ]
      }
    ],
    constants: {
      name: localizedInput('Economy Constants', 'Константы экономики'),
      codename: ECONOMY_CONSTANTS_CODE,
      values: [
        { codename: 'CurrencyCode', name: localizedInput('Currency code', 'Код валюты'), value: CURRENCY_CODE, dataType: 'String' },
        { codename: 'StartingBalance', name: localizedInput('Starting balance', 'Стартовый баланс'), value: STARTING_BALANCE },
        { codename: 'StartingOreKg', name: localizedInput('Starting ore, kg', 'Стартовая руда, кг'), value: STARTING_ORE_KG },
        { codename: 'OrePricePerKg', name: localizedInput('Ore price per kg', 'Цена руды за кг'), value: ORE_PRICE_PER_KG },
        {
          codename: 'FuelPricePerLiter',
          name: localizedInput('Fuel price per liter', 'Цена топлива за литр'),
          value: FUEL_PRICE_PER_LITER
        },
        { codename: 'MaxCargoMassKg', name: localizedInput('Max cargo mass, kg', 'Макс. масса груза, кг'), value: MAX_CARGO_MASS_KG },
        { codename: 'MarketRadiusMeters', name: localizedInput('Market radius, m', 'Радиус рынка, м'), value: MARKET_RADIUS_METERS }
      ]
    },
    objects: [
      {
        codename: NOMENCLATURE_CODE,
        name: localizedInput(NOMENCLATURE_CODE, 'Номенклатура'),
        components: [
          { codename: 'Code', dataType: 'STRING', required: true },
          { codename: 'Name', dataType: 'STRING' },
          { codename: 'Unit', dataType: 'REF', ref: { kind: 'enumeration', codename: UNIT_ENUM } },
          { codename: 'MassPerUnit', dataType: 'NUMBER', required: true, scale: 3 },
          { codename: 'VolumePerUnit', dataType: 'NUMBER', scale: 6 },
          { codename: 'BasePrice', dataType: 'NUMBER', required: true },
          { codename: 'Status', dataType: 'STRING' }
        ]
      },
      {
        codename: WALLET_CODE,
        name: localizedInput(WALLET_CODE, 'Кошелёк'),
        recordAccess: { mode: 'ownerOnly', ownerColumnName: '_upl_created_by' },
        components: [
          { codename: 'OwnerKey', dataType: 'STRING', required: true },
          { codename: 'Currency', dataType: 'STRING', required: true },
          { codename: 'Status', dataType: 'STRING' }
        ]
      },
      {
        codename: OPERATION_CODE,
        name: localizedInput(OPERATION_CODE, 'Операция'),
        recordAccess: { mode: 'ownerOnly', ownerColumnName: '_upl_created_by' },
        components: [
          { codename: 'OperationType', dataType: 'REF', required: true, ref: { kind: 'enumeration', codename: OPERATION_TYPE_ENUM } },
          { codename: 'Wallet', dataType: 'REF', required: true, ref: { kind: 'object', codename: WALLET_CODE } },
          { codename: 'Station', dataType: 'REF', ref: { kind: 'object', codename: 'FlightStation' } },
          { codename: 'Nomenclature', dataType: 'REF', ref: { kind: 'object', codename: NOMENCLATURE_CODE } },
          { codename: 'Quantity', dataType: 'NUMBER', required: true, scale: 3, serverOwned: true },
          { codename: 'UnitPrice', dataType: 'NUMBER', required: true, serverOwned: true },
          { codename: 'TotalPrice', dataType: 'NUMBER', required: true, scale: 3, serverOwned: true },
          { codename: 'OccurredAt', dataType: 'DATE', required: true },
          { codename: 'Status', dataType: 'STRING' },
          { codename: 'OperationKind', dataType: 'STRING', serverOwned: true },
          { codename: 'AsteroidCode', dataType: 'STRING', serverOwned: true }
        ]
      }
    ],
    ledgers: [
      {
        codename: WALLET_LEDGER_CODE,
        name: localizedInput(WALLET_LEDGER_CODE, WALLET_LEDGER_CODE),
        components: [
          { codename: 'WalletKey', dataType: 'STRING', required: true },
          { codename: 'Currency', dataType: 'STRING', required: true },
          { codename: 'OperationType', dataType: 'REF', ref: { kind: 'enumeration', codename: OPERATION_TYPE_ENUM } },
          { codename: 'Amount', dataType: 'NUMBER', required: true, scale: 3 },
          { codename: 'OccurredAt', dataType: 'DATE', required: true },
          { codename: 'SourceObjectId', dataType: 'STRING', required: true },
          { codename: 'SourceRowId', dataType: 'STRING', required: true },
          { codename: 'SourceLineId', dataType: 'STRING' }
        ],
        fieldRoles: [
          { fieldCodename: 'WalletKey', role: 'dimension' },
          { fieldCodename: 'Currency', role: 'dimension' },
          { fieldCodename: 'OperationType', role: 'dimension' },
          { fieldCodename: 'Amount', role: 'resource', aggregate: 'sum' },
          { fieldCodename: 'OccurredAt', role: 'component' },
          { fieldCodename: 'SourceObjectId', role: 'component' },
          { fieldCodename: 'SourceRowId', role: 'component' },
          { fieldCodename: 'SourceLineId', role: 'component' }
        ],
        projections: [
          { codename: 'walletBalance', kind: 'balance', dimensions: ['WalletKey', 'Currency'], resources: ['Amount'] },
          { codename: 'walletTurnover', kind: 'turnover', dimensions: ['WalletKey', 'Currency'], resources: ['Amount'] }
        ]
      },
      {
        codename: INVENTORY_LEDGER_CODE,
        name: localizedInput(INVENTORY_LEDGER_CODE, INVENTORY_LEDGER_CODE),
        components: [
          { codename: 'OwnerKey', dataType: 'STRING', required: true },
          { codename: 'StationCode', dataType: 'STRING', required: true },
          { codename: 'NomenclatureCode', dataType: 'STRING', required: true },
          { codename: 'Quantity', dataType: 'NUMBER', required: true, scale: 3 },
          { codename: 'Cost', dataType: 'NUMBER', required: true, scale: 3 },
          { codename: 'OccurredAt', dataType: 'DATE', required: true },
          { codename: 'SourceObjectId', dataType: 'STRING', required: true },
          { codename: 'SourceRowId', dataType: 'STRING', required: true },
          { codename: 'SourceLineId', dataType: 'STRING' }
        ],
        fieldRoles: [
          { fieldCodename: 'OwnerKey', role: 'dimension' },
          { fieldCodename: 'StationCode', role: 'dimension' },
          { fieldCodename: 'NomenclatureCode', role: 'dimension' },
          { fieldCodename: 'Quantity', role: 'resource', aggregate: 'sum' },
          { fieldCodename: 'Cost', role: 'resource', aggregate: 'sum' },
          { fieldCodename: 'OccurredAt', role: 'component' },
          { fieldCodename: 'SourceObjectId', role: 'component' },
          { fieldCodename: 'SourceRowId', role: 'component' },
          { fieldCodename: 'SourceLineId', role: 'component' }
        ],
        projections: [
          {
            codename: 'stockBalance',
            kind: 'balance',
            dimensions: ['OwnerKey', 'NomenclatureCode'],
            resources: ['Quantity', 'Cost']
          },
          {
            codename: 'stockTurnover',
            kind: 'turnover',
            dimensions: ['OwnerKey', 'NomenclatureCode'],
            resources: ['Quantity', 'Cost']
          },
          {
            codename: 'stockByStation',
            kind: 'balance',
            dimensions: ['OwnerKey', 'StationCode', 'NomenclatureCode'],
            resources: ['Quantity', 'Cost']
          }
        ]
      }
    ],
    operationBehavior: {
      objectCodename: OPERATION_CODE,
      mode: 'transactional',
      postingMode: 'manual',
      moduleCodename: ECONOMY_POSTING_MODULE_CODE,
      targetLedgers: [WALLET_LEDGER_CODE, INVENTORY_LEDGER_CODE],
      lifecycleStates: [
        { codename: 'Draft', isInitial: true },
        { codename: 'Posted', isInitial: false },
        { codename: 'Voided', isInitial: false }
      ],
      recordNumberPrefix: 'OP-',
      effectiveDateFieldCodename: 'OccurredAt',
      immutability: 'posted'
    },
    flightStationMarketComponents: [
      { codename: 'MarketEnabled', dataType: 'BOOLEAN', required: true },
      { codename: 'MarketFeePercent', dataType: 'NUMBER', required: true }
    ],
    seedRows: [
      { objectCodename: 'FlightStation', key: 'flight-station', data: { MarketEnabled: true, MarketFeePercent: 0 } },
      {
        objectCodename: NOMENCLATURE_CODE,
        key: 'ore',
        data: {
          Code: 'ORE',
          Name: 'Ore',
          Unit: { enumerationCodename: UNIT_ENUM, valueCodename: 'Kg' },
          MassPerUnit: 1,
          VolumePerUnit: 0.0004,
          BasePrice: ORE_PRICE_PER_KG,
          Status: 'Active'
        }
      },
      {
        objectCodename: NOMENCLATURE_CODE,
        key: 'fuel',
        data: {
          Code: 'FUEL',
          Name: 'Fuel',
          Unit: { enumerationCodename: UNIT_ENUM, valueCodename: 'Liter' },
          MassPerUnit: 0.8,
          VolumePerUnit: 0.001,
          BasePrice: FUEL_PRICE_PER_LITER,
          Status: 'Active'
        }
      },
      {
        objectCodename: NOMENCLATURE_CODE,
        key: 'alloy',
        data: {
          Code: 'ALLOY',
          Name: 'Alloy',
          Unit: { enumerationCodename: UNIT_ENUM, valueCodename: 'Kg' },
          MassPerUnit: 1,
          VolumePerUnit: 0.0003,
          BasePrice: 20,
          Status: 'Active'
        }
      },
      {
        objectCodename: NOMENCLATURE_CODE,
        key: 'module',
        data: {
          Code: 'MODULE',
          Name: 'Module',
          Unit: { enumerationCodename: UNIT_ENUM, valueCodename: 'Unit' },
          MassPerUnit: 2.8,
          VolumePerUnit: 0.003,
          BasePrice: 45,
          Status: 'Active'
        }
      },
      {
        objectCodename: NOMENCLATURE_CODE,
        key: 'engine',
        data: {
          Code: 'ENGINE',
          Name: 'Engine',
          Unit: { enumerationCodename: UNIT_ENUM, valueCodename: 'Unit' },
          MassPerUnit: 5.6,
          VolumePerUnit: 0.006,
          BasePrice: 90,
          Status: 'Active'
        }
      },
      {
        objectCodename: NOMENCLATURE_CODE,
        key: 'power-cell',
        data: {
          Code: 'POWER_CELL',
          Name: 'Power cell',
          Unit: { enumerationCodename: UNIT_ENUM, valueCodename: 'Unit' },
          MassPerUnit: 0.5,
          VolumePerUnit: 0.0005,
          BasePrice: 5,
          Status: 'Active'
        }
      },
      {
        objectCodename: NOMENCLATURE_CODE,
        key: 'mining-laser',
        data: {
          Code: 'MINING_LASER',
          Name: 'Mining laser',
          Unit: { enumerationCodename: UNIT_ENUM, valueCodename: 'Unit' },
          MassPerUnit: 25,
          VolumePerUnit: 0.03,
          BasePrice: 80,
          Status: 'Active'
        }
      },
      {
        objectCodename: NOMENCLATURE_CODE,
        key: 'cargo-expander',
        data: {
          Code: 'CARGO_EXPANDER',
          Name: 'Cargo expander',
          Unit: { enumerationCodename: UNIT_ENUM, valueCodename: 'Unit' },
          MassPerUnit: 15,
          VolumePerUnit: 0.02,
          BasePrice: 120,
          Status: 'Active'
        }
      }
    ]
  },
  mining: {
    enumeration: {
      name: localizedInput('Asteroid Status', 'Статус астероида'),
      codename: ASTEROID_STATUS_ENUM,
      values: [
        { codename: 'Active', name: localizedInput('Active', 'Активен'), isDefault: true },
        { codename: 'Depleted', name: localizedInput('Depleted', 'Исчерпан'), isDefault: false }
      ]
    },
    constants: {
      name: localizedInput('Mining Constants', 'Константы добычи'),
      codename: MINING_CONSTANTS_CODE,
      values: [
        { codename: 'MiningRadiusMeters', name: localizedInput('Mining radius, m', 'Радиус добычи, м'), value: MINING_RADIUS_METERS },
        { codename: 'MiningCooldownMs', name: localizedInput('Mining cooldown, ms', 'Перезарядка добычи, мс'), value: MINING_COOLDOWN_MS },
        { codename: 'ChunksPerHitMin', name: localizedInput('Chunks per hit, min', 'Фрагментов за удар, мин'), value: CHUNKS_PER_HIT_MIN },
        { codename: 'ChunksPerHitMax', name: localizedInput('Chunks per hit, max', 'Фрагментов за удар, макс'), value: CHUNKS_PER_HIT_MAX },
        {
          codename: 'ChunkMassMinKg',
          name: localizedInput('Chunk mass min, kg', 'Мин. масса фрагмента, кг'),
          value: CHUNK_MASS_MIN_KG,
          scale: 3,
          sortOrder: 5
        },
        {
          codename: 'ChunkMassMaxKg',
          name: localizedInput('Chunk mass max, kg', 'Макс. масса фрагмента, кг'),
          value: CHUNK_MASS_MAX_KG,
          scale: 3,
          sortOrder: 6
        },
        {
          codename: 'ChunkMassSkew',
          name: localizedInput('Chunk mass skew', 'Коэффициент массы фрагмента'),
          value: CHUNK_MASS_SKEW,
          scale: 3,
          sortOrder: 7
        },
        {
          codename: 'ChunkVisualLifetimeMs',
          name: localizedInput('Chunk visual lifetime, ms', 'Время жизни фрагмента, мс'),
          value: CHUNK_VISUAL_LIFETIME_MS
        },
        {
          codename: 'MiningStatePollMs',
          name: localizedInput('Mining state poll, ms', 'Опрос состояния добычи, мс'),
          value: MINING_STATE_POLL_MS
        }
      ]
    },
    object: {
      codename: ASTEROID_CODE,
      name: localizedInput(ASTEROID_CODE, 'Астероид'),
      components: [
        { codename: 'Code', dataType: 'STRING', required: true },
        { codename: 'Name', dataType: 'STRING' },
        { codename: 'ResourceCode', dataType: 'STRING', required: true },
        { codename: 'PositionX', dataType: 'NUMBER', required: true },
        { codename: 'PositionY', dataType: 'NUMBER', required: true },
        { codename: 'PositionZ', dataType: 'NUMBER', required: true },
        { codename: 'Scale', dataType: 'NUMBER', required: true },
        { codename: 'TotalQuantityKg', dataType: 'NUMBER', required: true, scale: 3 },
        { codename: 'RemainingQuantityKg', dataType: 'NUMBER', required: true, scale: 3, serverOwned: true },
        { codename: 'Status', dataType: 'REF', ref: { kind: 'enumeration', codename: ASTEROID_STATUS_ENUM }, serverOwned: true },
        { codename: 'VisualVariant', dataType: 'NUMBER' },
        { codename: 'ChunkMinKg', dataType: 'NUMBER', scale: 3 },
        { codename: 'ChunkMaxKg', dataType: 'NUMBER', scale: 3 },
        { codename: 'LastMinedAt', dataType: 'DATE', serverOwned: true }
      ]
    },
    seedRows: [
      {
        Code: 'AST-01',
        Name: 'Asteroid A-01',
        PositionX: -249,
        PositionY: 7,
        PositionZ: 274,
        Scale: 7,
        TotalQuantityKg: 120,
        VisualVariant: 1
      },
      {
        Code: 'AST-02',
        Name: 'Asteroid A-02',
        PositionX: -229,
        PositionY: 2,
        PositionZ: 290,
        Scale: 9,
        TotalQuantityKg: 160,
        VisualVariant: 2
      },
      {
        Code: 'AST-03',
        Name: 'Asteroid A-03',
        PositionX: -243,
        PositionY: 10,
        PositionZ: 288,
        Scale: 6,
        TotalQuantityKg: 90,
        VisualVariant: 3
      },
      {
        Code: 'AST-04',
        Name: 'Asteroid A-04',
        PositionX: -215,
        PositionY: 1,
        PositionZ: 298,
        Scale: 10,
        TotalQuantityKg: 200,
        VisualVariant: 4
      },
      {
        Code: 'AST-05',
        Name: 'Asteroid A-05',
        PositionX: -235,
        PositionY: 11,
        PositionZ: 298,
        Scale: 8,
        TotalQuantityKg: 140,
        VisualVariant: 5
      }
    ].map((row) => ({
      ...row,
      ResourceCode: 'ORE',
      RemainingQuantityKg: row.TotalQuantityKg,
      Status: { enumerationCodename: ASTEROID_STATUS_ENUM, valueCodename: 'Active' },
      ChunkMinKg: CHUNK_MASS_MIN_KG,
      ChunkMaxKg: CHUNK_MASS_MAX_KG
    }))
  },
  layouts: {
    baseLayout: {
      key: 'default',
      name: localizedInput('Universo MMOOMM', 'Universo MMOOMM'),
      isDefault: true
    },
    scopedLayouts: [
      {
        key: 'space-runtime',
        name: localizedInput('Space runtime', 'Runtime Космоса'),
        scopeObjectCodename: SPACE_SECTION_CODENAME,
        behaviorConfig: { objectBehavior: { showCreateButton: false } }
      },
      {
        key: 'visual-linkup-lab-runtime',
        name: localizedInput('Visual Linkup Lab runtime', 'Runtime визуальной лаборатории'),
        scopeObjectCodename: VISUAL_LINKUP_LAB_SECTION_CODENAME,
        behaviorConfig: { objectBehavior: { showCreateButton: false } }
      }
    ],
    welcome: {
      layoutKey: 'default',
      title: localizedInput('Universo MMOOMM', 'Universo MMOOMM'),
      text: 'Welcome to Universo MMOOMM',
      behaviorConfig: { objectBehavior: { showCreateButton: false } }
    },
    widgets: [
      {
        layoutKey: 'space-runtime',
        widgetKey: 'playcanvas-canvas',
        title: localizedInput('Universo MMOOMM', 'Universo MMOOMM'),
        projectCodename: MMOOMM_AUTHORING_PROJECT.codename,
        sceneCodename: MMOOMM_AUTHORING_PROJECT.defaultSceneCodename,
        realtimeServerModuleCodename: 'fixed-tick-flight-runtime'
      },
      {
        layoutKey: 'visual-linkup-lab-runtime',
        widgetKey: 'playcanvas-canvas',
        title: localizedInput('Visual Linkup Lab', 'Визуальная лаборатория'),
        projectCodename: MMOOMM_VISUAL_LINKUP_LAB_PROJECT.codename,
        sceneCodename: MMOOMM_VISUAL_LINKUP_LAB_PROJECT.defaultSceneCodename
      }
    ]
  },
  publication: {
    key: 'mmoomm-runtime',
    name: localizedInput('Universo MMOOMM Runtime', 'Runtime Universo MMOOMM')
  },
  application: {
    key: 'mmoomm-app',
    name: localizedInput('Universo MMOOMM App', 'Приложение Universo MMOOMM')
  },
  verification: {
    scopedLayoutCount: 2,
    viewports: [
      { name: 'mobile', width: 390, height: 844 },
      { name: 'tablet', width: 768, height: 1024 },
      { name: 'desktop', width: 1920, height: 1080 }
    ]
  }
} as const
