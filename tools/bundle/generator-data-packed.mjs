// packages/authoring/src/generator/localizedInput.ts
var localizedInput = (en, ru) => ({ en, ru })

// packages/authoring/src/generator/shipOperationsDomainData.ts
var SHIP_OPERATIONS_DOMAIN_DATA = {
  objects: [
    {
      codename: 'MmoommItemDefinition',
      name: localizedInput(
        'MMOOMM Item Definition',
        '\u041E\u043F\u0440\u0435\u0434\u0435\u043B\u0435\u043D\u0438\u0435 \u043F\u0440\u0435\u0434\u043C\u0435\u0442\u0430 MMOOMM'
      ),
      components: [
        { codename: 'Code', dataType: 'STRING', required: true },
        { codename: 'NameEn', dataType: 'STRING', required: true },
        { codename: 'NameRu', dataType: 'STRING', required: true },
        { codename: 'Category', dataType: 'STRING', required: true },
        { codename: 'UnitCode', dataType: 'STRING', required: true },
        { codename: 'MassGrams', dataType: 'NUMBER', precision: 15, required: true },
        { codename: 'VolumeMilliliters', dataType: 'NUMBER', precision: 15, required: true },
        { codename: 'IsStackable', dataType: 'BOOLEAN', required: true },
        { codename: 'CompatibleSlotKindsJson', dataType: 'STRING', required: true },
        { codename: 'AllowedShipModelCodesJson', dataType: 'STRING', required: true },
        { codename: 'PowerDraw', dataType: 'NUMBER', precision: 15, required: true },
        { codename: 'CargoMassBonusGrams', dataType: 'NUMBER', precision: 15, required: true },
        { codename: 'CargoVolumeBonusMilliliters', dataType: 'NUMBER', precision: 15, required: true }
      ]
    },
    {
      codename: 'MmoommShipModel',
      name: localizedInput('MMOOMM Ship Model', '\u041C\u043E\u0434\u0435\u043B\u044C \u043A\u043E\u0440\u0430\u0431\u043B\u044F MMOOMM'),
      components: [
        { codename: 'Code', dataType: 'STRING', required: true },
        { codename: 'NameEn', dataType: 'STRING', required: true },
        { codename: 'NameRu', dataType: 'STRING', required: true },
        { codename: 'CargoMassCapacityGrams', dataType: 'NUMBER', precision: 15, required: true },
        { codename: 'CargoVolumeCapacityMilliliters', dataType: 'NUMBER', precision: 15, required: true },
        { codename: 'PowerCapacity', dataType: 'NUMBER', precision: 15, required: true },
        { codename: 'SlotsJson', dataType: 'STRING', required: true },
        { codename: 'IsDefault', dataType: 'BOOLEAN', required: true }
      ]
    },
    {
      codename: 'MmoommOperationsStation',
      name: localizedInput(
        'Operations Station',
        '\u041E\u043F\u0435\u0440\u0430\u0446\u0438\u043E\u043D\u043D\u0430\u044F \u0441\u0442\u0430\u043D\u0446\u0438\u044F'
      ),
      components: [
        { codename: 'Code', dataType: 'STRING', required: true },
        { codename: 'NameEn', dataType: 'STRING', required: true },
        { codename: 'NameRu', dataType: 'STRING', required: true },
        { codename: 'WorldId', dataType: 'REF', required: true, ref: { kind: 'object', codename: 'GameWorld' } },
        { codename: 'PositionX', dataType: 'NUMBER', required: true },
        { codename: 'PositionY', dataType: 'NUMBER', required: true },
        { codename: 'PositionZ', dataType: 'NUMBER', required: true },
        { codename: 'DockingRangeMeters', dataType: 'NUMBER', precision: 15, required: true },
        { codename: 'IsPublic', dataType: 'BOOLEAN', required: true },
        { codename: 'InitialInventoryJson', dataType: 'STRING', required: true }
      ]
    },
    {
      codename: 'MmoommShipOperationsState',
      name: localizedInput(
        'Ship Operations State',
        '\u0421\u043E\u0441\u0442\u043E\u044F\u043D\u0438\u0435 \u043E\u043F\u0435\u0440\u0430\u0446\u0438\u0439 \u043A\u043E\u0440\u0430\u0431\u043B\u044F'
      ),
      components: [
        { codename: 'ShipId', dataType: 'REF', required: true, serverOwned: true, ref: { kind: 'object', codename: 'FlightShip' } },
        { codename: 'OwnerUserId', dataType: 'STRING', required: true, serverOwned: true },
        { codename: 'ModelCode', dataType: 'STRING', required: true, serverOwned: true },
        { codename: 'FittingJson', dataType: 'STRING', required: true, serverOwned: true },
        { codename: 'PresetsJson', dataType: 'STRING', required: true, serverOwned: true },
        { codename: 'UpdatedAtMs', dataType: 'NUMBER', precision: 15, required: true, serverOwned: true }
      ]
    },
    {
      codename: 'MmoommStationInventoryState',
      name: localizedInput(
        'Station Inventory State',
        '\u0421\u043E\u0441\u0442\u043E\u044F\u043D\u0438\u0435 \u0441\u043A\u043B\u0430\u0434\u0430 \u0441\u0442\u0430\u043D\u0446\u0438\u0438'
      ),
      components: [
        {
          codename: 'StationId',
          dataType: 'REF',
          required: true,
          serverOwned: true,
          ref: { kind: 'object', codename: 'MmoommOperationsStation' }
        },
        { codename: 'StockJson', dataType: 'STRING', required: true, serverOwned: true },
        { codename: 'UpdatedAtMs', dataType: 'NUMBER', precision: 15, required: true, serverOwned: true }
      ]
    },
    {
      codename: 'MmoommShipOperationJournal',
      name: localizedInput(
        'Ship Operation Journal',
        '\u0416\u0443\u0440\u043D\u0430\u043B \u043E\u043F\u0435\u0440\u0430\u0446\u0438\u0439 \u043A\u043E\u0440\u0430\u0431\u043B\u044F'
      ),
      components: [
        { codename: 'OperationId', dataType: 'STRING', required: true, serverOwned: true },
        { codename: 'ActorUserId', dataType: 'STRING', required: true, serverOwned: true },
        { codename: 'ShipId', dataType: 'REF', required: true, serverOwned: true, ref: { kind: 'object', codename: 'FlightShip' } },
        { codename: 'StationId', dataType: 'REF', serverOwned: true, ref: { kind: 'object', codename: 'MmoommOperationsStation' } },
        { codename: 'EventType', dataType: 'STRING', required: true, serverOwned: true },
        { codename: 'DetailsJson', dataType: 'STRING', required: true, serverOwned: true },
        { codename: 'OccurredAtMs', dataType: 'NUMBER', precision: 15, required: true, serverOwned: true }
      ]
    }
  ],
  rows: [
    {
      objectCodename: 'MmoommItemDefinition',
      key: 'ore',
      data: {
        Code: 'ORE',
        NameEn: 'Raw ore',
        NameRu: '\u0420\u0443\u0434\u0430',
        Category: 'ore',
        UnitCode: 'Kg',
        MassGrams: 1e3,
        VolumeMilliliters: 400,
        IsStackable: true,
        CompatibleSlotKindsJson: '[]',
        AllowedShipModelCodesJson: '[]',
        PowerDraw: 0,
        CargoMassBonusGrams: 0,
        CargoVolumeBonusMilliliters: 0
      }
    },
    {
      objectCodename: 'MmoommItemDefinition',
      key: 'alloy',
      data: {
        Code: 'ALLOY',
        NameEn: 'Alloy',
        NameRu: '\u0421\u043F\u043B\u0430\u0432',
        Category: 'component',
        UnitCode: 'Kg',
        MassGrams: 1e3,
        VolumeMilliliters: 300,
        IsStackable: true,
        CompatibleSlotKindsJson: '[]',
        AllowedShipModelCodesJson: '[]',
        PowerDraw: 0,
        CargoMassBonusGrams: 0,
        CargoVolumeBonusMilliliters: 0
      }
    },
    {
      objectCodename: 'MmoommItemDefinition',
      key: 'fuel',
      data: {
        Code: 'FUEL',
        NameEn: 'Ship fuel',
        NameRu: '\u041A\u043E\u0440\u0430\u0431\u0435\u043B\u044C\u043D\u043E\u0435 \u0442\u043E\u043F\u043B\u0438\u0432\u043E',
        Category: 'fuel',
        UnitCode: 'Liter',
        MassGrams: 800,
        VolumeMilliliters: 1e3,
        IsStackable: true,
        CompatibleSlotKindsJson: '[]',
        AllowedShipModelCodesJson: '[]',
        PowerDraw: 0,
        CargoMassBonusGrams: 0,
        CargoVolumeBonusMilliliters: 0
      }
    },
    {
      objectCodename: 'MmoommItemDefinition',
      key: 'power-cell',
      data: {
        Code: 'POWER_CELL',
        NameEn: 'Power cell',
        NameRu: '\u042D\u043D\u0435\u0440\u0433\u043E\u044F\u0447\u0435\u0439\u043A\u0430',
        Category: 'goods',
        UnitCode: 'Unit',
        MassGrams: 500,
        VolumeMilliliters: 500,
        IsStackable: true,
        CompatibleSlotKindsJson: '[]',
        AllowedShipModelCodesJson: '[]',
        PowerDraw: 0,
        CargoMassBonusGrams: 0,
        CargoVolumeBonusMilliliters: 0
      }
    },
    {
      objectCodename: 'MmoommItemDefinition',
      key: 'mining-laser',
      data: {
        Code: 'MINING_LASER',
        NameEn: 'Mining laser',
        NameRu: '\u0411\u0443\u0440\u043E\u0432\u043E\u0439 \u043B\u0430\u0437\u0435\u0440',
        Category: 'equipment',
        UnitCode: 'Unit',
        MassGrams: 25e3,
        VolumeMilliliters: 3e4,
        IsStackable: false,
        CompatibleSlotKindsJson: '["high"]',
        AllowedShipModelCodesJson: '["scout"]',
        PowerDraw: 5,
        CargoMassBonusGrams: 0,
        CargoVolumeBonusMilliliters: 0
      }
    },
    {
      objectCodename: 'MmoommItemDefinition',
      key: 'cargo-expander',
      data: {
        Code: 'CARGO_EXPANDER',
        NameEn: 'Cargo expander',
        NameRu: '\u0420\u0430\u0441\u0448\u0438\u0440\u0438\u0442\u0435\u043B\u044C \u0442\u0440\u044E\u043C\u0430',
        Category: 'equipment',
        UnitCode: 'Unit',
        MassGrams: 15e3,
        VolumeMilliliters: 2e4,
        IsStackable: false,
        CompatibleSlotKindsJson: '["utility"]',
        AllowedShipModelCodesJson: '["scout","cargo-skiff"]',
        PowerDraw: 2,
        CargoMassBonusGrams: 5e4,
        CargoVolumeBonusMilliliters: 5e4
      }
    },
    {
      objectCodename: 'MmoommShipModel',
      key: 'scout',
      data: {
        Code: 'scout',
        NameEn: 'Scout',
        NameRu: '\u0420\u0430\u0437\u0432\u0435\u0434\u0447\u0438\u043A',
        CargoMassCapacityGrams: 1e5,
        CargoVolumeCapacityMilliliters: 2e5,
        PowerCapacity: 20,
        SlotsJson:
          '[{"code":"high-1","kind":"high","nameEn":"High slot 1","nameRu":"\u0421\u043B\u043E\u0442 \u0432\u044B\u0441\u043E\u043A\u043E\u0439 \u043C\u043E\u0449\u043D\u043E\u0441\u0442\u0438 1","maxPowerDraw":10},{"code":"utility-1","kind":"utility","nameEn":"Utility slot 1","nameRu":"\u0423\u043D\u0438\u0432\u0435\u0440\u0441\u0430\u043B\u044C\u043D\u044B\u0439 \u0441\u043B\u043E\u0442 1","maxPowerDraw":5},{"code":"utility-2","kind":"utility","nameEn":"Utility slot 2","nameRu":"\u0423\u043D\u0438\u0432\u0435\u0440\u0441\u0430\u043B\u044C\u043D\u044B\u0439 \u0441\u043B\u043E\u0442 2","maxPowerDraw":5}]',
        IsDefault: true
      }
    },
    {
      objectCodename: 'MmoommShipModel',
      key: 'cargo-skiff',
      data: {
        Code: 'cargo-skiff',
        NameEn: 'Cargo skiff',
        NameRu: '\u0413\u0440\u0443\u0437\u043E\u0432\u043E\u0439 \u043A\u0430\u0442\u0435\u0440',
        CargoMassCapacityGrams: 4e5,
        CargoVolumeCapacityMilliliters: 8e5,
        PowerCapacity: 12,
        SlotsJson:
          '[{"code":"utility-1","kind":"utility","nameEn":"Utility slot 1","nameRu":"\u0423\u043D\u0438\u0432\u0435\u0440\u0441\u0430\u043B\u044C\u043D\u044B\u0439 \u0441\u043B\u043E\u0442 1","maxPowerDraw":5},{"code":"utility-2","kind":"utility","nameEn":"Utility slot 2","nameRu":"\u0423\u043D\u0438\u0432\u0435\u0440\u0441\u0430\u043B\u044C\u043D\u044B\u0439 \u0441\u043B\u043E\u0442 2","maxPowerDraw":5}]',
        IsDefault: false
      }
    },
    {
      objectCodename: 'MmoommOperationsStation',
      key: 'sol-station',
      data: {
        Code: 'SOL_STATION',
        NameEn: 'Sol Operations Station',
        NameRu:
          '\u041E\u043F\u0435\u0440\u0430\u0446\u0438\u043E\u043D\u043D\u0430\u044F \u0441\u0442\u0430\u043D\u0446\u0438\u044F \u0421\u043E\u043B\u043D\u0446\u0430',
        WorldId: { $objectRef: { objectCodename: 'GameWorld', key: 'sol' } },
        PositionX: 72,
        PositionY: 0,
        PositionZ: -48,
        DockingRangeMeters: 100,
        IsPublic: true,
        InitialInventoryJson: '{"ORE":40,"ALLOY":12,"FUEL":20,"POWER_CELL":20,"MINING_LASER":1,"CARGO_EXPANDER":1}'
      }
    }
  ]
}

