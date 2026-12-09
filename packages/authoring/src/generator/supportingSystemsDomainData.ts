import { localizedInput } from './localizedInput.js'

export const PILOT_SKILL_CATALOG_CODE = 'MmoommPilotSkillCatalog'
export const PILOT_SKILLS_STATE_CODE = 'MmoommPilotSkillsState'
export const SHIP_INTEGRITY_POLICY_CODE = 'MmoommShipIntegrityPolicy'
export const SHIP_INTEGRITY_STATE_CODE = 'MmoommShipIntegrityState'
export const SHIP_REPAIR_SERVICE_CODE = 'MmoommShipRepairService'
export const STRUCTURE_PLACEMENT_RULES_CODE = 'MmoommStructurePlacementRules'
export const STRUCTURE_PLACEMENT_STATE_CODE = 'MmoommStructurePlacementState'

export const SUPPORTING_SYSTEMS_JSON_MAX_LENGTH = 4_096
export const PILOT_SKILL_CATALOG_ROW_KEY = 'starter'
export const SHIP_INTEGRITY_POLICY_ROW_KEY = 'standard'
export const SHIP_REPAIR_SERVICE_ROW_KEY = 'sol-station'

type LocalizedText = Readonly<{ en: string; ru: string }>

// The pinned contracts package does not export the newer authoring subpath yet.
// Keep these local data shapes aligned with createDomainObjects/seedDomainRows.
type GeneratorDomainObjectDefinition = Readonly<{
  codename: string
  name: LocalizedText
  components: ReadonlyArray<
    Readonly<{
      codename: string
      dataType: 'STRING' | 'NUMBER' | 'DATE' | 'BOOLEAN' | 'REF'
      precision?: number
      scale?: number
      required?: boolean
      serverOwned?: boolean
      ref?: Readonly<{ kind: 'object' | 'enumeration'; codename: string }>
    }>
  >
}>

type GeneratorDomainSeedValue =
  | string
  | number
  | boolean
  | null
  | Readonly<{ $objectRef: Readonly<{ objectCodename: string; key: string }> }>
  | ReadonlyArray<GeneratorDomainSeedValue>
  | Readonly<{ [key: string]: GeneratorDomainSeedValue }>

type GeneratorDomainSeedRow = Readonly<{
  objectCodename: string
  key: string
  data: Readonly<{ [key: string]: GeneratorDomainSeedValue }>
}>

type PilotSkillCatalogInput = Readonly<{
  catalogVersion: number
  skills: ReadonlyArray<
    Readonly<{
      skillCode: string
      name: LocalizedText
      description: LocalizedText
      trainingMsByLevel: readonly [number, number, number, number, number]
      prerequisites: ReadonlyArray<Readonly<{ skillCode: string; level: number }>>
      miningYieldBonusBpsPerLevel: number
      productionSpeedBonusBpsPerLevel: number
    }>
  >
}>

type StructurePlacementRulesInput = Readonly<{
  rulesVersion: number
  zones: ReadonlyArray<
    Readonly<{
      zoneCode: string
      zoneType: 'orbital' | 'surface' | 'industrial'
      center: Readonly<{ x: number; y: number; z: number }>
      radiusMm: number
    }>
  >
  blueprints: ReadonlyArray<
    Readonly<{
      blueprintCode: string
      name: LocalizedText
      description: LocalizedText
      allowedZoneTypes: ReadonlyArray<'orbital' | 'surface' | 'industrial'>
      collisionRadiusMm: number
      costs: ReadonlyArray<Readonly<{ itemCode: string; quantity: number }>>
    }>
  >
}>

const serializeBoundedJson = (label: string, value: unknown): string => {
  const serialized = JSON.stringify(value)
  if (typeof serialized !== 'string' || serialized.length > SUPPORTING_SYSTEMS_JSON_MAX_LENGTH) {
    throw new RangeError(`${label} exceeds the authoring JSON string limit`)
  }
  return serialized
}

