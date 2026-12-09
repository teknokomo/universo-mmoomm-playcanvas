import { localizedInput } from './localizedInput.js'
import { SHIP_OPERATIONS_DOMAIN_DATA } from './shipOperationsDomainData.js'
import { SUPPORTING_SYSTEMS_DOMAIN_DATA } from './supportingSystemsDomainData.js'

export const FLIGHT_WORLD_CODE = 'GameWorld'
export const FLIGHT_GATE_CODE = 'FlightGate'
export const FLIGHT_GATE_INTERACTION_RANGE_METERS = 30
export const FLIGHT_SHIP_CODE = 'FlightShip'
export const FLIGHT_GATE_TRANSFER_CODE = 'FlightGateTransfer'
export const PRODUCTION_CATALOG_CODE = 'ProductionCatalog'
export const PRODUCTION_FACILITY_CODE = 'ProductionFacility'
export const PRODUCTION_STATE_CODE = 'ProductionState'
export const PLANETARY_SITE_CODE = 'PlanetarySite'
export const REMOTE_FACTORY_STATE_CODE = 'RemoteFactoryState'
export const LOGISTICS_STATE_CODE = 'MmoommLogisticsState'
export const LOGISTICS_INVENTORY_STATE_CODE = 'MmoommLogisticsInventoryState'
export const ORGANIZATION_CODE = 'MmoommOrganization'
export const ORGANIZATION_MEMBER_CODE = 'MmoommOrganizationMember'
export const ORGANIZATION_INVITATION_CODE = 'MmoommOrganizationInvitation'
export const ORGANIZATION_STORAGE_ITEM_CODE = 'MmoommOrganizationStorageItem'
export const ORGANIZATION_JOURNAL_ENTRY_CODE = 'MmoommOrganizationJournalEntry'
export const ORGANIZATION_RULES_CODE = 'MmoommOrganizationRules'
export const PLAYER_PROFILE_CODE = 'MmoommPlayerProfile'
export const ONBOARDING_CATALOG_CODE = 'MmoommOnboardingCatalog'
export const MISSION_CATALOG_CODE = 'MissionCatalog'
export const PLAYER_MISSION_CODE = 'PlayerMission'
export const MISSION_JOURNAL_ENTRY_CODE = 'MissionJournalEntry'
export const PRODUCTION_CATALOG_ROW_CODE = 'starter'
// The generator caps authored STRING seed values at 4096 characters.
export const PRODUCTION_CATALOG_JSON_MAX_LENGTH = 4096
export const MISSION_CATALOG_JSON_MAX_LENGTH = 4096
export const ONBOARDING_CATALOG_JSON_MAX_LENGTH = 4096
export const PRODUCTION_RECIPE_CATALOG_JSON =
  '[{"recipeId":"smelt-ore","durationMsPerBatch":30000,"inputs":[{"itemId":"ORE","unitId":"Kg","quantity":2}],"outputs":[{"itemId":"ALLOY","unitId":"Kg","quantity":1}]},{"recipeId":"craft-module","durationMsPerBatch":60000,"inputs":[{"itemId":"ALLOY","unitId":"Kg","quantity":2},{"itemId":"FUEL","unitId":"Liter","quantity":1}],"outputs":[{"itemId":"MODULE","unitId":"Unit","quantity":1}]},{"recipeId":"assemble-engine","durationMsPerBatch":120000,"inputs":[{"itemId":"MODULE","unitId":"Unit","quantity":2}],"outputs":[{"itemId":"ENGINE","unitId":"Unit","quantity":1}]}]'
export const PRODUCTION_STARTER_INVENTORY_JSON =
  '[{"itemId":"ORE","unitId":"Kg","quantity":10},{"itemId":"FUEL","unitId":"Liter","quantity":5}]'