// packages/authoring/src/generator/supportingSystemsDomainData.ts
var PILOT_SKILL_CATALOG_CODE = 'MmoommPilotSkillCatalog'
var PILOT_SKILLS_STATE_CODE = 'MmoommPilotSkillsState'
var SHIP_INTEGRITY_POLICY_CODE = 'MmoommShipIntegrityPolicy'
var SHIP_INTEGRITY_STATE_CODE = 'MmoommShipIntegrityState'
var SHIP_REPAIR_SERVICE_CODE = 'MmoommShipRepairService'
var STRUCTURE_PLACEMENT_RULES_CODE = 'MmoommStructurePlacementRules'
var STRUCTURE_PLACEMENT_STATE_CODE = 'MmoommStructurePlacementState'
var SUPPORTING_SYSTEMS_JSON_MAX_LENGTH = 4096
var PILOT_SKILL_CATALOG_ROW_KEY = 'starter'
var SHIP_INTEGRITY_POLICY_ROW_KEY = 'standard'
var SHIP_REPAIR_SERVICE_ROW_KEY = 'sol-station'
var serializeBoundedJson = (label, value) => {
  const serialized = JSON.stringify(value)
  if (typeof serialized !== 'string' || serialized.length > SUPPORTING_SYSTEMS_JSON_MAX_LENGTH) {
    throw new RangeError(`${label} exceeds the authoring JSON string limit`)
  }
  return serialized
}
var pilotSkillCatalog = {
  catalogVersion: 1,
  skills: [
    {
      skillCode: 'survey-basics',
      name: { en: 'Survey Basics', ru: '\u041E\u0441\u043D\u043E\u0432\u044B \u0440\u0430\u0437\u0432\u0435\u0434\u043A\u0438' },
      description: {
        en: 'Improves ore scanning and extraction yield.',
        ru: '\u041F\u043E\u0432\u044B\u0448\u0430\u0435\u0442 \u0442\u043E\u0447\u043D\u043E\u0441\u0442\u044C \u043F\u043E\u0438\u0441\u043A\u0430 \u0440\u0443\u0434\u044B \u0438 \u043E\u0431\u044A\u0451\u043C \u0434\u043E\u0431\u044B\u0447\u0438.'
      },
      trainingMsByLevel: [6e4, 3e5, 9e5, 18e5, 36e5],
      prerequisites: [],
      miningYieldBonusBpsPerLevel: 200,
      productionSpeedBonusBpsPerLevel: 0
    },
    {
      skillCode: 'ore-processing',
      name: { en: 'Ore Processing', ru: '\u041F\u0435\u0440\u0435\u0440\u0430\u0431\u043E\u0442\u043A\u0430 \u0440\u0443\u0434\u044B' },
      description: {
        en: 'Improves production speed for mineral processing.',
        ru: '\u0423\u0441\u043A\u043E\u0440\u044F\u0435\u0442 \u043F\u0440\u043E\u0438\u0437\u0432\u043E\u0434\u0441\u0442\u0432\u043E \u043F\u0440\u0438 \u043F\u0435\u0440\u0435\u0440\u0430\u0431\u043E\u0442\u043A\u0435 \u043C\u0438\u043D\u0435\u0440\u0430\u043B\u043E\u0432.'
      },
      trainingMsByLevel: [12e4, 36e4, 9e5, 18e5, 36e5],
      prerequisites: [{ skillCode: 'survey-basics', level: 2 }],
      miningYieldBonusBpsPerLevel: 0,
      productionSpeedBonusBpsPerLevel: 200
    },
    {
      skillCode: 'industrial-planning',
      name: {
        en: 'Industrial Planning',
        ru: '\u041F\u0440\u043E\u043C\u044B\u0448\u043B\u0435\u043D\u043D\u043E\u0435 \u043F\u043B\u0430\u043D\u0438\u0440\u043E\u0432\u0430\u043D\u0438\u0435'
      },
      description: {
        en: 'Improves the throughput of configured production chains.',
        ru: '\u041F\u043E\u0432\u044B\u0448\u0430\u0435\u0442 \u043F\u0440\u043E\u0438\u0437\u0432\u043E\u0434\u0438\u0442\u0435\u043B\u044C\u043D\u043E\u0441\u0442\u044C \u043D\u0430\u0441\u0442\u0440\u043E\u0435\u043D\u043D\u044B\u0445 \u043F\u0440\u043E\u0438\u0437\u0432\u043E\u0434\u0441\u0442\u0432\u0435\u043D\u043D\u044B\u0445 \u0446\u0435\u043F\u043E\u0447\u0435\u043A.'
      },
      trainingMsByLevel: [12e4, 36e4, 9e5, 18e5, 36e5],
      prerequisites: [{ skillCode: 'survey-basics', level: 1 }],
      miningYieldBonusBpsPerLevel: 0,
      productionSpeedBonusBpsPerLevel: 150
    },
    {
      skillCode: 'remote-operations',
      name: {
        en: 'Remote Operations',
        ru: '\u0423\u0434\u0430\u043B\u0451\u043D\u043D\u044B\u0435 \u043E\u043F\u0435\u0440\u0430\u0446\u0438\u0438'
      },
      description: {
        en: 'Improves production speed at remotely operated facilities.',
        ru: '\u0423\u0441\u043A\u043E\u0440\u044F\u0435\u0442 \u043F\u0440\u043E\u0438\u0437\u0432\u043E\u0434\u0441\u0442\u0432\u043E \u043D\u0430 \u043F\u043B\u043E\u0449\u0430\u0434\u043A\u0430\u0445 \u0441 \u0443\u0434\u0430\u043B\u0451\u043D\u043D\u044B\u043C \u0443\u043F\u0440\u0430\u0432\u043B\u0435\u043D\u0438\u0435\u043C.'
      },
      trainingMsByLevel: [18e4, 42e4, 12e5, 24e5, 48e5],
      prerequisites: [{ skillCode: 'industrial-planning', level: 2 }],
      miningYieldBonusBpsPerLevel: 0,
      productionSpeedBonusBpsPerLevel: 200
    }
  ]
}
var pilotSkillCatalogJson = serializeBoundedJson('Pilot skill catalog', pilotSkillCatalog)
var testHazard = {
  hazardId: '019b1c2d-3456-7abc-8def-1234567890f1',
  damagePerActivation: 20,
  cooldownMs: 5e3
}
var repairPolicy = {
  resourceCostPerIntegrity: { ALLOY: 1 }
}
var structurePlacementRules = {
  rulesVersion: 1,
  zones: [
    {
      zoneCode: 'starter-orbital-yard',
      zoneType: 'orbital',
      center: { x: 0, y: 0, z: 0 },
      radiusMm: 25e4
    },
    {
      zoneCode: 'starter-industrial-perimeter',
      zoneType: 'industrial',
      center: { x: 0, y: 0, z: 0 },
      radiusMm: 25e4
    }
  ],
  blueprints: [
    {
      blueprintCode: 'survey-beacon',
      name: {
        en: 'Survey Beacon',
        ru: '\u0420\u0430\u0437\u0432\u0435\u0434\u044B\u0432\u0430\u0442\u0435\u043B\u044C\u043D\u044B\u0439 \u043C\u0430\u044F\u043A'
      },
      description: {
        en: 'A small orbital marker for surveying nearby resources.',
        ru: '\u041D\u0435\u0431\u043E\u043B\u044C\u0448\u043E\u0439 \u043E\u0440\u0431\u0438\u0442\u0430\u043B\u044C\u043D\u044B\u0439 \u043C\u0430\u044F\u043A \u0434\u043B\u044F \u0440\u0430\u0437\u0432\u0435\u0434\u043A\u0438 \u0431\u043B\u0438\u0436\u0430\u0439\u0448\u0438\u0445 \u0440\u0435\u0441\u0443\u0440\u0441\u043E\u0432.'
      },
      allowedZoneTypes: ['orbital', 'industrial'],
      collisionRadiusMm: 2e3,
      costs: [
        { itemCode: 'alloy', quantity: 1 },
        { itemCode: 'power-cell', quantity: 1 }
      ]
    },
    {
      blueprintCode: 'orbital-factory',
      name: {
        en: 'Orbital Factory',
        ru: '\u041E\u0440\u0431\u0438\u0442\u0430\u043B\u044C\u043D\u0430\u044F \u0444\u0430\u0431\u0440\u0438\u043A\u0430'
      },
      description: {
        en: 'A compact automated facility that processes supplied materials.',
        ru: '\u041A\u043E\u043C\u043F\u0430\u043A\u0442\u043D\u0430\u044F \u0430\u0432\u0442\u043E\u043C\u0430\u0442\u0438\u0437\u0438\u0440\u043E\u0432\u0430\u043D\u043D\u0430\u044F \u043F\u043B\u043E\u0449\u0430\u0434\u043A\u0430 \u0434\u043B\u044F \u043F\u0435\u0440\u0435\u0440\u0430\u0431\u043E\u0442\u043A\u0438 \u043C\u0430\u0442\u0435\u0440\u0438\u0430\u043B\u043E\u0432.'
      },
      allowedZoneTypes: ['orbital'],
      collisionRadiusMm: 1e4,
      costs: [
        { itemCode: 'alloy', quantity: 4 },
        { itemCode: 'power-cell', quantity: 3 }
      ]
    },
    {
      blueprintCode: 'remote-survey-drone',
      name: {
        en: 'Remote Survey Drone',
        ru: '\u0423\u0434\u0430\u043B\u0451\u043D\u043D\u044B\u0439 \u0440\u0430\u0437\u0432\u0435\u0434\u044B\u0432\u0430\u0442\u0435\u043B\u044C\u043D\u044B\u0439 \u0434\u0440\u043E\u043D'
      },
      description: {
        en: 'An unmanned industrial probe controlled from orbit.',
        ru: '\u0411\u0435\u0441\u043F\u0438\u043B\u043E\u0442\u043D\u044B\u0439 \u043F\u0440\u043E\u043C\u044B\u0448\u043B\u0435\u043D\u043D\u044B\u0439 \u0437\u043E\u043D\u0434 \u0441 \u0443\u043F\u0440\u0430\u0432\u043B\u0435\u043D\u0438\u0435\u043C \u0441 \u043E\u0440\u0431\u0438\u0442\u044B.'
      },
      allowedZoneTypes: ['industrial'],
      collisionRadiusMm: 4e3,
      costs: [
        { itemCode: 'alloy', quantity: 2 },
        { itemCode: 'power-cell', quantity: 1 }
      ]
    }
  ]
}
var structurePlacementRulesJson = serializeBoundedJson('Structure placement rules', structurePlacementRules)
var objects = [
  {
    codename: PILOT_SKILL_CATALOG_CODE,
    name: localizedInput(
      'Pilot Skill Catalog',
      '\u041A\u0430\u0442\u0430\u043B\u043E\u0433 \u043D\u0430\u0432\u044B\u043A\u043E\u0432 \u043F\u0438\u043B\u043E\u0442\u0430'
    ),
    components: [
      { codename: 'Code', dataType: 'STRING', required: true },
      { codename: 'CatalogVersion', dataType: 'NUMBER', scale: 0, required: true },
      { codename: 'SkillsJson', dataType: 'STRING', required: true }
    ]
  },
  {
    codename: PILOT_SKILLS_STATE_CODE,
    name: localizedInput(
      'Pilot Skills State',
      '\u0421\u043E\u0441\u0442\u043E\u044F\u043D\u0438\u0435 \u043D\u0430\u0432\u044B\u043A\u043E\u0432 \u043F\u0438\u043B\u043E\u0442\u0430'
    ),
    components: [
      {
        codename: 'PlayerProfileId',
        dataType: 'REF',
        required: true,
        serverOwned: true,
        ref: { kind: 'object', codename: 'MmoommPlayerProfile' }
      },
      { codename: 'OwnerUserId', dataType: 'STRING', required: true, serverOwned: true },
      { codename: 'Revision', dataType: 'NUMBER', scale: 0, required: true, serverOwned: true },
      { codename: 'StateJson', dataType: 'STRING', required: true, serverOwned: true },
      { codename: 'UpdatedAtMs', dataType: 'NUMBER', precision: 15, scale: 0, required: true, serverOwned: true }
    ]
  },
  {
    codename: SHIP_INTEGRITY_POLICY_CODE,
    name: localizedInput(
      'Ship Integrity Policy',
      '\u041F\u0440\u0430\u0432\u0438\u043B\u0430 \u043F\u0440\u043E\u0447\u043D\u043E\u0441\u0442\u0438 \u043A\u043E\u0440\u0430\u0431\u043B\u044F'
    ),
    components: [
      { codename: 'Code', dataType: 'STRING', required: true },
      { codename: 'NameEn', dataType: 'STRING', required: true },
      { codename: 'NameRu', dataType: 'STRING', required: true },
      { codename: 'MaxIntegrity', dataType: 'NUMBER', scale: 0, required: true },
      { codename: 'InitialIntegrity', dataType: 'NUMBER', scale: 0, required: true },
      { codename: 'DefenseRating', dataType: 'NUMBER', scale: 0, required: true },
      { codename: 'HazardNameEn', dataType: 'STRING', required: true },
      { codename: 'HazardNameRu', dataType: 'STRING', required: true },
      { codename: 'HazardDescriptionEn', dataType: 'STRING', required: true },
      { codename: 'HazardDescriptionRu', dataType: 'STRING', required: true },
      { codename: 'TestHazardJson', dataType: 'STRING', required: true },
      { codename: 'RepairNameEn', dataType: 'STRING', required: true },
      { codename: 'RepairNameRu', dataType: 'STRING', required: true },
      { codename: 'RepairDescriptionEn', dataType: 'STRING', required: true },
      { codename: 'RepairDescriptionRu', dataType: 'STRING', required: true },
      { codename: 'RepairPolicyJson', dataType: 'STRING', required: true }
    ]
  },
  {
    codename: SHIP_INTEGRITY_STATE_CODE,
    name: localizedInput(
      'Ship Integrity State',
      '\u0421\u043E\u0441\u0442\u043E\u044F\u043D\u0438\u0435 \u043F\u0440\u043E\u0447\u043D\u043E\u0441\u0442\u0438 \u043A\u043E\u0440\u0430\u0431\u043B\u044F'
    ),
    components: [
      { codename: 'ShipId', dataType: 'REF', required: true, serverOwned: true, ref: { kind: 'object', codename: 'FlightShip' } },
      { codename: 'OwnerUserId', dataType: 'STRING', required: true, serverOwned: true },
      { codename: 'Revision', dataType: 'NUMBER', scale: 0, required: true, serverOwned: true },
      { codename: 'StateJson', dataType: 'STRING', required: true, serverOwned: true }
    ]
  },
  {
    codename: SHIP_REPAIR_SERVICE_CODE,
    name: localizedInput(
      'Ship Repair Service',
      '\u0421\u0435\u0440\u0432\u0438\u0441 \u0440\u0435\u043C\u043E\u043D\u0442\u0430 \u043A\u043E\u0440\u0430\u0431\u043B\u0435\u0439'
    ),
    components: [
      { codename: 'Code', dataType: 'STRING', required: true },
      {
        codename: 'StationId',
        dataType: 'REF',
        required: true,
        ref: { kind: 'object', codename: 'MmoommOperationsStation' }
      },
      { codename: 'NameEn', dataType: 'STRING', required: true },
      { codename: 'NameRu', dataType: 'STRING', required: true },
      { codename: 'DescriptionEn', dataType: 'STRING', required: true },
      { codename: 'DescriptionRu', dataType: 'STRING', required: true },
      { codename: 'IsEnabled', dataType: 'BOOLEAN', required: true }
    ]
  },
  {
    codename: STRUCTURE_PLACEMENT_RULES_CODE,
    name: localizedInput(
      'Structure Placement Rules',
      '\u041F\u0440\u0430\u0432\u0438\u043B\u0430 \u0440\u0430\u0437\u043C\u0435\u0449\u0435\u043D\u0438\u044F \u0441\u043E\u043E\u0440\u0443\u0436\u0435\u043D\u0438\u0439'
    ),
    components: [
      { codename: 'Code', dataType: 'STRING', required: true },
      { codename: 'WorldId', dataType: 'REF', required: true, ref: { kind: 'object', codename: 'GameWorld' } },
      { codename: 'RulesVersion', dataType: 'NUMBER', scale: 0, required: true },
      { codename: 'RulesJson', dataType: 'STRING', required: true }
    ]
  },
  {
    codename: STRUCTURE_PLACEMENT_STATE_CODE,
    name: localizedInput(
      'Structure Placement State',
      '\u0421\u043E\u0441\u0442\u043E\u044F\u043D\u0438\u0435 \u0440\u0430\u0437\u043C\u0435\u0449\u0435\u043D\u0438\u044F \u0441\u043E\u043E\u0440\u0443\u0436\u0435\u043D\u0438\u0439'
    ),
    components: [
      { codename: 'WorldId', dataType: 'REF', required: true, serverOwned: true, ref: { kind: 'object', codename: 'GameWorld' } },
      { codename: 'Revision', dataType: 'NUMBER', scale: 0, required: true, serverOwned: true },
      { codename: 'StateJson', dataType: 'STRING', required: true, serverOwned: true },
      { codename: 'UpdatedAtMs', dataType: 'NUMBER', precision: 15, scale: 0, required: true, serverOwned: true }
    ]
  }
]
var rows = [
  {
    objectCodename: PILOT_SKILL_CATALOG_CODE,
    key: PILOT_SKILL_CATALOG_ROW_KEY,
    data: { Code: PILOT_SKILL_CATALOG_ROW_KEY, CatalogVersion: 1, SkillsJson: pilotSkillCatalogJson }
  },
  {
    objectCodename: SHIP_INTEGRITY_POLICY_CODE,
    key: SHIP_INTEGRITY_POLICY_ROW_KEY,
    data: {
      Code: SHIP_INTEGRITY_POLICY_ROW_KEY,
      NameEn: 'Standard Ship Integrity',
      NameRu:
        '\u0421\u0442\u0430\u043D\u0434\u0430\u0440\u0442\u043D\u0430\u044F \u043F\u0440\u043E\u0447\u043D\u043E\u0441\u0442\u044C \u043A\u043E\u0440\u0430\u0431\u043B\u044F',
      MaxIntegrity: 100,
      InitialIntegrity: 100,
      DefenseRating: 8,
      HazardNameEn: 'Training Beacon Pulse',
      HazardNameRu:
        '\u0418\u043C\u043F\u0443\u043B\u044C\u0441 \u0443\u0447\u0435\u0431\u043D\u043E\u0433\u043E \u043C\u0430\u044F\u043A\u0430',
      HazardDescriptionEn: 'A controlled pulse for testing ship defenses.',
      HazardDescriptionRu:
        '\u041A\u043E\u043D\u0442\u0440\u043E\u043B\u0438\u0440\u0443\u0435\u043C\u044B\u0439 \u0438\u043C\u043F\u0443\u043B\u044C\u0441 \u0434\u043B\u044F \u043F\u0440\u043E\u0432\u0435\u0440\u043A\u0438 \u0437\u0430\u0449\u0438\u0442\u044B \u043A\u043E\u0440\u0430\u0431\u043B\u044F.',
      TestHazardJson: serializeBoundedJson('Ship integrity test hazard', testHazard),
      RepairNameEn: 'Station Hull Repair',
      RepairNameRu:
        '\u0420\u0435\u043C\u043E\u043D\u0442 \u043A\u043E\u0440\u043F\u0443\u0441\u0430 \u043D\u0430 \u0441\u0442\u0430\u043D\u0446\u0438\u0438',
      RepairDescriptionEn: 'Restore integrity by consuming ALLOY from ship cargo at an enabled repair station.',
      RepairDescriptionRu:
        '\u0412\u043E\u0441\u0441\u0442\u0430\u043D\u0430\u0432\u043B\u0438\u0432\u0430\u0439\u0442\u0435 \u043F\u0440\u043E\u0447\u043D\u043E\u0441\u0442\u044C, \u0440\u0430\u0441\u0445\u043E\u0434\u0443\u044F ALLOY \u0438\u0437 \u0442\u0440\u044E\u043C\u0430 \u043A\u043E\u0440\u0430\u0431\u043B\u044F \u043D\u0430 \u0434\u0435\u0439\u0441\u0442\u0432\u0443\u044E\u0449\u0435\u0439 \u0440\u0435\u043C\u043E\u043D\u0442\u043D\u043E\u0439 \u0441\u0442\u0430\u043D\u0446\u0438\u0438.',
      RepairPolicyJson: serializeBoundedJson('Ship integrity repair policy', repairPolicy)
    }
  },
  {
    objectCodename: SHIP_REPAIR_SERVICE_CODE,
    key: SHIP_REPAIR_SERVICE_ROW_KEY,
    data: {
      Code: 'basic-hull-repair',
      StationId: { $objectRef: { objectCodename: 'MmoommOperationsStation', key: 'sol-station' } },
      NameEn: 'Hull Repair',
      NameRu: '\u0420\u0435\u043C\u043E\u043D\u0442 \u043A\u043E\u0440\u043F\u0443\u0441\u0430',
      DescriptionEn: 'Repair a docked ship by consuming ALLOY from its ship-operation cargo.',
      DescriptionRu:
        '\u0420\u0435\u043C\u043E\u043D\u0442 \u043F\u0440\u0438\u0441\u0442\u044B\u043A\u043E\u0432\u0430\u043D\u043D\u043E\u0433\u043E \u043A\u043E\u0440\u0430\u0431\u043B\u044F \u0441 \u0440\u0430\u0441\u0445\u043E\u0434\u043E\u043C ALLOY \u0438\u0437 \u0435\u0433\u043E \u0442\u0440\u044E\u043C\u0430 \u043E\u043F\u0435\u0440\u0430\u0446\u0438\u0439 \u043A\u043E\u0440\u0430\u0431\u043B\u044F.',
      IsEnabled: true
    }
  },
  ...['sol', 'frontier', 'nebula'].map((worldKey) => ({
    objectCodename: STRUCTURE_PLACEMENT_RULES_CODE,
    key: worldKey,
    data: {
      Code: 'starter',
      WorldId: { $objectRef: { objectCodename: 'GameWorld', key: worldKey } },
      RulesVersion: 1,
      RulesJson: structurePlacementRulesJson
    }
  }))
]
var SUPPORTING_SYSTEMS_DOMAIN_DATA = { objects, rows }