const pilotSkillCatalog = {
  catalogVersion: 1,
  skills: [
    {
      skillCode: 'survey-basics',
      name: { en: 'Survey Basics', ru: 'Основы разведки' },
      description: {
        en: 'Improves ore scanning and extraction yield.',
        ru: 'Повышает точность поиска руды и объём добычи.'
      },
      trainingMsByLevel: [60_000, 300_000, 900_000, 1_800_000, 3_600_000],
      prerequisites: [],
      miningYieldBonusBpsPerLevel: 200,
      productionSpeedBonusBpsPerLevel: 0
    },
    {
      skillCode: 'ore-processing',
      name: { en: 'Ore Processing', ru: 'Переработка руды' },
      description: {
        en: 'Improves production speed for mineral processing.',
        ru: 'Ускоряет производство при переработке минералов.'
      },
      trainingMsByLevel: [120_000, 360_000, 900_000, 1_800_000, 3_600_000],
      prerequisites: [{ skillCode: 'survey-basics', level: 2 }],
      miningYieldBonusBpsPerLevel: 0,
      productionSpeedBonusBpsPerLevel: 200
    },
    {
      skillCode: 'industrial-planning',
      name: { en: 'Industrial Planning', ru: 'Промышленное планирование' },
      description: {
        en: 'Improves the throughput of configured production chains.',
        ru: 'Повышает производительность настроенных производственных цепочек.'
      },
      trainingMsByLevel: [120_000, 360_000, 900_000, 1_800_000, 3_600_000],
      prerequisites: [{ skillCode: 'survey-basics', level: 1 }],
      miningYieldBonusBpsPerLevel: 0,
      productionSpeedBonusBpsPerLevel: 150
    },
    {
      skillCode: 'remote-operations',
      name: { en: 'Remote Operations', ru: 'Удалённые операции' },
      description: {
        en: 'Improves production speed at remotely operated facilities.',
        ru: 'Ускоряет производство на площадках с удалённым управлением.'
      },
      trainingMsByLevel: [180_000, 420_000, 1_200_000, 2_400_000, 4_800_000],
      prerequisites: [{ skillCode: 'industrial-planning', level: 2 }],
      miningYieldBonusBpsPerLevel: 0,
      productionSpeedBonusBpsPerLevel: 200
    }
  ]
} satisfies PilotSkillCatalogInput

const pilotSkillCatalogJson = serializeBoundedJson('Pilot skill catalog', pilotSkillCatalog)

const testHazard = {
  hazardId: '019b1c2d-3456-7abc-8def-1234567890f1',
  damagePerActivation: 20,
  cooldownMs: 5_000
} as const

const repairPolicy = {
  resourceCostPerIntegrity: { ALLOY: 1 }
} as const

const structurePlacementRules = {
  rulesVersion: 1,
  zones: [
    {
      zoneCode: 'starter-orbital-yard',
      zoneType: 'orbital',
      center: { x: 0, y: 0, z: 0 },
      radiusMm: 250_000
    },
    {
      zoneCode: 'starter-industrial-perimeter',
      zoneType: 'industrial',
      center: { x: 0, y: 0, z: 0 },
      radiusMm: 250_000
    }
  ],
  blueprints: [
    {
      blueprintCode: 'survey-beacon',
      name: { en: 'Survey Beacon', ru: 'Разведывательный маяк' },
      description: {
        en: 'A small orbital marker for surveying nearby resources.',
        ru: 'Небольшой орбитальный маяк для разведки ближайших ресурсов.'
      },
      allowedZoneTypes: ['orbital', 'industrial'],
      collisionRadiusMm: 2_000,
      costs: [
        { itemCode: 'alloy', quantity: 1 },
        { itemCode: 'power-cell', quantity: 1 }
      ]
    },
    {
      blueprintCode: 'orbital-factory',
      name: { en: 'Orbital Factory', ru: 'Орбитальная фабрика' },
      description: {
        en: 'A compact automated facility that processes supplied materials.',
        ru: 'Компактная автоматизированная площадка для переработки материалов.'
      },
      allowedZoneTypes: ['orbital'],
      collisionRadiusMm: 10_000,
      costs: [
        { itemCode: 'alloy', quantity: 4 },
        { itemCode: 'power-cell', quantity: 3 }
      ]
    },
    {
      blueprintCode: 'remote-survey-drone',
      name: { en: 'Remote Survey Drone', ru: 'Удалённый разведывательный дрон' },
      description: {
        en: 'An unmanned industrial probe controlled from orbit.',
        ru: 'Беспилотный промышленный зонд с управлением с орбиты.'
      },
      allowedZoneTypes: ['industrial'],
      collisionRadiusMm: 4_000,
      costs: [
        { itemCode: 'alloy', quantity: 2 },
        { itemCode: 'power-cell', quantity: 1 }
      ]
    }
  ]
} satisfies StructurePlacementRulesInput

const structurePlacementRulesJson = serializeBoundedJson('Structure placement rules', structurePlacementRules)

