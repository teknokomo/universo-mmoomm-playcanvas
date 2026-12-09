import { localizedInput } from './localizedInput.js'

export const SHIP_OPERATIONS_DOMAIN_DATA = {
  objects: [
    {
      codename: 'MmoommItemDefinition',
      name: localizedInput('MMOOMM Item Definition', 'Определение предмета MMOOMM'),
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
      name: localizedInput('MMOOMM Ship Model', 'Модель корабля MMOOMM'),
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
      name: localizedInput('Operations Station', 'Операционная станция'),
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
      name: localizedInput('Ship Operations State', 'Состояние операций корабля'),
      components: [
        { codename: 'ShipId', dataType: 'REF', required: true, serverOwned: true, ref: { kind: 'object', codename: 'FlightShip' } },
        { codename: 'OwnerUserId', dataType: 'STRING', required: true, serverOwned: true },
        { codename: 'ModelCode', dataType: 'STRING', required: true, serverOwned: true },
        { codename: 'CargoJson', dataType: 'STRING', required: true, serverOwned: true },
        { codename: 'FittingJson', dataType: 'STRING', required: true, serverOwned: true },
        { codename: 'PresetsJson', dataType: 'STRING', required: true, serverOwned: true },
        { codename: 'UpdatedAtMs', dataType: 'NUMBER', precision: 15, required: true, serverOwned: true }
      ]
    },
    {
      codename: 'MmoommStationInventoryState',
      name: localizedInput('Station Inventory State', 'Состояние склада станции'),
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
      name: localizedInput('Ship Operation Journal', 'Журнал операций корабля'),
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
        NameRu: 'Руда',
        Category: 'ore',
        UnitCode: 'Kg',
        MassGrams: 1000,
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
        NameRu: 'Сплав',
        Category: 'component',
        UnitCode: 'Kg',
        MassGrams: 1000,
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
        NameRu: 'Корабельное топливо',
        Category: 'fuel',
        UnitCode: 'Liter',
        MassGrams: 800,
        VolumeMilliliters: 1000,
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
        NameRu: 'Энергоячейка',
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
        NameRu: 'Буровой лазер',
        Category: 'equipment',
        UnitCode: 'Unit',
        MassGrams: 25000,
        VolumeMilliliters: 30000,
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
        NameRu: 'Расширитель трюма',
        Category: 'equipment',
        UnitCode: 'Unit',
        MassGrams: 15000,
        VolumeMilliliters: 20000,
        IsStackable: false,
        CompatibleSlotKindsJson: '["utility"]',
        AllowedShipModelCodesJson: '["scout","cargo-skiff"]',
        PowerDraw: 2,
        CargoMassBonusGrams: 50000,
        CargoVolumeBonusMilliliters: 50000
      }
    },
    {
      objectCodename: 'MmoommShipModel',
      key: 'scout',
      data: {
        Code: 'scout',
        NameEn: 'Scout',
        NameRu: 'Разведчик',
        CargoMassCapacityGrams: 100000,
        CargoVolumeCapacityMilliliters: 200000,
        PowerCapacity: 20,
        SlotsJson:
          '[{"code":"high-1","kind":"high","nameEn":"High slot 1","nameRu":"Слот высокой мощности 1","maxPowerDraw":10},{"code":"utility-1","kind":"utility","nameEn":"Utility slot 1","nameRu":"Универсальный слот 1","maxPowerDraw":5},{"code":"utility-2","kind":"utility","nameEn":"Utility slot 2","nameRu":"Универсальный слот 2","maxPowerDraw":5}]',
        IsDefault: true
      }
    },
    {
      objectCodename: 'MmoommShipModel',
      key: 'cargo-skiff',
      data: {
        Code: 'cargo-skiff',
        NameEn: 'Cargo skiff',
        NameRu: 'Грузовой катер',
        CargoMassCapacityGrams: 400000,
        CargoVolumeCapacityMilliliters: 800000,
        PowerCapacity: 12,
        SlotsJson:
          '[{"code":"utility-1","kind":"utility","nameEn":"Utility slot 1","nameRu":"Универсальный слот 1","maxPowerDraw":5},{"code":"utility-2","kind":"utility","nameEn":"Utility slot 2","nameRu":"Универсальный слот 2","maxPowerDraw":5}]',
        IsDefault: false
      }
    },
    {
      objectCodename: 'MmoommOperationsStation',
      key: 'sol-station',
      data: {
        Code: 'SOL_STATION',
        NameEn: 'Sol Operations Station',
        NameRu: 'Операционная станция Солнца',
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
} as const