// packages/authoring/src/generator/domainData.ts
var FLIGHT_WORLD_CODE = 'GameWorld'
var FLIGHT_GATE_CODE = 'FlightGate'
var FLIGHT_GATE_INTERACTION_RANGE_METERS = 30
var FLIGHT_SHIP_CODE = 'FlightShip'
var FLIGHT_GATE_TRANSFER_CODE = 'FlightGateTransfer'
var PRODUCTION_CATALOG_CODE = 'ProductionCatalog'
var PRODUCTION_FACILITY_CODE = 'ProductionFacility'
var PRODUCTION_STATE_CODE = 'ProductionState'
var PLANETARY_SITE_CODE = 'PlanetarySite'
var REMOTE_FACTORY_STATE_CODE = 'RemoteFactoryState'
var LOGISTICS_STATE_CODE = 'MmoommLogisticsState'
var LOGISTICS_INVENTORY_STATE_CODE = 'MmoommLogisticsInventoryState'
var ORGANIZATION_CODE = 'MmoommOrganization'
var ORGANIZATION_MEMBER_CODE = 'MmoommOrganizationMember'
var ORGANIZATION_INVITATION_CODE = 'MmoommOrganizationInvitation'
var ORGANIZATION_STORAGE_ITEM_CODE = 'MmoommOrganizationStorageItem'
var ORGANIZATION_JOURNAL_ENTRY_CODE = 'MmoommOrganizationJournalEntry'
var ORGANIZATION_RULES_CODE = 'MmoommOrganizationRules'
var PLAYER_PROFILE_CODE = 'MmoommPlayerProfile'
var ONBOARDING_CATALOG_CODE = 'MmoommOnboardingCatalog'
var MISSION_CATALOG_CODE = 'MissionCatalog'
var PLAYER_MISSION_CODE = 'PlayerMission'
var MISSION_JOURNAL_ENTRY_CODE = 'MissionJournalEntry'
var PRODUCTION_CATALOG_ROW_CODE = 'starter'
var PRODUCTION_CATALOG_JSON_MAX_LENGTH = 4096
var MISSION_CATALOG_JSON_MAX_LENGTH = 4096
var PRODUCTION_RECIPE_CATALOG_JSON =
  '[{"recipeId":"smelt-ore","durationMsPerBatch":30000,"inputs":[{"itemId":"ORE","unitId":"Kg","quantity":2}],"outputs":[{"itemId":"ALLOY","unitId":"Kg","quantity":1}]},{"recipeId":"craft-module","durationMsPerBatch":60000,"inputs":[{"itemId":"ALLOY","unitId":"Kg","quantity":2},{"itemId":"FUEL","unitId":"Liter","quantity":1}],"outputs":[{"itemId":"MODULE","unitId":"Unit","quantity":1}]},{"recipeId":"assemble-engine","durationMsPerBatch":120000,"inputs":[{"itemId":"MODULE","unitId":"Unit","quantity":2}],"outputs":[{"itemId":"ENGINE","unitId":"Unit","quantity":1}]}]'
var PRODUCTION_STARTER_INVENTORY_JSON = '[{"itemId":"ORE","unitId":"Kg","quantity":10},{"itemId":"FUEL","unitId":"Liter","quantity":5}]'
var ONBOARDING_AVATAR_CATALOG_JSON =
  '[{"code":"robot-amber","displayName":{"en":"Amber","ru":"\u042F\u043D\u0442\u0430\u0440\u044C"},"description":{"en":"A steady survey robot.","ru":"\u041D\u0430\u0434\u0451\u0436\u043D\u044B\u0439 \u0440\u043E\u0431\u043E\u0442-\u0440\u0430\u0437\u0432\u0435\u0434\u0447\u0438\u043A."},"accentColor":"#f2a93b"},{"code":"robot-cobalt","displayName":{"en":"Cobalt","ru":"\u041A\u043E\u0431\u0430\u043B\u044C\u0442"},"description":{"en":"A precise navigation robot.","ru":"\u0422\u043E\u0447\u043D\u044B\u0439 \u0440\u043E\u0431\u043E\u0442-\u043D\u0430\u0432\u0438\u0433\u0430\u0442\u043E\u0440."},"accentColor":"#4f8cff"},{"code":"robot-mint","displayName":{"en":"Mint","ru":"\u041C\u044F\u0442\u0430"},"description":{"en":"A curious science robot.","ru":"\u041B\u044E\u0431\u043E\u0437\u043D\u0430\u0442\u0435\u043B\u044C\u043D\u044B\u0439 \u0440\u043E\u0431\u043E\u0442-\u0438\u0441\u0441\u043B\u0435\u0434\u043E\u0432\u0430\u0442\u0435\u043B\u044C."},"accentColor":"#54c89a"}]'