export const ONBOARDING_AVATAR_CATALOG_JSON =
  '[{"code":"robot-amber","displayName":{"en":"Amber","ru":"Янтарь"},"description":{"en":"A steady survey robot.","ru":"Надёжный робот-разведчик."},"accentColor":"#f2a93b"},{"code":"robot-cobalt","displayName":{"en":"Cobalt","ru":"Кобальт"},"description":{"en":"A precise navigation robot.","ru":"Точный робот-навигатор."},"accentColor":"#4f8cff"},{"code":"robot-mint","displayName":{"en":"Mint","ru":"Мята"},"description":{"en":"A curious science robot.","ru":"Любознательный робот-исследователь."},"accentColor":"#54c89a"}]'
export const ONBOARDING_SHIP_MODEL_CATALOG_JSON =
  '[{"modelCode":"scout","name":{"en":"Scout","ru":"Разведчик"},"description":{"en":"A balanced starter ship.","ru":"Универсальный стартовый корабль."}},{"modelCode":"cargo-skiff","name":{"en":"Cargo Skiff","ru":"Грузовой бот"},"description":{"en":"A compact ship built for hauling.","ru":"Компактный корабль для перевозки грузов."}}]'
export const ONBOARDING_TRAINING_STEPS_JSON =
  '[{"sequence":1,"code":"pilot-profile","title":{"en":"Set up your pilot","ru":"Настройте пилота"},"description":{"en":"Choose a robot avatar and a ship model.","ru":"Выберите робота-аватара и модель корабля."}},{"sequence":2,"code":"choose-world","title":{"en":"Choose a world","ru":"Выберите мир"},"description":{"en":"Select an available world from the GameWorld catalog.","ru":"Выберите доступный мир из каталога игровых миров."}},{"sequence":3,"code":"learn-flight","title":{"en":"Learn to fly","ru":"Освойте полёт"},"description":{"en":"Pilot your ship and inspect nearby objects.","ru":"Управляйте кораблём и изучите объекты поблизости."}},{"sequence":4,"code":"use-gates","title":{"en":"Travel between worlds","ru":"Путешествуйте между мирами"},"description":{"en":"Use a jump gate to reach another world.","ru":"Используйте врата, чтобы попасть в другой мир."}},{"sequence":5,"code":"start-production","title":{"en":"Build a supply chain","ru":"Настройте производство"},"description":{"en":"Mine resources and configure your first production chain.","ru":"Добудьте ресурсы и настройте первую производственную цепочку."}}]'