const objects = [
  {
    codename: PILOT_SKILL_CATALOG_CODE,
    name: localizedInput('Pilot Skill Catalog', 'Каталог навыков пилота'),
    components: [
      { codename: 'Code', dataType: 'STRING', required: true },
      { codename: 'CatalogVersion', dataType: 'NUMBER', scale: 0, required: true },
      { codename: 'SkillsJson', dataType: 'STRING', required: true }
    ]
  },
  {
    codename: PILOT_SKILLS_STATE_CODE,
    name: localizedInput('Pilot Skills State', 'Состояние навыков пилота'),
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
    name: localizedInput('Ship Integrity Policy', 'Правила прочности корабля'),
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
    name: localizedInput('Ship Integrity State', 'Состояние прочности корабля'),
    components: [
      { codename: 'ShipId', dataType: 'REF', required: true, serverOwned: true, ref: { kind: 'object', codename: 'FlightShip' } },
      { codename: 'OwnerUserId', dataType: 'STRING', required: true, serverOwned: true },
      { codename: 'Revision', dataType: 'NUMBER', scale: 0, required: true, serverOwned: true },
      { codename: 'StateJson', dataType: 'STRING', required: true, serverOwned: true }
    ]
  },
  {
    codename: SHIP_REPAIR_SERVICE_CODE,
    name: localizedInput('Ship Repair Service', 'Сервис ремонта кораблей'),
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
    name: localizedInput('Structure Placement Rules', 'Правила размещения сооружений'),
    components: [
      { codename: 'Code', dataType: 'STRING', required: true },
      { codename: 'WorldId', dataType: 'REF', required: true, ref: { kind: 'object', codename: 'GameWorld' } },
      { codename: 'RulesVersion', dataType: 'NUMBER', scale: 0, required: true },
      { codename: 'RulesJson', dataType: 'STRING', required: true }
    ]
  },
  {
    codename: STRUCTURE_PLACEMENT_STATE_CODE,
    name: localizedInput('Structure Placement State', 'Состояние размещения сооружений'),
    components: [
      { codename: 'WorldId', dataType: 'REF', required: true, serverOwned: true, ref: { kind: 'object', codename: 'GameWorld' } },
      { codename: 'Revision', dataType: 'NUMBER', scale: 0, required: true, serverOwned: true },
      { codename: 'StateJson', dataType: 'STRING', required: true, serverOwned: true },
      { codename: 'UpdatedAtMs', dataType: 'NUMBER', precision: 15, scale: 0, required: true, serverOwned: true }
    ]
  }
] satisfies ReadonlyArray<GeneratorDomainObjectDefinition>

const rows = [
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
      NameRu: 'Стандартная прочность корабля',
      MaxIntegrity: 100,
      InitialIntegrity: 100,
      DefenseRating: 8,
      HazardNameEn: 'Training Beacon Pulse',
      HazardNameRu: 'Импульс учебного маяка',
      HazardDescriptionEn: 'A controlled pulse for testing ship defenses.',
      HazardDescriptionRu: 'Контролируемый импульс для проверки защиты корабля.',
      TestHazardJson: serializeBoundedJson('Ship integrity test hazard', testHazard),
      RepairNameEn: 'Station Hull Repair',
      RepairNameRu: 'Ремонт корпуса на станции',
      RepairDescriptionEn: 'Restore integrity by consuming ALLOY from ship cargo at an enabled repair station.',
      RepairDescriptionRu: 'Восстанавливайте прочность, расходуя ALLOY из трюма корабля на действующей ремонтной станции.',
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
      NameRu: 'Ремонт корпуса',
      DescriptionEn: 'Repair a docked ship by consuming ALLOY from its ship-operation cargo.',
      DescriptionRu: 'Ремонт пристыкованного корабля с расходом ALLOY из его трюма операций корабля.',
      IsEnabled: true
    }
  },
  ...(['sol', 'frontier', 'nebula'] as const).map((worldKey) => ({
    objectCodename: STRUCTURE_PLACEMENT_RULES_CODE,
    key: worldKey,
    data: {
      Code: 'starter',
      WorldId: { $objectRef: { objectCodename: 'GameWorld', key: worldKey } },
      RulesVersion: 1,
      RulesJson: structurePlacementRulesJson
    }
  }))
] satisfies ReadonlyArray<GeneratorDomainSeedRow>

export const SUPPORTING_SYSTEMS_DOMAIN_DATA = { objects, rows }