var ONBOARDING_SHIP_MODEL_CATALOG_JSON =
  '[{"modelCode":"scout","name":{"en":"Scout","ru":"\u0420\u0430\u0437\u0432\u0435\u0434\u0447\u0438\u043A"},"description":{"en":"A balanced starter ship.","ru":"\u0423\u043D\u0438\u0432\u0435\u0440\u0441\u0430\u043B\u044C\u043D\u044B\u0439 \u0441\u0442\u0430\u0440\u0442\u043E\u0432\u044B\u0439 \u043A\u043E\u0440\u0430\u0431\u043B\u044C."}},{"modelCode":"cargo-skiff","name":{"en":"Cargo Skiff","ru":"\u0413\u0440\u0443\u0437\u043E\u0432\u043E\u0439 \u0431\u043E\u0442"},"description":{"en":"A compact ship built for hauling.","ru":"\u041A\u043E\u043C\u043F\u0430\u043A\u0442\u043D\u044B\u0439 \u043A\u043E\u0440\u0430\u0431\u043B\u044C \u0434\u043B\u044F \u043F\u0435\u0440\u0435\u0432\u043E\u0437\u043A\u0438 \u0433\u0440\u0443\u0437\u043E\u0432."}}]'
var ONBOARDING_TRAINING_STEPS_JSON =
  '[{"sequence":1,"code":"pilot-profile","title":{"en":"Set up your pilot","ru":"\u041D\u0430\u0441\u0442\u0440\u043E\u0439\u0442\u0435 \u043F\u0438\u043B\u043E\u0442\u0430"},"description":{"en":"Choose a robot avatar and a ship model.","ru":"\u0412\u044B\u0431\u0435\u0440\u0438\u0442\u0435 \u0440\u043E\u0431\u043E\u0442\u0430-\u0430\u0432\u0430\u0442\u0430\u0440\u0430 \u0438 \u043C\u043E\u0434\u0435\u043B\u044C \u043A\u043E\u0440\u0430\u0431\u043B\u044F."}},{"sequence":2,"code":"choose-world","title":{"en":"Choose a world","ru":"\u0412\u044B\u0431\u0435\u0440\u0438\u0442\u0435 \u043C\u0438\u0440"},"description":{"en":"Select an available world from the GameWorld catalog.","ru":"\u0412\u044B\u0431\u0435\u0440\u0438\u0442\u0435 \u0434\u043E\u0441\u0442\u0443\u043F\u043D\u044B\u0439 \u043C\u0438\u0440 \u0438\u0437 \u043A\u0430\u0442\u0430\u043B\u043E\u0433\u0430 \u0438\u0433\u0440\u043E\u0432\u044B\u0445 \u043C\u0438\u0440\u043E\u0432."}},{"sequence":3,"code":"learn-flight","title":{"en":"Learn to fly","ru":"\u041E\u0441\u0432\u043E\u0439\u0442\u0435 \u043F\u043E\u043B\u0451\u0442"},"description":{"en":"Pilot your ship and inspect nearby objects.","ru":"\u0423\u043F\u0440\u0430\u0432\u043B\u044F\u0439\u0442\u0435 \u043A\u043E\u0440\u0430\u0431\u043B\u0451\u043C \u0438 \u0438\u0437\u0443\u0447\u0438\u0442\u0435 \u043E\u0431\u044A\u0435\u043A\u0442\u044B \u043F\u043E\u0431\u043B\u0438\u0437\u043E\u0441\u0442\u0438."}},{"sequence":4,"code":"use-gates","title":{"en":"Travel between worlds","ru":"\u041F\u0443\u0442\u0435\u0448\u0435\u0441\u0442\u0432\u0443\u0439\u0442\u0435 \u043C\u0435\u0436\u0434\u0443 \u043C\u0438\u0440\u0430\u043C\u0438"},"description":{"en":"Use a jump gate to reach another world.","ru":"\u0418\u0441\u043F\u043E\u043B\u044C\u0437\u0443\u0439\u0442\u0435 \u0432\u0440\u0430\u0442\u0430, \u0447\u0442\u043E\u0431\u044B \u043F\u043E\u043F\u0430\u0441\u0442\u044C \u0432 \u0434\u0440\u0443\u0433\u043E\u0439 \u043C\u0438\u0440."}},{"sequence":5,"code":"start-production","title":{"en":"Build a supply chain","ru":"\u041D\u0430\u0441\u0442\u0440\u043E\u0439\u0442\u0435 \u043F\u0440\u043E\u0438\u0437\u0432\u043E\u0434\u0441\u0442\u0432\u043E"},"description":{"en":"Mine resources and configure your first production chain.","ru":"\u0414\u043E\u0431\u0443\u0434\u044C\u0442\u0435 \u0440\u0435\u0441\u0443\u0440\u0441\u044B \u0438 \u043D\u0430\u0441\u0442\u0440\u043E\u0439\u0442\u0435 \u043F\u0435\u0440\u0432\u0443\u044E \u043F\u0440\u043E\u0438\u0437\u0432\u043E\u0434\u0441\u0442\u0432\u0435\u043D\u043D\u0443\u044E \u0446\u0435\u043F\u043E\u0447\u043A\u0443."}}]'