export const MMOOMM_DOMAIN_DATA = {
  objects: [
    {
      codename: FLIGHT_WORLD_CODE,
      name: localizedInput('Game World', 'Игровой мир'),
      components: [
        { codename: 'Code', dataType: 'STRING', required: true },
        { codename: 'NameEn', dataType: 'STRING', required: true },
        { codename: 'NameRu', dataType: 'STRING', required: true },
        { codename: 'IsDefault', dataType: 'BOOLEAN', required: true }
      ]
    },
    {
      codename: FLIGHT_GATE_CODE,
      name: localizedInput('Flight Gate', 'Прыжковые врата'),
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
      name: localizedInput('Flight Ship', 'Корабль'),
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
      name: localizedInput('Flight Gate Transfer', 'Переход через врата'),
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
      name: localizedInput('Production Catalog', 'Каталог производства'),
      components: [
        { codename: 'Code', dataType: 'STRING', required: true },
        { codename: 'RecipeCatalogJson', dataType: 'STRING', required: true },
        { codename: 'StarterInventoryJson', dataType: 'STRING', required: true },
        { codename: 'WorldId', dataType: 'REF', required: true, ref: { kind: 'object', codename: FLIGHT_WORLD_CODE } }
      ]
    },
    {
      codename: PRODUCTION_FACILITY_CODE,
      name: localizedInput('Production Facility', 'Производственная площадка'),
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
      name: localizedInput('Production State', 'Состояние производства'),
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
      name: localizedInput('Orbital factory site', 'Орбитальная производственная площадка'),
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
      name: localizedInput('Remote factory state', 'Состояние удалённой фабрики'),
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
      name: localizedInput('Logistics State', 'Состояние логистики'),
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
      name: localizedInput('Logistics Inventory State', 'Состояние запасов логистики'),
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
      name: localizedInput('Organization', 'Организация'),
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
      name: localizedInput('Organization Member', 'Участник организации'),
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
      name: localizedInput('Organization Invitation', 'Приглашение в организацию'),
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
      name: localizedInput('Organization Storage Item', 'Предмет на складе организации'),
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
      name: localizedInput('Organization Audit Entry', 'Запись аудита организации'),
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
      name: localizedInput('Organization Rules', 'Правила организаций'),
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
      name: localizedInput('Player Profile', 'Профиль игрока'),
      components: [
        { codename: 'OwnerUserId', dataType: 'STRING', required: true, serverOwned: true },
        { codename: 'Revision', dataType: 'NUMBER', precision: 15, required: true, serverOwned: true },
        { codename: 'StateJson', dataType: 'STRING', required: true, serverOwned: true }
      ]
    },
    {
      codename: ONBOARDING_CATALOG_CODE,
      name: localizedInput('Onboarding Catalog', 'Каталог обучения'),
      components: [
        { codename: 'Code', dataType: 'STRING', required: true, serverOwned: true },
        { codename: 'AvatarCatalogJson', dataType: 'STRING', required: true, serverOwned: true },
        { codename: 'ShipModelCatalogJson', dataType: 'STRING', required: true, serverOwned: true },
        { codename: 'TrainingStepsJson', dataType: 'STRING', required: true, serverOwned: true }
      ]
    },
    {
      codename: MISSION_CATALOG_CODE,
      name: localizedInput('Mission Catalog', 'Каталог миссий'),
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
      name: localizedInput('Player Mission', 'Миссия игрока'),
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
      name: localizedInput('Mission Journal Entry', 'Запись журнала миссий'),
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
      data: { Code: 'SOL', NameEn: 'Sol System', NameRu: 'Система Солнца', IsDefault: true }
    },
    {
      objectCodename: FLIGHT_WORLD_CODE,
      key: 'frontier',
      data: { Code: 'FRONTIER', NameEn: 'Frontier Reach', NameRu: 'Пограничье', IsDefault: false }
    },
    {
      objectCodename: FLIGHT_WORLD_CODE,
      key: 'nebula',
      data: { Code: 'NEBULA', NameEn: 'Nebula Expanse', NameRu: 'Туманная даль', IsDefault: false }
    },
    {
      objectCodename: FLIGHT_GATE_CODE,
      key: 'sol-frontier',
      data: {
        Code: 'GATE-SOL-FRONTIER',
        NameEn: 'Frontier Gate',
        NameRu: 'Врата в Пограничье',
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
        NameRu: 'Врата к Солнцу',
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
        NameRu: 'Врата в Туманную даль',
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
        NameRu: 'Врата в Пограничье',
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
        NameRu: 'Орбитальные мастерские Марса',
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
        NameRu: 'Исследовательская орбита Европы',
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
        NameRu: 'Промышленная орбита Кестрела',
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
        DefaultStorageCapacityUnits: 10000,
        MaximumStorageCapacityUnits: 100000,
        MaximumMembers: 100,
        MaximumPendingInvitations: 100,
        InvitationLifetimeMs: 604800000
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
        TitleRu: 'Дорога на окраину',
        DescriptionEn: 'Travel through the Sol gate and arrive in the Frontier Reach.',
        DescriptionRu: 'Пройдите через врата Солнца и доберитесь до Пограничья.',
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
        TitleRu: 'Первый контракт на руду',
        DescriptionEn: 'Mine four kilograms of ore with your ship mining laser.',
        DescriptionRu: 'Добудьте корабельным лазером четыре килограмма руды.',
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
        TitleRu: 'Рабочая цепочка поставок',
        DescriptionEn: 'Complete one smelting batch at your production facility.',
        DescriptionRu: 'Завершите одну плавильную партию на производственной площадке.',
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