var MMOOMM_DOMAIN_DATA = {
  objects: [
    {
      codename: FLIGHT_WORLD_CODE,
      name: localizedInput('Game World', '\u0418\u0433\u0440\u043E\u0432\u043E\u0439 \u043C\u0438\u0440'),
      components: [
        { codename: 'Code', dataType: 'STRING', required: true },
        { codename: 'NameEn', dataType: 'STRING', required: true },
        { codename: 'NameRu', dataType: 'STRING', required: true },
        { codename: 'IsDefault', dataType: 'BOOLEAN', required: true }
      ]
    },
    {
      codename: FLIGHT_GATE_CODE,
      name: localizedInput('Flight Gate', '\u041F\u0440\u044B\u0436\u043A\u043E\u0432\u044B\u0435 \u0432\u0440\u0430\u0442\u0430'),
      components: [
        { codename: 'Code', dataType: 'STRING', required: true },
        { codename: 'NameEn', dataType: 'STRING', required: true },
        { codename: 'NameRu', dataType: 'STRING', required: true },
        { codename: 'RouteCode', dataType: 'STRING', required: true },
        { codename: 'WorldId', dataType: 'REF', required: true, serverOwned: true, ref: { kind: 'object', codename: FLIGHT_WORLD_CODE } },
        {
          codename: 'DestinationWorldId',
          dataType: 'REF',
          required: true,
          serverOwned: true,
          ref: { kind: 'object', codename: FLIGHT_WORLD_CODE }
        },
        { codename: 'PositionX', dataType: 'NUMBER', required: true },
        { codename: 'PositionY', dataType: 'NUMBER', required: true },
        { codename: 'PositionZ', dataType: 'NUMBER', required: true },
        { codename: 'InteractionRange', dataType: 'NUMBER', precision: 15, required: true }
      ]
    },
    {
      codename: FLIGHT_SHIP_CODE,
      name: localizedInput('Flight Ship', '\u041A\u043E\u0440\u0430\u0431\u043B\u044C'),
      components: [
        { codename: 'NameEn', dataType: 'STRING', required: true, serverOwned: true },
        { codename: 'NameRu', dataType: 'STRING', required: true, serverOwned: true },
        { codename: 'OwnerUserId', dataType: 'STRING', required: true, serverOwned: true },
        { codename: 'WorldId', dataType: 'REF', required: true, serverOwned: true, ref: { kind: 'object', codename: FLIGHT_WORLD_CODE } },
        { codename: 'PositionX', dataType: 'NUMBER', required: true, serverOwned: true },
        { codename: 'PositionY', dataType: 'NUMBER', required: true, serverOwned: true },
        { codename: 'PositionZ', dataType: 'NUMBER', required: true, serverOwned: true },
        { codename: 'ActiveTransferId', dataType: 'STRING', serverOwned: true },
        { codename: 'ControllerId', dataType: 'STRING', serverOwned: true },
        { codename: 'ControllerFencingToken', dataType: 'NUMBER', precision: 15, required: true, serverOwned: true },
        { codename: 'ControllerAcquiredAtMs', dataType: 'NUMBER', precision: 15, serverOwned: true },
        { codename: 'ControllerExpiresAtMs', dataType: 'NUMBER', precision: 15, serverOwned: true },
        { codename: 'ControllerRenewedAtMs', dataType: 'NUMBER', precision: 15, serverOwned: true },
        { codename: 'ShipModelCode', dataType: 'STRING', serverOwned: true }
      ]
    },
    {
      codename: FLIGHT_GATE_TRANSFER_CODE,
      name: localizedInput(
        'Flight Gate Transfer',
        '\u041F\u0435\u0440\u0435\u0445\u043E\u0434 \u0447\u0435\u0440\u0435\u0437 \u0432\u0440\u0430\u0442\u0430'
      ),
      components: [
        { codename: 'ShipId', dataType: 'REF', required: true, serverOwned: true, ref: { kind: 'object', codename: FLIGHT_SHIP_CODE } },
        { codename: 'OwnerUserId', dataType: 'STRING', required: true, serverOwned: true },
        {
          codename: 'SourceWorldId',
          dataType: 'REF',
          required: true,
          serverOwned: true,
          ref: { kind: 'object', codename: FLIGHT_WORLD_CODE }
        },
        {
          codename: 'SourceGateId',
          dataType: 'REF',
          required: true,
          serverOwned: true,
          ref: { kind: 'object', codename: FLIGHT_GATE_CODE }
        },
        {
          codename: 'DestinationWorldId',
          dataType: 'REF',
          required: true,
          serverOwned: true,
          ref: { kind: 'object', codename: FLIGHT_WORLD_CODE }
        },
        {
          codename: 'DestinationGateId',
          dataType: 'REF',
          required: true,
          serverOwned: true,
          ref: { kind: 'object', codename: FLIGHT_GATE_CODE }
        },
        { codename: 'Status', dataType: 'STRING', required: true, serverOwned: true },
        { codename: 'ReservedAtMs', dataType: 'NUMBER', precision: 15, required: true, serverOwned: true },
        { codename: 'CommittedAtMs', dataType: 'NUMBER', precision: 15, serverOwned: true },
        { codename: 'RecoveringAtMs', dataType: 'NUMBER', precision: 15, serverOwned: true },
        { codename: 'ArrivedAtMs', dataType: 'NUMBER', precision: 15, serverOwned: true },
        { codename: 'CancelledAtMs', dataType: 'NUMBER', precision: 15, serverOwned: true }
      ]
    },
    {
      codename: PRODUCTION_CATALOG_CODE,
      name: localizedInput(
        'Production Catalog',
        '\u041A\u0430\u0442\u0430\u043B\u043E\u0433 \u043F\u0440\u043E\u0438\u0437\u0432\u043E\u0434\u0441\u0442\u0432\u0430'
      ),
      components: [
        { codename: 'Code', dataType: 'STRING', required: true },
        { codename: 'RecipeCatalogJson', dataType: 'STRING', required: true },
        { codename: 'StarterInventoryJson', dataType: 'STRING', required: true },
        { codename: 'WorldId', dataType: 'REF', required: true, ref: { kind: 'object', codename: FLIGHT_WORLD_CODE } }
      ]
    },
    {
      codename: PRODUCTION_FACILITY_CODE,
      name: localizedInput(
        'Production Facility',
        '\u041F\u0440\u043E\u0438\u0437\u0432\u043E\u0434\u0441\u0442\u0432\u0435\u043D\u043D\u0430\u044F \u043F\u043B\u043E\u0449\u0430\u0434\u043A\u0430'
      ),
      components: [
        { codename: 'Code', dataType: 'STRING', required: true, serverOwned: true },
        { codename: 'NameEn', dataType: 'STRING', required: true },
        { codename: 'NameRu', dataType: 'STRING', required: true },
        { codename: 'OwnerUserId', dataType: 'STRING', required: true, serverOwned: true },
        {
          codename: 'WorldId',
          dataType: 'REF',
          required: true,
          serverOwned: true,
          ref: { kind: 'object', codename: FLIGHT_WORLD_CODE }
        }
      ]
    },
    {
      codename: PRODUCTION_STATE_CODE,
      name: localizedInput(
        'Production State',
        '\u0421\u043E\u0441\u0442\u043E\u044F\u043D\u0438\u0435 \u043F\u0440\u043E\u0438\u0437\u0432\u043E\u0434\u0441\u0442\u0432\u0430'
      ),
      components: [
        { codename: 'OwnerUserId', dataType: 'STRING', required: true, serverOwned: true },
        {
          codename: 'FacilityId',
          dataType: 'REF',
          required: true,
          serverOwned: true,
          ref: { kind: 'object', codename: PRODUCTION_FACILITY_CODE }
        },
        { codename: 'WorldId', dataType: 'REF', required: true, serverOwned: true, ref: { kind: 'object', codename: FLIGHT_WORLD_CODE } },
        { codename: 'Revision', dataType: 'NUMBER', precision: 15, required: true, serverOwned: true },
        { codename: 'StateJson', dataType: 'STRING', required: true, serverOwned: true }
      ]
    },
    {
      codename: PLANETARY_SITE_CODE,
      name: localizedInput(
        'Orbital factory site',
        '\u041E\u0440\u0431\u0438\u0442\u0430\u043B\u044C\u043D\u0430\u044F \u043F\u0440\u043E\u0438\u0437\u0432\u043E\u0434\u0441\u0442\u0432\u0435\u043D\u043D\u0430\u044F \u043F\u043B\u043E\u0449\u0430\u0434\u043A\u0430'
      ),
      components: [
        { codename: 'Code', dataType: 'STRING', required: true, serverOwned: true },
        { codename: 'NameEn', dataType: 'STRING', required: true, serverOwned: true },
        { codename: 'NameRu', dataType: 'STRING', required: true, serverOwned: true },
        {
          codename: 'WorldId',
          dataType: 'REF',
          required: true,
          serverOwned: true,
          ref: { kind: 'object', codename: FLIGHT_WORLD_CODE }
        },
        { codename: 'BlueprintJson', dataType: 'STRING', required: true, serverOwned: true },
        { codename: 'StarterSupplyJson', dataType: 'STRING', required: true, serverOwned: true }
      ]
    },
    {
      codename: REMOTE_FACTORY_STATE_CODE,
      name: localizedInput(
        'Remote factory state',
        '\u0421\u043E\u0441\u0442\u043E\u044F\u043D\u0438\u0435 \u0443\u0434\u0430\u043B\u0451\u043D\u043D\u043E\u0439 \u0444\u0430\u0431\u0440\u0438\u043A\u0438'
      ),
      components: [
        { codename: 'OwnerUserId', dataType: 'STRING', required: true, serverOwned: true },
        { codename: 'WorldId', dataType: 'REF', required: true, serverOwned: true, ref: { kind: 'object', codename: FLIGHT_WORLD_CODE } },
        {
          codename: 'PlanetarySiteId',
          dataType: 'REF',
          required: true,
          serverOwned: true,
          ref: { kind: 'object', codename: PLANETARY_SITE_CODE }
        },
        { codename: 'Revision', dataType: 'NUMBER', precision: 15, required: true, serverOwned: true },
        { codename: 'StateJson', dataType: 'STRING', required: true, serverOwned: true }
      ]
    },
    {
      codename: LOGISTICS_STATE_CODE,
      name: localizedInput(
        'Logistics State',
        '\u0421\u043E\u0441\u0442\u043E\u044F\u043D\u0438\u0435 \u043B\u043E\u0433\u0438\u0441\u0442\u0438\u043A\u0438'
      ),
      components: [
        { codename: 'OwnerUserId', dataType: 'STRING', required: true, serverOwned: true },
        { codename: 'CarrierId', dataType: 'REF', required: true, serverOwned: true, ref: { kind: 'object', codename: FLIGHT_SHIP_CODE } },
        {
          codename: 'SourceLocationId',
          dataType: 'REF',
          required: true,
          serverOwned: true,
          ref: { kind: 'object', codename: FLIGHT_WORLD_CODE }
        },
        { codename: 'Revision', dataType: 'NUMBER', precision: 15, required: true, serverOwned: true },
        { codename: 'StateJson', dataType: 'STRING', required: true, serverOwned: true }
      ]
    },
    {
      codename: LOGISTICS_INVENTORY_STATE_CODE,
      name: localizedInput(
        'Logistics Inventory State',
        '\u0421\u043E\u0441\u0442\u043E\u044F\u043D\u0438\u0435 \u0437\u0430\u043F\u0430\u0441\u043E\u0432 \u043B\u043E\u0433\u0438\u0441\u0442\u0438\u043A\u0438'
      ),
      components: [
        { codename: 'OwnerUserId', dataType: 'STRING', required: true, serverOwned: true },
        {
          codename: 'LocationId',
          dataType: 'REF',
          required: true,
          serverOwned: true,
          ref: { kind: 'object', codename: FLIGHT_WORLD_CODE }
        },
        { codename: 'StockJson', dataType: 'STRING', required: true, serverOwned: true },
        { codename: 'UpdatedAtMs', dataType: 'NUMBER', precision: 15, required: true, serverOwned: true }
      ]
    },
    {
      codename: ORGANIZATION_CODE,
      name: localizedInput('Organization', '\u041E\u0440\u0433\u0430\u043D\u0438\u0437\u0430\u0446\u0438\u044F'),
      components: [
        { codename: 'Name', dataType: 'STRING', required: true, serverOwned: true },
        { codename: 'Description', dataType: 'STRING', serverOwned: true },
        { codename: 'OwnerUserId', dataType: 'STRING', required: true, serverOwned: true },
        { codename: 'Revision', dataType: 'NUMBER', precision: 15, required: true, serverOwned: true },
        { codename: 'StorageCapacityUnits', dataType: 'NUMBER', precision: 15, required: true, serverOwned: true },
        { codename: 'MaximumMembers', dataType: 'NUMBER', precision: 15, required: true, serverOwned: true },
        { codename: 'MaximumPendingInvitations', dataType: 'NUMBER', precision: 15, required: true, serverOwned: true },
        { codename: 'InvitationLifetimeMs', dataType: 'NUMBER', precision: 15, required: true, serverOwned: true },
        { codename: 'CreatedAtMs', dataType: 'NUMBER', precision: 15, required: true, serverOwned: true }
      ]
    },
    {
      codename: ORGANIZATION_MEMBER_CODE,
      name: localizedInput(
        'Organization Member',
        '\u0423\u0447\u0430\u0441\u0442\u043D\u0438\u043A \u043E\u0440\u0433\u0430\u043D\u0438\u0437\u0430\u0446\u0438\u0438'
      ),
      components: [
        {
          codename: 'OrganizationId',
          dataType: 'REF',
          required: true,
          serverOwned: true,
          ref: { kind: 'object', codename: ORGANIZATION_CODE }
        },
        { codename: 'UserId', dataType: 'STRING', required: true, serverOwned: true },
        { codename: 'Role', dataType: 'STRING', required: true, serverOwned: true },
        { codename: 'Status', dataType: 'STRING', required: true, serverOwned: true },
        { codename: 'JoinedAtMs', dataType: 'NUMBER', precision: 15, required: true, serverOwned: true },
        { codename: 'RemovedAtMs', dataType: 'NUMBER', precision: 15, serverOwned: true }
      ]
    },
    {
      codename: ORGANIZATION_INVITATION_CODE,
      name: localizedInput(
        'Organization Invitation',
        '\u041F\u0440\u0438\u0433\u043B\u0430\u0448\u0435\u043D\u0438\u0435 \u0432 \u043E\u0440\u0433\u0430\u043D\u0438\u0437\u0430\u0446\u0438\u044E'
      ),
      components: [
        {
          codename: 'OrganizationId',
          dataType: 'REF',
          required: true,
          serverOwned: true,
          ref: { kind: 'object', codename: ORGANIZATION_CODE }
        },
        { codename: 'InvitedUserId', dataType: 'STRING', required: true, serverOwned: true },
        { codename: 'InvitedByUserId', dataType: 'STRING', required: true, serverOwned: true },
        { codename: 'Role', dataType: 'STRING', required: true, serverOwned: true },
        { codename: 'Status', dataType: 'STRING', required: true, serverOwned: true },
        { codename: 'CreatedAtMs', dataType: 'NUMBER', precision: 15, required: true, serverOwned: true },
        { codename: 'ExpiresAtMs', dataType: 'NUMBER', precision: 15, required: true, serverOwned: true },
        { codename: 'AcceptedAtMs', dataType: 'NUMBER', precision: 15, serverOwned: true },
        { codename: 'RevokedAtMs', dataType: 'NUMBER', precision: 15, serverOwned: true }
      ]
    },
    {
      codename: ORGANIZATION_STORAGE_ITEM_CODE,
      name: localizedInput(
        'Organization Storage Item',
        '\u041F\u0440\u0435\u0434\u043C\u0435\u0442 \u043D\u0430 \u0441\u043A\u043B\u0430\u0434\u0435 \u043E\u0440\u0433\u0430\u043D\u0438\u0437\u0430\u0446\u0438\u0438'
      ),
      components: [
        {
          codename: 'OrganizationId',
          dataType: 'REF',
          required: true,
          serverOwned: true,
          ref: { kind: 'object', codename: ORGANIZATION_CODE }
        },
        {
          codename: 'ItemDefinitionId',
          dataType: 'REF',
          required: true,
          serverOwned: true,
          ref: { kind: 'object', codename: 'MmoommItemDefinition' }
        },
        { codename: 'ResourceCode', dataType: 'STRING', required: true, serverOwned: true },
        { codename: 'UnitCode', dataType: 'STRING', required: true, serverOwned: true },
        { codename: 'Quantity', dataType: 'NUMBER', precision: 15, required: true, serverOwned: true },
        { codename: 'Revision', dataType: 'NUMBER', precision: 15, required: true, serverOwned: true },
        { codename: 'UpdatedAtMs', dataType: 'NUMBER', precision: 15, required: true, serverOwned: true }
      ]
    },
    {
      codename: ORGANIZATION_JOURNAL_ENTRY_CODE,
      name: localizedInput(
        'Organization Audit Entry',
        '\u0417\u0430\u043F\u0438\u0441\u044C \u0430\u0443\u0434\u0438\u0442\u0430 \u043E\u0440\u0433\u0430\u043D\u0438\u0437\u0430\u0446\u0438\u0438'
      ),
      components: [
        {
          codename: 'OrganizationId',
          dataType: 'REF',
          required: true,
          serverOwned: true,
          ref: { kind: 'object', codename: ORGANIZATION_CODE }
        },
        { codename: 'ActorUserId', dataType: 'STRING', required: true, serverOwned: true },
        { codename: 'OperationId', dataType: 'STRING', required: true, serverOwned: true },
        { codename: 'RequestFingerprint', dataType: 'STRING', required: true, serverOwned: true },
        { codename: 'EventType', dataType: 'STRING', required: true, serverOwned: true },
        { codename: 'TargetUserId', dataType: 'STRING', serverOwned: true },
        {
          codename: 'ItemDefinitionId',
          dataType: 'REF',
          serverOwned: true,
          ref: { kind: 'object', codename: 'MmoommItemDefinition' }
        },
        { codename: 'ResourceCode', dataType: 'STRING', serverOwned: true },
        { codename: 'UnitCode', dataType: 'STRING', serverOwned: true },
        { codename: 'Quantity', dataType: 'NUMBER', precision: 15, serverOwned: true },
        { codename: 'ResultJson', dataType: 'STRING', required: true, serverOwned: true },
        { codename: 'OccurredAtMs', dataType: 'NUMBER', precision: 15, required: true, serverOwned: true }
      ]
    },
    {
      codename: ORGANIZATION_RULES_CODE,
      name: localizedInput(
        'Organization Rules',
        '\u041F\u0440\u0430\u0432\u0438\u043B\u0430 \u043E\u0440\u0433\u0430\u043D\u0438\u0437\u0430\u0446\u0438\u0439'
      ),
      components: [
        { codename: 'Code', dataType: 'STRING', required: true },
        { codename: 'DefaultStorageCapacityUnits', dataType: 'NUMBER', precision: 15, required: true },
        { codename: 'MaximumStorageCapacityUnits', dataType: 'NUMBER', precision: 15, required: true },
        { codename: 'MaximumMembers', dataType: 'NUMBER', precision: 15, required: true },
        { codename: 'MaximumPendingInvitations', dataType: 'NUMBER', precision: 15, required: true },
        { codename: 'InvitationLifetimeMs', dataType: 'NUMBER', precision: 15, required: true }
      ]
    },
    {
      codename: PLAYER_PROFILE_CODE,
      name: localizedInput('Player Profile', '\u041F\u0440\u043E\u0444\u0438\u043B\u044C \u0438\u0433\u0440\u043E\u043A\u0430'),
      components: [
        { codename: 'OwnerUserId', dataType: 'STRING', required: true, serverOwned: true },
        { codename: 'Revision', dataType: 'NUMBER', precision: 15, required: true, serverOwned: true },
        { codename: 'StateJson', dataType: 'STRING', required: true, serverOwned: true }
      ]
    },
    {
      codename: ONBOARDING_CATALOG_CODE,
      name: localizedInput(
        'Onboarding Catalog',
        '\u041A\u0430\u0442\u0430\u043B\u043E\u0433 \u043E\u0431\u0443\u0447\u0435\u043D\u0438\u044F'
      ),
      components: [
        { codename: 'Code', dataType: 'STRING', required: true, serverOwned: true },
        { codename: 'AvatarCatalogJson', dataType: 'STRING', required: true, serverOwned: true },
        { codename: 'ShipModelCatalogJson', dataType: 'STRING', required: true, serverOwned: true },
        { codename: 'TrainingStepsJson', dataType: 'STRING', required: true, serverOwned: true }
      ]
    },
    {
      codename: MISSION_CATALOG_CODE,
      name: localizedInput('Mission Catalog', '\u041A\u0430\u0442\u0430\u043B\u043E\u0433 \u043C\u0438\u0441\u0441\u0438\u0439'),
      components: [
        { codename: 'Code', dataType: 'STRING', required: true },
        { codename: 'TitleEn', dataType: 'STRING', required: true },
        { codename: 'TitleRu', dataType: 'STRING', required: true },
        { codename: 'DescriptionEn', dataType: 'STRING', required: true },
        { codename: 'DescriptionRu', dataType: 'STRING', required: true },
        { codename: 'WorldId', dataType: 'REF', required: true, ref: { kind: 'object', codename: FLIGHT_WORLD_CODE } },
        { codename: 'ObjectivesJson', dataType: 'STRING', required: true },
        { codename: 'RewardsJson', dataType: 'STRING', required: true },
        { codename: 'SortOrder', dataType: 'NUMBER', precision: 15, required: true }
      ]
    },
    {
      codename: PLAYER_MISSION_CODE,
      name: localizedInput('Player Mission', '\u041C\u0438\u0441\u0441\u0438\u044F \u0438\u0433\u0440\u043E\u043A\u0430'),
      components: [
        { codename: 'OwnerUserId', dataType: 'STRING', required: true, serverOwned: true },
        {
          codename: 'MissionCatalogId',
          dataType: 'REF',
          required: true,
          serverOwned: true,
          ref: { kind: 'object', codename: MISSION_CATALOG_CODE }
        },
        { codename: 'Status', dataType: 'STRING', required: true, serverOwned: true },
        { codename: 'ProgressJson', dataType: 'STRING', required: true, serverOwned: true },
        { codename: 'Revision', dataType: 'NUMBER', precision: 15, required: true, serverOwned: true },
        { codename: 'AcceptedAtMs', dataType: 'NUMBER', precision: 15, serverOwned: true },
        { codename: 'CompletedAtMs', dataType: 'NUMBER', precision: 15, serverOwned: true },
        { codename: 'ClaimedAtMs', dataType: 'NUMBER', precision: 15, serverOwned: true }
      ]
    },
    {
      codename: MISSION_JOURNAL_ENTRY_CODE,
      name: localizedInput(
        'Mission Journal Entry',
        '\u0417\u0430\u043F\u0438\u0441\u044C \u0436\u0443\u0440\u043D\u0430\u043B\u0430 \u043C\u0438\u0441\u0441\u0438\u0439'
      ),
      components: [
        { codename: 'OwnerUserId', dataType: 'STRING', required: true, serverOwned: true },
        {
          codename: 'MissionCatalogId',
          dataType: 'REF',
          required: true,
          serverOwned: true,
          ref: { kind: 'object', codename: MISSION_CATALOG_CODE }
        },
        { codename: 'EventType', dataType: 'STRING', required: true, serverOwned: true },
        { codename: 'MessageEn', dataType: 'STRING', required: true, serverOwned: true },
        { codename: 'MessageRu', dataType: 'STRING', required: true, serverOwned: true },
        { codename: 'MetadataJson', dataType: 'STRING', required: true, serverOwned: true },
        { codename: 'OccurredAtMs', dataType: 'NUMBER', precision: 15, required: true, serverOwned: true }
      ]
    },
    ...SHIP_OPERATIONS_DOMAIN_DATA.objects,
    ...SUPPORTING_SYSTEMS_DOMAIN_DATA.objects
  ],
  rows: [
    {
      objectCodename: FLIGHT_WORLD_CODE,
      key: 'sol',
      data: {
        Code: 'SOL',
        NameEn: 'Sol System',
        NameRu: '\u0421\u0438\u0441\u0442\u0435\u043C\u0430 \u0421\u043E\u043B\u043D\u0446\u0430',
        IsDefault: true
      }
    },
    {
      objectCodename: FLIGHT_WORLD_CODE,
      key: 'frontier',
      data: {
        Code: 'FRONTIER',
        NameEn: 'Frontier Reach',
        NameRu: '\u041F\u043E\u0433\u0440\u0430\u043D\u0438\u0447\u044C\u0435',
        IsDefault: false
      }
    },
    {
      objectCodename: FLIGHT_WORLD_CODE,
      key: 'nebula',
      data: {
        Code: 'NEBULA',
        NameEn: 'Nebula Expanse',
        NameRu: '\u0422\u0443\u043C\u0430\u043D\u043D\u0430\u044F \u0434\u0430\u043B\u044C',
        IsDefault: false
      }
    },
    {
      objectCodename: FLIGHT_GATE_CODE,
      key: 'sol-frontier',
      data: {
        Code: 'GATE-SOL-FRONTIER',
        NameEn: 'Frontier Gate',
        NameRu: '\u0412\u0440\u0430\u0442\u0430 \u0432 \u041F\u043E\u0433\u0440\u0430\u043D\u0438\u0447\u044C\u0435',
        RouteCode: 'SOL-FRONTIER',
        WorldId: { $objectRef: { objectCodename: FLIGHT_WORLD_CODE, key: 'sol' } },
        DestinationWorldId: { $objectRef: { objectCodename: FLIGHT_WORLD_CODE, key: 'frontier' } },
        PositionX: 120,
        PositionY: 0,
        PositionZ: 0,
        InteractionRange: FLIGHT_GATE_INTERACTION_RANGE_METERS
      }
    },
    {
      objectCodename: FLIGHT_GATE_CODE,
      key: 'frontier-sol',
      data: {
        Code: 'GATE-FRONTIER-SOL',
        NameEn: 'Sol Gate',
        NameRu: '\u0412\u0440\u0430\u0442\u0430 \u043A \u0421\u043E\u043B\u043D\u0446\u0443',
        RouteCode: 'SOL-FRONTIER',
        WorldId: { $objectRef: { objectCodename: FLIGHT_WORLD_CODE, key: 'frontier' } },
        DestinationWorldId: { $objectRef: { objectCodename: FLIGHT_WORLD_CODE, key: 'sol' } },
        PositionX: -120,
        PositionY: 0,
        PositionZ: 0,
        InteractionRange: FLIGHT_GATE_INTERACTION_RANGE_METERS
      }
    },
    {
      objectCodename: FLIGHT_GATE_CODE,
      key: 'frontier-nebula',
      data: {
        Code: 'GATE-FRONTIER-NEBULA',
        NameEn: 'Nebula Gate',
        NameRu: '\u0412\u0440\u0430\u0442\u0430 \u0432 \u0422\u0443\u043C\u0430\u043D\u043D\u0443\u044E \u0434\u0430\u043B\u044C',
        RouteCode: 'FRONTIER-NEBULA',
        WorldId: { $objectRef: { objectCodename: FLIGHT_WORLD_CODE, key: 'frontier' } },
        DestinationWorldId: { $objectRef: { objectCodename: FLIGHT_WORLD_CODE, key: 'nebula' } },
        PositionX: 240,
        PositionY: 0,
        PositionZ: 0,
        InteractionRange: FLIGHT_GATE_INTERACTION_RANGE_METERS
      }
    },
    {
      objectCodename: FLIGHT_GATE_CODE,
      key: 'nebula-frontier',
      data: {
        Code: 'GATE-NEBULA-FRONTIER',
        NameEn: 'Frontier Gate',
        NameRu: '\u0412\u0440\u0430\u0442\u0430 \u0432 \u041F\u043E\u0433\u0440\u0430\u043D\u0438\u0447\u044C\u0435',
        RouteCode: 'FRONTIER-NEBULA',
        WorldId: { $objectRef: { objectCodename: FLIGHT_WORLD_CODE, key: 'nebula' } },
        DestinationWorldId: { $objectRef: { objectCodename: FLIGHT_WORLD_CODE, key: 'frontier' } },
        PositionX: -240,
        PositionY: 0,
        PositionZ: 0,
        InteractionRange: FLIGHT_GATE_INTERACTION_RANGE_METERS
      }
    },
    {
      objectCodename: PRODUCTION_CATALOG_CODE,
      key: 'starter',
      data: {
        Code: PRODUCTION_CATALOG_ROW_CODE,
        RecipeCatalogJson: PRODUCTION_RECIPE_CATALOG_JSON,
        StarterInventoryJson: PRODUCTION_STARTER_INVENTORY_JSON,
        WorldId: { $objectRef: { objectCodename: FLIGHT_WORLD_CODE, key: 'sol' } }
      }
    },
    {
      objectCodename: PLANETARY_SITE_CODE,
      key: 'mars-orbital-works',
      data: {
        Code: 'MARS_ORBIT',
        NameEn: 'Mars Orbital Works',
        NameRu:
          '\u041E\u0440\u0431\u0438\u0442\u0430\u043B\u044C\u043D\u044B\u0435 \u043C\u0430\u0441\u0442\u0435\u0440\u0441\u043A\u0438\u0435 \u041C\u0430\u0440\u0441\u0430',
        WorldId: { $objectRef: { objectCodename: FLIGHT_WORLD_CODE, key: 'sol' } },
        BlueprintJson:
          '{"recipe":{"inputPerCycle":{"ORE":2},"outputResourceId":"ALLOY","outputUnitsPerCycle":1,"powerPerCycle":1,"fuelPerCycle":1,"productionCyclesPerHour":3600},"limits":{"inputBufferCapacityUnits":80,"powerCapacityUnits":100,"fuelCapacityUnits":100,"outputBufferCapacityUnits":40,"maxQueuedCycles":80,"maxOfflineProgressMs":604800000}}',
        StarterSupplyJson: '{"resources":{"ORE":24},"powerUnits":40,"fuelUnits":40}'
      }
    },
    {
      objectCodename: PLANETARY_SITE_CODE,
      key: 'europa-research-orbit',
      data: {
        Code: 'EUROPA_ORBIT',
        NameEn: 'Europa Research Orbit',
        NameRu:
          '\u0418\u0441\u0441\u043B\u0435\u0434\u043E\u0432\u0430\u0442\u0435\u043B\u044C\u0441\u043A\u0430\u044F \u043E\u0440\u0431\u0438\u0442\u0430 \u0415\u0432\u0440\u043E\u043F\u044B',
        WorldId: { $objectRef: { objectCodename: FLIGHT_WORLD_CODE, key: 'sol' } },
        BlueprintJson:
          '{"recipe":{"inputPerCycle":{"ORE":1},"outputResourceId":"ALLOY","outputUnitsPerCycle":1,"powerPerCycle":2,"fuelPerCycle":1,"productionCyclesPerHour":2400},"limits":{"inputBufferCapacityUnits":100,"powerCapacityUnits":120,"fuelCapacityUnits":100,"outputBufferCapacityUnits":60,"maxQueuedCycles":100,"maxOfflineProgressMs":604800000}}',
        StarterSupplyJson: '{"resources":{"ORE":32},"powerUnits":60,"fuelUnits":40}'
      }
    },
    {
      objectCodename: PLANETARY_SITE_CODE,
      key: 'kestrel-industrial-orbit',
      data: {
        Code: 'KESTREL_ORBIT',
        NameEn: 'Kestrel Industrial Orbit',
        NameRu:
          '\u041F\u0440\u043E\u043C\u044B\u0448\u043B\u0435\u043D\u043D\u0430\u044F \u043E\u0440\u0431\u0438\u0442\u0430 \u041A\u0435\u0441\u0442\u0440\u0435\u043B\u0430',
        WorldId: { $objectRef: { objectCodename: FLIGHT_WORLD_CODE, key: 'frontier' } },
        BlueprintJson:
          '{"recipe":{"inputPerCycle":{"ORE":3},"outputResourceId":"ALLOY","outputUnitsPerCycle":2,"powerPerCycle":2,"fuelPerCycle":2,"productionCyclesPerHour":1800},"limits":{"inputBufferCapacityUnits":120,"powerCapacityUnits":160,"fuelCapacityUnits":120,"outputBufferCapacityUnits":80,"maxQueuedCycles":80,"maxOfflineProgressMs":604800000}}',
        StarterSupplyJson: '{"resources":{"ORE":36},"powerUnits":80,"fuelUnits":60}'
      }
    },
    {
      objectCodename: ORGANIZATION_RULES_CODE,
      key: 'baseline',
      data: {
        Code: 'baseline',
        DefaultStorageCapacityUnits: 1e4,
        MaximumStorageCapacityUnits: 1e5,
        MaximumMembers: 100,
        MaximumPendingInvitations: 100,
        InvitationLifetimeMs: 6048e5
      }
    },
    {
      objectCodename: ONBOARDING_CATALOG_CODE,
      key: 'starter',
      data: {
        Code: 'starter',
        AvatarCatalogJson: ONBOARDING_AVATAR_CATALOG_JSON,
        ShipModelCatalogJson: ONBOARDING_SHIP_MODEL_CATALOG_JSON,
        TrainingStepsJson: ONBOARDING_TRAINING_STEPS_JSON
      }
    },
    {
      objectCodename: MISSION_CATALOG_CODE,
      key: 'visit-frontier',
      data: {
        Code: 'visit-frontier',
        TitleEn: 'A Door to the Frontier',
        TitleRu: '\u0414\u043E\u0440\u043E\u0433\u0430 \u043D\u0430 \u043E\u043A\u0440\u0430\u0438\u043D\u0443',
        DescriptionEn: 'Travel through the Sol gate and arrive in the Frontier Reach.',
        DescriptionRu:
          '\u041F\u0440\u043E\u0439\u0434\u0438\u0442\u0435 \u0447\u0435\u0440\u0435\u0437 \u0432\u0440\u0430\u0442\u0430 \u0421\u043E\u043B\u043D\u0446\u0430 \u0438 \u0434\u043E\u0431\u0435\u0440\u0438\u0442\u0435\u0441\u044C \u0434\u043E \u041F\u043E\u0433\u0440\u0430\u043D\u0438\u0447\u044C\u044F.',
        WorldId: { $objectRef: { objectCodename: FLIGHT_WORLD_CODE, key: 'frontier' } },
        ObjectivesJson: '[{"id":"visit-frontier","type":"visit-world","worldCode":"FRONTIER","target":1}]',
        RewardsJson: '{"credits":150}',
        SortOrder: 10
      }
    },
    {
      objectCodename: MISSION_CATALOG_CODE,
      key: 'mine-alloy-ore',
      data: {
        Code: 'mine-alloy-ore',
        TitleEn: 'First Ore Contract',
        TitleRu:
          '\u041F\u0435\u0440\u0432\u044B\u0439 \u043A\u043E\u043D\u0442\u0440\u0430\u043A\u0442 \u043D\u0430 \u0440\u0443\u0434\u0443',
        DescriptionEn: 'Mine four kilograms of ore with your ship mining laser.',
        DescriptionRu:
          '\u0414\u043E\u0431\u0443\u0434\u044C\u0442\u0435 \u043A\u043E\u0440\u0430\u0431\u0435\u043B\u044C\u043D\u044B\u043C \u043B\u0430\u0437\u0435\u0440\u043E\u043C \u0447\u0435\u0442\u044B\u0440\u0435 \u043A\u0438\u043B\u043E\u0433\u0440\u0430\u043C\u043C\u0430 \u0440\u0443\u0434\u044B.',
        WorldId: { $objectRef: { objectCodename: FLIGHT_WORLD_CODE, key: 'sol' } },
        ObjectivesJson: '[{"id":"mine-ore","type":"mine-item","itemCode":"ORE","target":4}]',
        RewardsJson: '{"credits":100}',
        SortOrder: 20
      }
    },
    {
      objectCodename: MISSION_CATALOG_CODE,
      key: 'smelt-alloy',
      data: {
        Code: 'smelt-alloy',
        TitleEn: 'A Working Supply Line',
        TitleRu:
          '\u0420\u0430\u0431\u043E\u0447\u0430\u044F \u0446\u0435\u043F\u043E\u0447\u043A\u0430 \u043F\u043E\u0441\u0442\u0430\u0432\u043E\u043A',
        DescriptionEn: 'Complete one smelting batch at your production facility.',
        DescriptionRu:
          '\u0417\u0430\u0432\u0435\u0440\u0448\u0438\u0442\u0435 \u043E\u0434\u043D\u0443 \u043F\u043B\u0430\u0432\u0438\u043B\u044C\u043D\u0443\u044E \u043F\u0430\u0440\u0442\u0438\u044E \u043D\u0430 \u043F\u0440\u043E\u0438\u0437\u0432\u043E\u0434\u0441\u0442\u0432\u0435\u043D\u043D\u043E\u0439 \u043F\u043B\u043E\u0449\u0430\u0434\u043A\u0435.',
        WorldId: { $objectRef: { objectCodename: FLIGHT_WORLD_CODE, key: 'sol' } },
        ObjectivesJson: '[{"id":"smelt-alloy","type":"complete-recipe","recipeCode":"smelt-ore","target":1}]',
        RewardsJson: '{"credits":250}',
        SortOrder: 30
      }
    },
    ...SHIP_OPERATIONS_DOMAIN_DATA.rows,
    ...SUPPORTING_SYSTEMS_DOMAIN_DATA.rows
  ]
}

// packages/authoring/src/generator/data.ts
var STABLE_TIMESTAMP = '1970-01-01T00:00:00.000Z'
var SPACE_SECTION_CODENAME = 'FlightWorld'
var VISUAL_LINKUP_LAB_SECTION_CODENAME = 'VisualLinkupLab'
var WELCOME_SECTION_CODENAME = 'WelcomePage'
var APP_RUNTIME_TIMEOUT = 18e4
var NOMENCLATURE_CODE = 'Nomenclature'
var WALLET_CODE = 'Wallet'
var OPERATION_CODE = 'Operation'
var OPERATION_TYPE_ENUM = 'OperationType'
var UNIT_ENUM = 'Unit'
var ECONOMY_CONSTANTS_CODE = 'EconomyConstants'
var WALLET_LEDGER_CODE = 'WalletLedger'
var INVENTORY_LEDGER_CODE = 'InventoryLedger'
var ECONOMY_POSTING_MODULE_CODE = 'mmoomm-economy-posting-module'
var ECONOMY_POSTING_MODULE_NAME = {
  en: 'Mmoomm Economy Posting Module',
  ru: '\u041C\u043E\u0434\u0443\u043B\u044C \u043F\u0440\u043E\u0432\u0435\u0434\u0435\u043D\u0438\u044F \u043E\u043F\u0435\u0440\u0430\u0446\u0438\u0439 \u044D\u043A\u043E\u043D\u043E\u043C\u0438\u043A\u0438 MMOOMM'
}
var ASTEROID_CODE = 'Asteroid'
var ASTEROID_STATUS_ENUM = 'AsteroidStatus'
var MINING_CONSTANTS_CODE = 'MiningConstants'
var MINING_RADIUS_METERS = 80
var MINING_COOLDOWN_MS = 350
var CHUNKS_PER_HIT_MIN = 1
var CHUNKS_PER_HIT_MAX = 3
var CHUNK_MASS_MIN_KG = 0.8
var CHUNK_MASS_MAX_KG = 3.2
var CHUNK_MASS_SKEW = 1.6
var CHUNK_VISUAL_LIFETIME_MS = 900
var MINING_STATE_POLL_MS = 2e3
var CURRENCY_CODE = 'CR'
var STARTING_BALANCE = 1e3
var STARTING_ORE_KG = 10
var ORE_PRICE_PER_KG = 10
var FUEL_PRICE_PER_LITER = 5
var MAX_CARGO_MASS_KG = 100
var MARKET_RADIUS_METERS = 80
var localizedText = (en, ru, primary = 'en') => ({
  _schema: '1',
  locales: {
    en: { content: en, version: 1, isActive: true, createdAt: STABLE_TIMESTAMP, updatedAt: STABLE_TIMESTAMP },
    ru: { content: ru, version: 1, isActive: true, createdAt: STABLE_TIMESTAMP, updatedAt: STABLE_TIMESTAMP }
  },
  _primary: primary
})
var MMOOMM_PLATFORM_COMPATIBILITY = {
  platformRevision: '62cc34c4315a8fc9283ce4dc67539a8daa1ffeb2',
  editor: 'v2.30.4',
  // Baseline profile. A Platformo host injects its current revision and lock
  // fingerprint when preparing an integration plan.
  editorBuildLockHash: 'sha256:fd1a6bb914290a43198473b94f1ec0f01e59bd6a5a116898320491023bfe1f0c',
  runtimeEngine: '2.21.4',
  colyseusProtocol: 2
}
var MMOOMM_AUTHORING_PROJECT = {
  codename: 'mmoomm_authoring',
  name: localizedInput('MMOOMM Authoring', 'MMOOMM Authoring'),
  manifestFile: 'packages/authoring/projects/mmoomm-authoring/manifest.json',
  defaultSceneCodename: 'main-scene'
}
var MMOOMM_VISUAL_LINKUP_LAB_PROJECT = {
  codename: 'mmoomm_visual_linkup_lab',
  name: localizedInput('MMOOMM Visual Linkup Lab', 'MMOOMM Visual Linkup Lab'),
  manifestFile: 'packages/authoring/projects/visual-linkup-lab/manifest.json',
  defaultSceneCodename: 'main-scene'
}
var MMOOMM_RUNTIME_MODULES = [
  {
    codename: 'flight-math',
    name: localizedInput(
      'Flight Math',
      '\u041C\u0430\u0442\u0435\u043C\u0430\u0442\u0438\u043A\u0430 \u043F\u043E\u043B\u0451\u0442\u0430'
    ),
    role: 'library',
    scope: 'general',
    capabilities: [],
    file: 'packages/authoring/projects/mmoomm-authoring/scripts/libraries/flight-math.ts'
  },
  {
    codename: 'fixed-tick-flight-runtime',
    name: localizedInput(
      'Fixed Tick Flight Runtime',
      'Runtime \u043F\u043E\u043B\u0451\u0442\u0430 \u0441 \u0444\u0438\u043A\u0441\u0438\u0440\u043E\u0432\u0430\u043D\u043D\u044B\u043C \u0448\u0430\u0433\u043E\u043C'
    ),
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
]
var MMOOMM_GENERATOR_DEFINITION = {
  metahub: {
    name: localizedInput('Universo MMOOMM', 'Universo MMOOMM'),
    description: localizedInput(
      'Browser-authored MMOOMM metahub with PlayCanvas Editor authoring data and Colyseus runtime.',
      '\u0421\u043E\u0437\u0434\u0430\u043D\u043D\u044B\u0439 \u0447\u0435\u0440\u0435\u0437 \u0431\u0440\u0430\u0443\u0437\u0435\u0440 \u043C\u0435\u0442\u0430\u0445\u0430\u0431 MMOOMM \u0441 \u0434\u0430\u043D\u043D\u044B\u043C\u0438 PlayCanvas Editor \u0438 runtime Colyseus.'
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
    {
      codename: SPACE_SECTION_CODENAME,
      name: localizedInput('Space', '\u041A\u043E\u0441\u043C\u043E\u0441'),
      showInMenu: true,
      menuIcon: 'apps'
    },
    {
      codename: VISUAL_LINKUP_LAB_SECTION_CODENAME,
      name: localizedInput(
        'Visual Linkup Lab',
        '\u0412\u0438\u0437\u0443\u0430\u043B\u044C\u043D\u0430\u044F \u043B\u0430\u0431\u043E\u0440\u0430\u0442\u043E\u0440\u0438\u044F'
      ),
      showInMenu: true,
      menuIcon: 'analytics'
    },
    { codename: 'FlightStation', name: localizedInput('Flight Station', '\u0421\u0442\u0430\u043D\u0446\u0438\u044F') }
  ],
  domainData: MMOOMM_DOMAIN_DATA,
  movementCommands: {
    name: localizedInput(
      'Movement Commands',
      '\u041A\u043E\u043C\u0430\u043D\u0434\u044B \u0434\u0432\u0438\u0436\u0435\u043D\u0438\u044F'
    ),
    codename: 'MovementCommands',
    values: [
      {
        codename: 'MoveToPoint',
        name: localizedInput('Move to point', '\u041F\u0435\u0440\u0435\u0439\u0442\u0438 \u0432 \u0442\u043E\u0447\u043A\u0443'),
        isDefault: true
      },
      {
        codename: 'MoveToObject',
        name: localizedInput(
          'Move to object',
          '\u041F\u0435\u0440\u0435\u0439\u0442\u0438 \u043A \u043E\u0431\u044A\u0435\u043A\u0442\u0443'
        ),
        isDefault: false
      },
      {
        codename: 'Stop',
        name: localizedInput('Stop', '\u041E\u0441\u0442\u0430\u043D\u043E\u0432\u0438\u0442\u044C\u0441\u044F'),
        isDefault: false
      }
    ]
  },
  simulationConstants: {
    name: localizedInput(
      'Flight Simulation Constants',
      '\u041A\u043E\u043D\u0441\u0442\u0430\u043D\u0442\u044B \u0441\u0438\u043C\u0443\u043B\u044F\u0446\u0438\u0438 \u043F\u043E\u043B\u0451\u0442\u0430'
    ),
    codename: 'FlightSimulationConstants',
    values: [
      {
        codename: 'CruiseSpeedMetersPerSecond',
        name: localizedInput('Cruise speed, m/s', '\u0421\u043A\u043E\u0440\u043E\u0441\u0442\u044C, \u043C/\u0441'),
        value: 36
      },
      {
        codename: 'AccelerationMetersPerSecond2',
        name: localizedInput('Acceleration, m/s2', '\u0423\u0441\u043A\u043E\u0440\u0435\u043D\u0438\u0435, \u043C/\u04412'),
        value: 48
      },
      {
        codename: 'DecelerationMetersPerSecond2',
        name: localizedInput('Deceleration, m/s2', '\u0417\u0430\u043C\u0435\u0434\u043B\u0435\u043D\u0438\u0435, \u043C/\u04412'),
        value: 48
      },
      {
        codename: 'ArrivalRadiusMeters',
        name: localizedInput(
          'Arrival radius, m',
          '\u0420\u0430\u0434\u0438\u0443\u0441 \u043F\u0440\u0438\u0431\u044B\u0442\u0438\u044F, \u043C'
        ),
        value: 0.5
      }
    ]
  },
  welcomePage: {
    codename: WELCOME_SECTION_CODENAME,
    name: localizedInput('Welcome', '\u0414\u043E\u0431\u0440\u043E \u043F\u043E\u0436\u0430\u043B\u043E\u0432\u0430\u0442\u044C'),
    text: 'Welcome to Universo MMOOMM'
  },
  economy: {
    enumerations: [
      {
        name: localizedInput('Operation Type', '\u0422\u0438\u043F \u043E\u043F\u0435\u0440\u0430\u0446\u0438\u0438'),
        codename: OPERATION_TYPE_ENUM,
        values: [
          {
            codename: 'StarterGrant',
            name: localizedInput('Starter grant', '\u0421\u0442\u0430\u0440\u0442\u043E\u0432\u044B\u0439 \u0433\u0440\u0430\u043D\u0442'),
            isDefault: true
          },
          {
            codename: 'MissionReward',
            name: localizedInput(
              'Mission reward',
              '\u041D\u0430\u0433\u0440\u0430\u0434\u0430 \u0437\u0430 \u043C\u0438\u0441\u0441\u0438\u044E'
            ),
            isDefault: false
          },
          { codename: 'Sell', name: localizedInput('Sell', '\u041F\u0440\u043E\u0434\u0430\u0436\u0430'), isDefault: false },
          { codename: 'Buy', name: localizedInput('Buy', '\u041F\u043E\u043A\u0443\u043F\u043A\u0430'), isDefault: false },
          { codename: 'Mine', name: localizedInput('Mine', '\u0414\u043E\u0431\u044B\u0447\u0430'), isDefault: false },
          { codename: 'Fee', name: localizedInput('Fee', '\u041A\u043E\u043C\u0438\u0441\u0441\u0438\u044F'), isDefault: false }
        ]
      },
      {
        name: localizedInput('Unit', '\u0415\u0434\u0438\u043D\u0438\u0446\u0430 \u0438\u0437\u043C\u0435\u0440\u0435\u043D\u0438\u044F'),
        codename: UNIT_ENUM,
        values: [
          { codename: 'Kg', name: localizedInput('Kilogram', '\u041A\u0438\u043B\u043E\u0433\u0440\u0430\u043C\u043C'), isDefault: true },
          { codename: 'Liter', name: localizedInput('Liter', '\u041B\u0438\u0442\u0440'), isDefault: false },
          { codename: 'Unit', name: localizedInput('Unit', '\u0428\u0442\u0443\u043A\u0430'), isDefault: false },
          {
            codename: 'M3',
            name: localizedInput('Cubic meter', '\u041A\u0443\u0431\u0438\u0447\u0435\u0441\u043A\u0438\u0439 \u043C\u0435\u0442\u0440'),
            isDefault: false
          }
        ]
      }
    ],
    constants: {
      name: localizedInput(
        'Economy Constants',
        '\u041A\u043E\u043D\u0441\u0442\u0430\u043D\u0442\u044B \u044D\u043A\u043E\u043D\u043E\u043C\u0438\u043A\u0438'
      ),
      codename: ECONOMY_CONSTANTS_CODE,
      values: [
        {
          codename: 'CurrencyCode',
          name: localizedInput('Currency code', '\u041A\u043E\u0434 \u0432\u0430\u043B\u044E\u0442\u044B'),
          value: CURRENCY_CODE,
          dataType: 'String'
        },
        {
          codename: 'StartingBalance',
          name: localizedInput(
            'Starting balance',
            '\u0421\u0442\u0430\u0440\u0442\u043E\u0432\u044B\u0439 \u0431\u0430\u043B\u0430\u043D\u0441'
          ),
          value: STARTING_BALANCE
        },
        {
          codename: 'StartingOreKg',
          name: localizedInput(
            'Starting ore, kg',
            '\u0421\u0442\u0430\u0440\u0442\u043E\u0432\u0430\u044F \u0440\u0443\u0434\u0430, \u043A\u0433'
          ),
          value: STARTING_ORE_KG
        },
        {
          codename: 'OrePricePerKg',
          name: localizedInput('Ore price per kg', '\u0426\u0435\u043D\u0430 \u0440\u0443\u0434\u044B \u0437\u0430 \u043A\u0433'),
          value: ORE_PRICE_PER_KG
        },
        {
          codename: 'FuelPricePerLiter',
          name: localizedInput(
            'Fuel price per liter',
            '\u0426\u0435\u043D\u0430 \u0442\u043E\u043F\u043B\u0438\u0432\u0430 \u0437\u0430 \u043B\u0438\u0442\u0440'
          ),
          value: FUEL_PRICE_PER_LITER
        },
        {
          codename: 'MaxCargoMassKg',
          name: localizedInput(
            'Max cargo mass, kg',
            '\u041C\u0430\u043A\u0441. \u043C\u0430\u0441\u0441\u0430 \u0433\u0440\u0443\u0437\u0430, \u043A\u0433'
          ),
          value: MAX_CARGO_MASS_KG
        },
        {
          codename: 'MarketRadiusMeters',
          name: localizedInput('Market radius, m', '\u0420\u0430\u0434\u0438\u0443\u0441 \u0440\u044B\u043D\u043A\u0430, \u043C'),
          value: MARKET_RADIUS_METERS
        }
      ]
    },
    objects: [
      {
        codename: NOMENCLATURE_CODE,
        name: localizedInput(NOMENCLATURE_CODE, '\u041D\u043E\u043C\u0435\u043D\u043A\u043B\u0430\u0442\u0443\u0440\u0430'),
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
        name: localizedInput(WALLET_CODE, '\u041A\u043E\u0448\u0435\u043B\u0451\u043A'),
        recordAccess: { mode: 'ownerOnly', ownerColumnName: '_upl_created_by' },
        components: [
          { codename: 'OwnerKey', dataType: 'STRING', required: true },
          { codename: 'Currency', dataType: 'STRING', required: true },
          { codename: 'Status', dataType: 'STRING' }
        ]
      },
      {
        codename: OPERATION_CODE,
        name: localizedInput(OPERATION_CODE, '\u041E\u043F\u0435\u0440\u0430\u0446\u0438\u044F'),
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
          VolumePerUnit: 4e-4,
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
          VolumePerUnit: 1e-3,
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
          VolumePerUnit: 3e-4,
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
          VolumePerUnit: 3e-3,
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
          VolumePerUnit: 6e-3,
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
          VolumePerUnit: 5e-4,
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
      name: localizedInput(
        'Asteroid Status',
        '\u0421\u0442\u0430\u0442\u0443\u0441 \u0430\u0441\u0442\u0435\u0440\u043E\u0438\u0434\u0430'
      ),
      codename: ASTEROID_STATUS_ENUM,
      values: [
        { codename: 'Active', name: localizedInput('Active', '\u0410\u043A\u0442\u0438\u0432\u0435\u043D'), isDefault: true },
        { codename: 'Depleted', name: localizedInput('Depleted', '\u0418\u0441\u0447\u0435\u0440\u043F\u0430\u043D'), isDefault: false }
      ]
    },
    constants: {
      name: localizedInput(
        'Mining Constants',
        '\u041A\u043E\u043D\u0441\u0442\u0430\u043D\u0442\u044B \u0434\u043E\u0431\u044B\u0447\u0438'
      ),
      codename: MINING_CONSTANTS_CODE,
      values: [
        {
          codename: 'MiningRadiusMeters',
          name: localizedInput('Mining radius, m', '\u0420\u0430\u0434\u0438\u0443\u0441 \u0434\u043E\u0431\u044B\u0447\u0438, \u043C'),
          value: MINING_RADIUS_METERS
        },
        {
          codename: 'MiningCooldownMs',
          name: localizedInput(
            'Mining cooldown, ms',
            '\u041F\u0435\u0440\u0435\u0437\u0430\u0440\u044F\u0434\u043A\u0430 \u0434\u043E\u0431\u044B\u0447\u0438, \u043C\u0441'
          ),
          value: MINING_COOLDOWN_MS
        },
        {
          codename: 'ChunksPerHitMin',
          name: localizedInput(
            'Chunks per hit, min',
            '\u0424\u0440\u0430\u0433\u043C\u0435\u043D\u0442\u043E\u0432 \u0437\u0430 \u0443\u0434\u0430\u0440, \u043C\u0438\u043D'
          ),
          value: CHUNKS_PER_HIT_MIN
        },
        {
          codename: 'ChunksPerHitMax',
          name: localizedInput(
            'Chunks per hit, max',
            '\u0424\u0440\u0430\u0433\u043C\u0435\u043D\u0442\u043E\u0432 \u0437\u0430 \u0443\u0434\u0430\u0440, \u043C\u0430\u043A\u0441'
          ),
          value: CHUNKS_PER_HIT_MAX
        },
        {
          codename: 'ChunkMassMinKg',
          name: localizedInput(
            'Chunk mass min, kg',
            '\u041C\u0438\u043D. \u043C\u0430\u0441\u0441\u0430 \u0444\u0440\u0430\u0433\u043C\u0435\u043D\u0442\u0430, \u043A\u0433'
          ),
          value: CHUNK_MASS_MIN_KG,
          scale: 3,
          sortOrder: 5
        },
        {
          codename: 'ChunkMassMaxKg',
          name: localizedInput(
            'Chunk mass max, kg',
            '\u041C\u0430\u043A\u0441. \u043C\u0430\u0441\u0441\u0430 \u0444\u0440\u0430\u0433\u043C\u0435\u043D\u0442\u0430, \u043A\u0433'
          ),
          value: CHUNK_MASS_MAX_KG,
          scale: 3,
          sortOrder: 6
        },
        {
          codename: 'ChunkMassSkew',
          name: localizedInput(
            'Chunk mass skew',
            '\u041A\u043E\u044D\u0444\u0444\u0438\u0446\u0438\u0435\u043D\u0442 \u043C\u0430\u0441\u0441\u044B \u0444\u0440\u0430\u0433\u043C\u0435\u043D\u0442\u0430'
          ),
          value: CHUNK_MASS_SKEW,
          scale: 3,
          sortOrder: 7
        },
        {
          codename: 'ChunkVisualLifetimeMs',
          name: localizedInput(
            'Chunk visual lifetime, ms',
            '\u0412\u0440\u0435\u043C\u044F \u0436\u0438\u0437\u043D\u0438 \u0444\u0440\u0430\u0433\u043C\u0435\u043D\u0442\u0430, \u043C\u0441'
          ),
          value: CHUNK_VISUAL_LIFETIME_MS
        },
        {
          codename: 'MiningStatePollMs',
          name: localizedInput(
            'Mining state poll, ms',
            '\u041E\u043F\u0440\u043E\u0441 \u0441\u043E\u0441\u0442\u043E\u044F\u043D\u0438\u044F \u0434\u043E\u0431\u044B\u0447\u0438, \u043C\u0441'
          ),
          value: MINING_STATE_POLL_MS
        }
      ]
    },
    object: {
      codename: ASTEROID_CODE,
      name: localizedInput(ASTEROID_CODE, '\u0410\u0441\u0442\u0435\u0440\u043E\u0438\u0434'),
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
        name: localizedInput('Space runtime', 'Runtime \u041A\u043E\u0441\u043C\u043E\u0441\u0430'),
        scopeObjectCodename: SPACE_SECTION_CODENAME,
        behaviorConfig: { objectBehavior: { showCreateButton: false } }
      },
      {
        key: 'visual-linkup-lab-runtime',
        name: localizedInput(
          'Visual Linkup Lab runtime',
          'Runtime \u0432\u0438\u0437\u0443\u0430\u043B\u044C\u043D\u043E\u0439 \u043B\u0430\u0431\u043E\u0440\u0430\u0442\u043E\u0440\u0438\u0438'
        ),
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
        title: localizedInput(
          'Visual Linkup Lab',
          '\u0412\u0438\u0437\u0443\u0430\u043B\u044C\u043D\u0430\u044F \u043B\u0430\u0431\u043E\u0440\u0430\u0442\u043E\u0440\u0438\u044F'
        ),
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
    name: localizedInput('Universo MMOOMM App', '\u041F\u0440\u0438\u043B\u043E\u0436\u0435\u043D\u0438\u0435 Universo MMOOMM')
  },
  verification: {
    scopedLayoutCount: 2,
    viewports: [
      { name: 'mobile', width: 390, height: 844 },
      { name: 'tablet', width: 768, height: 1024 },
      { name: 'desktop', width: 1920, height: 1080 }
    ]
  }
}
export {
  APP_RUNTIME_TIMEOUT,
  ASTEROID_CODE,
  ASTEROID_STATUS_ENUM,
  CHUNKS_PER_HIT_MAX,
  CHUNKS_PER_HIT_MIN,
  CHUNK_MASS_MAX_KG,
  CHUNK_MASS_MIN_KG,
  CHUNK_MASS_SKEW,
  CHUNK_VISUAL_LIFETIME_MS,
  CURRENCY_CODE,
  ECONOMY_CONSTANTS_CODE,
  ECONOMY_POSTING_MODULE_CODE,
  ECONOMY_POSTING_MODULE_NAME,
  FLIGHT_GATE_CODE,
  FLIGHT_GATE_TRANSFER_CODE,
  FLIGHT_SHIP_CODE,
  FLIGHT_WORLD_CODE,
  FUEL_PRICE_PER_LITER,
  INVENTORY_LEDGER_CODE,
  MARKET_RADIUS_METERS,
  MAX_CARGO_MASS_KG,
  MINING_CONSTANTS_CODE,
  MINING_COOLDOWN_MS,
  MINING_RADIUS_METERS,
  MINING_STATE_POLL_MS,
  MISSION_CATALOG_CODE,
  MISSION_CATALOG_JSON_MAX_LENGTH,
  MISSION_JOURNAL_ENTRY_CODE,
  MMOOMM_AUTHORING_PROJECT,
  MMOOMM_GENERATOR_DEFINITION,
  MMOOMM_PLATFORM_COMPATIBILITY,
  MMOOMM_RUNTIME_MODULES,
  MMOOMM_VISUAL_LINKUP_LAB_PROJECT,
  NOMENCLATURE_CODE,
  OPERATION_CODE,
  OPERATION_TYPE_ENUM,
  ORE_PRICE_PER_KG,
  PLAYER_MISSION_CODE,
  PRODUCTION_CATALOG_CODE,
  PRODUCTION_CATALOG_JSON_MAX_LENGTH,
  PRODUCTION_CATALOG_ROW_CODE,
  PRODUCTION_FACILITY_CODE,
  PRODUCTION_RECIPE_CATALOG_JSON,
  PRODUCTION_STARTER_INVENTORY_JSON,
  PRODUCTION_STATE_CODE,
  SPACE_SECTION_CODENAME,
  STABLE_TIMESTAMP,
  STARTING_BALANCE,
  STARTING_ORE_KG,
  UNIT_ENUM,
  VISUAL_LINKUP_LAB_SECTION_CODENAME,
  WALLET_CODE,
  WALLET_LEDGER_CODE,
  WELCOME_SECTION_CODENAME,
  localizedInput,
  localizedText
}
