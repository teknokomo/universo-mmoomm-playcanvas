const localized = (en, ru) => ({ en, ru })

const source = (key, productId, templateCodename, sourceIdentity, name, purpose) => ({
  key,
  productId,
  templateCodename,
  sourceIdentity,
  name: localized(name[0], name[1]),
  purpose: localized(purpose[0], purpose[1])
})

const application = (key, role, productId, renderer, templateKey, sourceKeys, sourceIdentity, name, purpose, requiredLinks = []) => ({
  key,
  role,
  productId,
  renderer,
  templateKey,
  sourceKeys,
  sourceIdentity,
  name: localized(name[0], name[1]),
  purpose: localized(purpose[0], purpose[1]),
  requiredLinks
})

const catalogSource = {
  catalogId: 'mmoomm.mvp-plus.application-suite',
  catalogVersion: '1.0.0',
  productPackage: '@teknokomo/mmoomm-playcanvas',
  minimumApplicationCount: 20,
  sources: [
    source(
      'mmoomm-runtime',
      'universo-mmoomm',
      'playcanvas',
      'universo-mmoomm://source/runtime',
      ['Universo MMOOMM', 'Universo MMOOMM'],
      ['Full-window MMOOMM runtime configuration and world content.', 'Конфигурация полноэкранного MMOOMM runtime и данные мира.']
    ),
    source(
      'ringo-provider',
      'universo-ringo',
      'empty',
      'universo-ringo://source/provider',
      ['Ringo Service', 'Сервис Ringo'],
      ['Shared messenger provider schema and conversation data.', 'Общая схема провайдера мессенджера и данные бесед.']
    ),
    source(
      'pilot-identity',
      'universo-mmoomm',
      'basic',
      'universo-mmoomm://source/pilot-identity',
      ['Pilot Identity', 'Профиль пилота'],
      ['Pilot profile, onboarding progress, and account preferences.', 'Профиль пилота, прогресс ознакомления и настройки аккаунта.']
    ),
    source(
      'world-atlas',
      'universo-mmoomm',
      'basic',
      'universo-mmoomm://source/world-atlas',
      ['World Atlas', 'Атлас миров'],
      ['World, region, system, and orbital location reference data.', 'Справочные данные миров, регионов, систем и орбитальных площадок.']
    ),
    source(
      'navigation',
      'universo-mmoomm',
      'basic',
      'universo-mmoomm://source/navigation',
      ['Navigation Network', 'Навигационная сеть'],
      ['Gate graph, route planning, and transfer history.', 'Граф врат, планирование маршрутов и история переходов.']
    ),
    source(
      'flight-operations',
      'universo-mmoomm',
      'basic',
      'universo-mmoomm://source/flight-operations',
      ['Flight Operations', 'Управление полётом'],
      ['Ship command sessions, destinations, and flight status.', 'Сеансы управления кораблём, пункты назначения и состояние полёта.']
    ),
    source(
      'ship-catalog',
      'universo-mmoomm',
      'basic',
      'universo-mmoomm://source/ship-catalog',
      ['Shipyard Catalog', 'Каталог верфи'],
      ['Ship classes, hull specifications, and ownership records.', 'Классы кораблей, характеристики корпусов и записи о владении.']
    ),
    source(
      'ship-fitting',
      'universo-mmoomm',
      'basic',
      'universo-mmoomm://source/ship-fitting',
      ['Ship Fitting', 'Компоновка корабля'],
      ['Equipment slots, loadouts, and fitting validation inputs.', 'Слоты оборудования, комплектации и данные проверки сборки.']
    ),
    source(
      'cargo-logistics',
      'universo-mmoomm',
      'basic',
      'universo-mmoomm://source/cargo-logistics',
      ['Cargo Logistics', 'Грузовая логистика'],
      ['Cargo capacity, item manifests, and shipment tracking.', 'Вместимость трюма, ведомости предметов и отслеживание перевозок.']
    ),
    source(
      'market',
      'universo-mmoomm',
      'basic',
      'universo-mmoomm://source/market',
      ['Market Exchange', 'Рынок'],
      ['Listings, purchase intents, and trade settlement records.', 'Предложения, заявки на покупку и записи расчётов по сделкам.']
    ),
    source(
      'mining',
      'universo-mmoomm',
      'basic',
      'universo-mmoomm://source/mining',
      ['Mining Operations', 'Добывающие операции'],
      ['Resource sites, mining runs, and verified extraction output.', 'Места добычи, циклы работ и подтверждённый результат добычи.']
    ),
    source(
      'production',
      'universo-mmoomm',
      'basic',
      'universo-mmoomm://source/production',
      ['Production Planning', 'Планирование производства'],
      ['Recipes, production chains, reservations, and job output.', 'Рецептуры, производственные цепочки, резервы и выпуск заданий.']
    ),
    source(
      'remote-factories',
      'universo-mmoomm',
      'basic',
      'universo-mmoomm://source/remote-factories',
      ['Remote Factories', 'Удалённые фабрики'],
      ['Orbital factory sites, supply state, jobs, and collected output.', 'Орбитальные фабрики, снабжение, задания и собранный выпуск.']
    ),
    source(
      'missions',
      'universo-mmoomm',
      'basic',
      'universo-mmoomm://source/missions',
      ['Mission Board', 'Доска миссий'],
      ['Mission eligibility, objectives, deadlines, and reward claims.', 'Доступность миссий, цели, сроки и получение наград.']
    ),
    source(
      'organizations',
      'universo-mmoomm',
      'basic',
      'universo-mmoomm://source/organizations',
      ['Organizations', 'Организации'],
      ['Membership, roles, invitations, shared assets, and contributions.', 'Участники, роли, приглашения, общие активы и вклады.']
    ),
    source(
      'exploration',
      'universo-mmoomm',
      'basic',
      'universo-mmoomm://source/exploration',
      ['Exploration', 'Исследование'],
      ['Scan permissions, discoveries, and exploration rewards.', 'Права сканирования, находки и награды за исследование.']
    ),
    source(
      'pilot-skills',
      'universo-mmoomm',
      'basic',
      'universo-mmoomm://source/pilot-skills',
      ['Pilot Skills', 'Навыки пилота'],
      [
        'Skill prerequisites, progression, and production or mining modifiers.',
        'Требования навыков, развитие и модификаторы производства или добычи.'
      ]
    ),
    source(
      'ship-integrity',
      'universo-mmoomm',
      'basic',
      'universo-mmoomm://source/ship-integrity',
      ['Ship Maintenance', 'Обслуживание корабля'],
      ['Damage, repair actions, materials, and maintenance history.', 'Повреждения, ремонт, материалы и история обслуживания.']
    ),
    source(
      'activity-journal',
      'universo-mmoomm',
      'basic',
      'universo-mmoomm://source/activity-journal',
      ['Activity Journal', 'Журнал действий'],
      ['Authorized, filterable history of ship and player activity.', 'Доступная по правам фильтруемая история действий пилота и корабля.']
    ),
    source(
      'notifications',
      'universo-mmoomm',
      'basic',
      'universo-mmoomm://source/notifications',
      ['Notifications', 'Уведомления'],
      [
        'User-scoped notices, delivery state, and authorized deep links.',
        'Персональные уведомления, статусы доставки и разрешённые ссылки.'
      ]
    ),
    source(
      'station-services',
      'universo-mmoomm',
      'basic',
      'universo-mmoomm://source/station-services',
      ['Station Services', 'Сервисы станции'],
      ['Station inventory, refuelling, repair, and service availability.', 'Запасы станции, заправка, ремонт и доступность сервисов.']
    ),
    source(
      'world-administration',
      'universo-mmoomm',
      'basic',
      'universo-mmoomm://source/world-administration',
      ['World Administration', 'Администрирование мира'],
      ['Audited reference-data and product-policy authoring.', 'Аудируемое редактирование справочников и правил продукта.']
    ),
    source(
      'digital-twin',
      'universo-industrial-twin',
      'basic',
      'universo-industrial-twin://source/production-model',
      ['Production Digital Twin', 'Цифровой двойник производства'],
      [
        'Reusable production graph, resources, capacities, and process steps.',
        'Переиспользуемый граф производства, ресурсы, мощности и этапы процесса.'
      ]
    ),
    source(
      'industrial-dispatch',
      'universo-industrial-twin',
      'basic',
      'universo-industrial-twin://source/dispatch',
      ['Industrial Dispatch', 'Производственная диспетчеризация'],
      [
        'Production orders, material movement, and dispatch exceptions.',
        'Производственные заказы, перемещение материалов и отклонения диспетчеризации.'
      ]
    )
  ],
  applications: [
    application(
      'mmoomm-full-window',
      'mmoomm-full-window',
      'universo-mmoomm',
      'playcanvas-full-window',
      'playcanvas',
      ['mmoomm-runtime', 'ringo-provider'],
      'universo-mmoomm://application/full-window-client',
      ['Universo MMOOMM', 'Universo MMOOMM'],
      [
        'Full-window PlayCanvas client for piloting, world systems, and MMOOMM operations.',
        'Полноэкранный клиент PlayCanvas для полётов, систем мира и операций MMOOMM.'
      ],
      [{ kind: 'application-provider', targetApplicationKey: 'ringo-standalone', sourceKey: 'ringo-provider' }]
    ),
    application(
      'ringo-standalone',
      'ringo-provider',
      'universo-ringo',
      'platformo-mui',
      'messenger-app',
      ['ringo-provider'],
      'universo-ringo://application/standalone-provider',
      ['Ringo Messenger', 'Мессенджер Ringo'],
      ['Standalone entry point to the shared Ringo conversation service.', 'Отдельное приложение для работы с общим сервисом бесед Ringo.']
    ),
    application(
      'pilot-onboarding',
      'pilot-onboarding',
      'universo-mmoomm',
      'platformo-mui',
      'dashboard',
      ['pilot-identity'],
      'universo-mmoomm://application/pilot-onboarding',
      ['Pilot Onboarding', 'Знакомство пилота'],
      [
        'Guided first-run setup, profile preferences, and starter readiness.',
        'Первичная настройка, предпочтения профиля и готовность к старту.'
      ]
    ),
    application(
      'world-atlas',
      'world-atlas',
      'universo-mmoomm',
      'platformo-mui',
      'dashboard',
      ['world-atlas'],
      'universo-mmoomm://application/world-atlas',
      ['World Atlas', 'Атлас миров'],
      [
        'Browse worlds, systems, orbital sites, and their public services.',
        'Просмотр миров, систем, орбитальных площадок и их публичных сервисов.'
      ]
    ),
    application(
      'navigation-planner',
      'navigation-planner',
      'universo-mmoomm',
      'platformo-mui',
      'dashboard',
      ['navigation'],
      'universo-mmoomm://application/navigation-planner',
      ['Navigation Planner', 'Планировщик маршрутов'],
      [
        'Plan gate routes and inspect transfer constraints before departure.',
        'Планирование маршрутов через врата и проверка ограничений перехода.'
      ]
    ),
    application(
      'flight-operations',
      'flight-operations',
      'universo-mmoomm',
      'platformo-mui',
      'dashboard',
      ['flight-operations'],
      'universo-mmoomm://application/flight-operations',
      ['Flight Operations', 'Управление полётом'],
      [
        'Review active flight sessions, destinations, and control ownership.',
        'Просмотр сеансов полёта, пунктов назначения и владельца управления.'
      ]
    ),
    application(
      'shipyard',
      'shipyard',
      'universo-mmoomm',
      'platformo-mui',
      'dashboard',
      ['ship-catalog'],
      'universo-mmoomm://application/shipyard',
      ['Shipyard', 'Верфь'],
      ['Compare hull classes and inspect owned ship records.', 'Сравнение классов корпусов и просмотр записей о кораблях.']
    ),
    application(
      'ship-fitting',
      'ship-fitting',
      'universo-mmoomm',
      'platformo-mui',
      'dashboard',
      ['ship-fitting'],
      'universo-mmoomm://application/ship-fitting',
      ['Fitting Lab', 'Мастерская оснащения'],
      ['Configure equipment slots and validate ship loadouts.', 'Настройка оборудования и проверка комплектации корабля.']
    ),
    application(
      'cargo-management',
      'cargo-management',
      'universo-mmoomm',
      'platformo-mui',
      'dashboard',
      ['cargo-logistics'],
      'universo-mmoomm://application/cargo-management',
      ['Cargo Management', 'Управление грузом'],
      ['Inspect cargo capacity, manifests, and shipment state.', 'Просмотр вместимости трюма, ведомостей и состояния перевозок.']
    ),
    application(
      'market-exchange',
      'market-exchange',
      'universo-mmoomm',
      'platformo-mui',
      'dashboard',
      ['market'],
      'universo-mmoomm://application/market-exchange',
      ['Market Exchange', 'Рынок'],
      [
        'Create and settle item listings with wallet and inventory accounting.',
        'Создание и проведение сделок с учётом кошелька и инвентаря.'
      ]
    ),
    application(
      'mining-operations',
      'mining-operations',
      'universo-mmoomm',
      'platformo-mui',
      'dashboard',
      ['mining'],
      'universo-mmoomm://application/mining-operations',
      ['Mining Operations', 'Добывающие операции'],
      ['Select resource sites and review verified extraction output.', 'Выбор мест добычи и просмотр подтверждённого результата.']
    ),
    application(
      'production-planning',
      'production-planning',
      'universo-mmoomm',
      'platformo-mui',
      'dashboard',
      ['production'],
      'universo-mmoomm://application/production-planning',
      ['Production Planning', 'Планирование производства'],
      ['Compose recipes into capacity-aware production chains.', 'Построение производственных цепочек с учётом мощностей.']
    ),
    application(
      'remote-factory-control',
      'remote-factory-operations',
      'universo-mmoomm',
      'platformo-mui',
      'dashboard',
      ['remote-factories'],
      'universo-mmoomm://application/remote-factory-control',
      ['Remote Factory Control', 'Управление удалёнными фабриками'],
      [
        'Supply, operate, recover, and collect from orbital factories.',
        'Снабжение, управление, восстановление и сбор выпуска орбитальных фабрик.'
      ]
    ),
    application(
      'mission-board',
      'missions',
      'universo-mmoomm',
      'platformo-mui',
      'dashboard',
      ['missions'],
      'universo-mmoomm://application/mission-board',
      ['Mission Board', 'Доска миссий'],
      [
        'Track mission eligibility, objectives, deadlines, and one-time rewards.',
        'Контроль доступа к миссиям, целей, сроков и однократных наград.'
      ]
    ),
    application(
      'organization-console',
      'organization-management',
      'universo-mmoomm',
      'platformo-mui',
      'dashboard',
      ['organizations'],
      'universo-mmoomm://application/organization-console',
      ['Organization Console', 'Управление организацией'],
      [
        'Manage memberships, role-scoped access, invitations, and shared assets.',
        'Управление участниками, правами, приглашениями и общими активами.'
      ]
    ),
    application(
      'exploration-scanner',
      'exploration-scanning',
      'universo-mmoomm',
      'platformo-mui',
      'dashboard',
      ['exploration'],
      'universo-mmoomm://application/exploration-scanner',
      ['Exploration Scanner', 'Сканер исследования'],
      [
        'Run access-controlled scans and review authorized discoveries.',
        'Запуск сканирования с проверкой прав и просмотр разрешённых находок.'
      ]
    ),
    application(
      'pilot-progression',
      'pilot-progression',
      'universo-mmoomm',
      'platformo-mui',
      'dashboard',
      ['pilot-skills'],
      'universo-mmoomm://application/pilot-progression',
      ['Pilot Progression', 'Развитие пилота'],
      [
        'Review skill prerequisites, next levels, and effects on game systems.',
        'Просмотр требований навыков, следующих уровней и влияния на системы.'
      ]
    ),
    application(
      'ship-maintenance',
      'ship-maintenance',
      'universo-mmoomm',
      'platformo-mui',
      'dashboard',
      ['ship-integrity'],
      'universo-mmoomm://application/ship-maintenance',
      ['Ship Maintenance', 'Обслуживание корабля'],
      ['Inspect controlled damage and apply resource-costed repairs.', 'Просмотр повреждений и ремонт с учётом расходуемых ресурсов.']
    ),
    application(
      'activity-journal',
      'activity-journal',
      'universo-mmoomm',
      'platformo-mui',
      'dashboard',
      ['activity-journal'],
      'universo-mmoomm://application/activity-journal',
      ['Activity Journal', 'Журнал действий'],
      [
        'Filter authorized ship activity and trace persisted operations.',
        'Фильтрация доступных записей корабля и просмотр проведённых операций.'
      ]
    ),
    application(
      'notifications-center',
      'notifications',
      'universo-mmoomm',
      'platformo-mui',
      'dashboard',
      ['notifications'],
      'universo-mmoomm://application/notifications-center',
      ['Notifications Center', 'Центр уведомлений'],
      [
        'Review user-scoped notices and open reauthorized destination links.',
        'Просмотр персональных уведомлений и переход по ссылкам с повторной проверкой прав.'
      ]
    ),
    application(
      'station-services',
      'station-services',
      'universo-mmoomm',
      'platformo-mui',
      'dashboard',
      ['station-services'],
      'universo-mmoomm://application/station-services',
      ['Station Services', 'Сервисы станции'],
      [
        'Check station services and manage refuelling, repairs, and local stock.',
        'Проверка сервисов станции, заправка, ремонт и локальные запасы.'
      ]
    ),
    application(
      'world-administration',
      'world-administration',
      'universo-mmoomm',
      'platformo-mui',
      'dashboard',
      ['world-administration'],
      'universo-mmoomm://application/world-administration',
      ['World Administration', 'Администрирование мира'],
      [
        'Author and audit world reference data and product policy through the platform.',
        'Редактирование и аудит справочников и правил мира средствами платформы.'
      ]
    ),
    application(
      'digital-twin-production',
      'digital-twin-production',
      'universo-industrial-twin',
      'platformo-mui',
      'dashboard',
      ['digital-twin'],
      'universo-industrial-twin://application/production-workbench',
      ['Production Digital Twin', 'Цифровой двойник производства'],
      [
        'Model production stages, dependencies, resources, and capacities for reuse.',
        'Моделирование этапов, зависимостей, ресурсов и мощностей производства для повторного использования.'
      ]
    ),
    application(
      'industrial-dispatch',
      'logistics-dispatch',
      'universo-industrial-twin',
      'platformo-mui',
      'dashboard',
      ['industrial-dispatch'],
      'universo-industrial-twin://application/dispatch',
      ['Industrial Dispatch', 'Диспетчеризация производства'],
      [
        'Coordinate production orders and material movement across facilities.',
        'Координация производственных заказов и перемещения материалов между площадками.'
      ]
    )
  ]
}

const fail = (path, message) => {
  throw new TypeError(`Invalid MMOOMM MVP Plus suite catalog at ${path}: ${message}`)
}

const isRecord = (value) => value !== null && typeof value === 'object' && !Array.isArray(value)

const expectRecord = (value, path, allowedKeys) => {
  if (!isRecord(value)) fail(path, 'expected an object')
  const actualKeys = Object.keys(value).sort()
  const expectedKeys = [...allowedKeys].sort()
  if (actualKeys.length !== expectedKeys.length || actualKeys.some((key, index) => key !== expectedKeys[index])) {
    fail(path, `expected exactly these keys: ${expectedKeys.join(', ')}`)
  }
  return value
}

const expectText = (value, path, pattern) => {
  if (typeof value !== 'string' || !value.trim() || (pattern && !pattern.test(value))) fail(path, 'expected a valid non-empty string')
  return value
}

const expectLocalized = (value, path) => {
  const localizedText = expectRecord(value, path, ['en', 'ru'])
  expectText(localizedText.en, `${path}.en`)
  expectText(localizedText.ru, `${path}.ru`)
}

const expectUnique = (values, path) => {
  if (new Set(values).size !== values.length) fail(path, 'values must be unique')
}

const deepFreeze = (value) => {
  if (!isRecord(value) && !Array.isArray(value)) return value
  for (const child of Object.values(value)) deepFreeze(child)
  return Object.freeze(value)
}

const requiredCatalogSourceKeys = ['catalogId', 'catalogVersion', 'productPackage', 'minimumApplicationCount', 'sources', 'applications']

export const validateMmoommMvpPlusSuiteCatalog = (input) => {
  const catalog = expectRecord(input, '$', requiredCatalogSourceKeys)
  if (catalog.catalogId !== 'mmoomm.mvp-plus.application-suite') fail('$.catalogId', 'unsupported catalog id')
  if (typeof catalog.catalogVersion !== 'string' || !/^\d+\.\d+\.\d+(?:-[A-Za-z0-9.-]+)?$/u.test(catalog.catalogVersion)) {
    fail('$.catalogVersion', 'expected a semantic version')
  }
  if (catalog.productPackage !== '@teknokomo/mmoomm-playcanvas') fail('$.productPackage', 'unexpected product package')
  if (!Number.isSafeInteger(catalog.minimumApplicationCount) || catalog.minimumApplicationCount < 20) {
    fail('$.minimumApplicationCount', 'minimum application count must be at least 20')
  }
  if (!Array.isArray(catalog.sources) || catalog.sources.length < 20) fail('$.sources', 'at least 20 source metahubs are required')
  if (!Array.isArray(catalog.applications) || catalog.applications.length < catalog.minimumApplicationCount) {
    fail('$.applications', `at least ${catalog.minimumApplicationCount} application roles are required`)
  }

  const sourceKeys = new Set()
  const sourceByKey = new Map()
  catalog.sources.forEach((entry, index) => {
    const path = `$.sources[${index}]`
    const item = expectRecord(entry, path, ['key', 'productId', 'templateCodename', 'sourceIdentity', 'name', 'purpose'])
    expectText(item.key, `${path}.key`, /^[a-z][a-z0-9-]{1,63}$/u)
    expectText(item.productId, `${path}.productId`, /^[a-z][a-z0-9-]{1,63}$/u)
    if (!['basic', 'empty', 'playcanvas'].includes(item.templateCodename)) {
      fail(`${path}.templateCodename`, 'unsupported current metahub template')
    }
    expectText(item.sourceIdentity, `${path}.sourceIdentity`, /^[a-z][a-z0-9+.-]*:\/\/[a-z0-9._/-]+$/u)
    if (!item.sourceIdentity.startsWith(`${item.productId}://`)) {
      fail(`${path}.sourceIdentity`, 'identity scheme must match its product identity')
    }
    expectLocalized(item.name, `${path}.name`)
    expectLocalized(item.purpose, `${path}.purpose`)
    sourceKeys.add(item.key)
    sourceByKey.set(item.key, item)
  })
  expectUnique(
    catalog.sources.map(({ key }) => key),
    '$.sources[].key'
  )
  expectUnique(
    catalog.sources.map(({ sourceIdentity }) => sourceIdentity),
    '$.sources[].sourceIdentity'
  )

  const applicationByKey = new Map()
  const sourceUsage = new Set()
  catalog.applications.forEach((entry, index) => {
    const path = `$.applications[${index}]`
    const item = expectRecord(entry, path, [
      'key',
      'role',
      'productId',
      'renderer',
      'templateKey',
      'sourceKeys',
      'sourceIdentity',
      'name',
      'purpose',
      'requiredLinks'
    ])
    expectText(item.key, `${path}.key`, /^[a-z][a-z0-9-]{1,63}$/u)
    expectText(item.role, `${path}.role`, /^[a-z][a-z0-9-]{1,63}$/u)
    expectText(item.productId, `${path}.productId`, /^[a-z][a-z0-9-]{1,63}$/u)
    if (!['playcanvas-full-window', 'platformo-mui'].includes(item.renderer)) fail(`${path}.renderer`, 'unsupported renderer')
    if (!['playcanvas', 'dashboard', 'messenger-app'].includes(item.templateKey))
      fail(`${path}.templateKey`, 'unsupported application template')
    if ((item.renderer === 'playcanvas-full-window') !== (item.templateKey === 'playcanvas')) {
      fail(path, 'renderer and application template do not match')
    }
    expectText(item.sourceIdentity, `${path}.sourceIdentity`, /^[a-z][a-z0-9+.-]*:\/\/[a-z0-9._/-]+$/u)
    if (!item.sourceIdentity.startsWith(`${item.productId}://`)) {
      fail(`${path}.sourceIdentity`, 'identity scheme must match its product identity')
    }
    expectLocalized(item.name, `${path}.name`)
    expectLocalized(item.purpose, `${path}.purpose`)
    if (!Array.isArray(item.sourceKeys) || item.sourceKeys.length === 0) fail(`${path}.sourceKeys`, 'at least one source is required')
    expectUnique(item.sourceKeys, `${path}.sourceKeys`)
    for (const [sourceIndex, sourceKey] of item.sourceKeys.entries()) {
      const source = sourceByKey.get(sourceKey)
      if (!source) fail(`${path}.sourceKeys[${sourceIndex}]`, `unknown source key ${String(sourceKey)}`)
      if (sourceIndex === 0 && source.productId !== item.productId) {
        fail(`${path}.productId`, 'application product identity must match its primary source')
      }
      sourceUsage.add(sourceKey)
    }
    if (!Array.isArray(item.requiredLinks)) fail(`${path}.requiredLinks`, 'expected an array')
    item.requiredLinks.forEach((link, linkIndex) => {
      const linkPath = `${path}.requiredLinks[${linkIndex}]`
      const normalizedLink = expectRecord(link, linkPath, ['kind', 'targetApplicationKey', 'sourceKey'])
      if (normalizedLink.kind !== 'application-provider') fail(`${linkPath}.kind`, 'unsupported required link kind')
      expectText(normalizedLink.targetApplicationKey, `${linkPath}.targetApplicationKey`, /^[a-z][a-z0-9-]{1,63}$/u)
      expectText(normalizedLink.sourceKey, `${linkPath}.sourceKey`, /^[a-z][a-z0-9-]{1,63}$/u)
      if (!item.sourceKeys.includes(normalizedLink.sourceKey))
        fail(`${linkPath}.sourceKey`, 'required source is absent from the consumer app')
    })
    expectUnique(
      item.requiredLinks.map(({ targetApplicationKey, sourceKey }) => `${targetApplicationKey}\u0000${sourceKey}`),
      `${path}.requiredLinks`
    )
    applicationByKey.set(item.key, item)
  })
  expectUnique(
    catalog.applications.map(({ key }) => key),
    '$.applications[].key'
  )
  expectUnique(
    catalog.applications.map(({ role }) => role),
    '$.applications[].role'
  )
  expectUnique(
    catalog.applications.map(({ sourceIdentity }) => sourceIdentity),
    '$.applications[].sourceIdentity'
  )
  expectUnique(
    catalog.applications.map(({ purpose }) => `${purpose.en}\u0000${purpose.ru}`),
    '$.applications[].purpose'
  )

  if (sourceUsage.size !== sourceKeys.size) fail('$.sources', 'every source metahub must be used by an application role')
  for (const [index, item] of catalog.applications.entries()) {
    for (const [linkIndex, link] of item.requiredLinks.entries()) {
      const target = applicationByKey.get(link.targetApplicationKey)
      if (!target) fail(`$.applications[${index}].requiredLinks[${linkIndex}].targetApplicationKey`, 'unknown application key')
      if (target.key === item.key) fail(`$.applications[${index}].requiredLinks[${linkIndex}]`, 'an application cannot link to itself')
      if (!target.sourceKeys.includes(link.sourceKey)) {
        fail(`$.applications[${index}].requiredLinks[${linkIndex}].sourceKey`, 'target application does not publish the required source')
      }
    }
  }

  const fullWindow = catalog.applications.find(({ role }) => role === 'mmoomm-full-window')
  if (
    !fullWindow ||
    fullWindow.key !== 'mmoomm-full-window' ||
    fullWindow.productId !== 'universo-mmoomm' ||
    fullWindow.renderer !== 'playcanvas-full-window' ||
    !fullWindow.sourceKeys.includes('mmoomm-runtime') ||
    !fullWindow.sourceKeys.includes('ringo-provider') ||
    sourceByKey.get('mmoomm-runtime')?.templateCodename !== 'playcanvas'
  ) {
    fail('$.applications', 'the MMOOMM full-window PlayCanvas role and source are required')
  }

  const provider = catalog.applications.find(({ role }) => role === 'ringo-provider')
  if (
    !provider ||
    provider.key !== 'ringo-standalone' ||
    provider.productId !== 'universo-ringo' ||
    provider.renderer !== 'platformo-mui' ||
    provider.templateKey !== 'messenger-app' ||
    provider.sourceKeys.length !== 1 ||
    provider.sourceKeys[0] !== 'ringo-provider' ||
    provider.requiredLinks.length !== 0
  ) {
    fail('$.applications', 'the standalone Ringo provider role and source are required')
  }

  const ringoLink = fullWindow?.requiredLinks.find(({ kind }) => kind === 'application-provider')
  if (
    fullWindow?.requiredLinks.length !== 1 ||
    ringoLink?.targetApplicationKey !== provider.key ||
    ringoLink.sourceKey !== 'ringo-provider'
  ) {
    fail('$.applications', 'the MMOOMM full-window app must consume the standalone Ringo provider publication')
  }

  return deepFreeze(structuredClone(catalog))
}

export const parseMmoommMvpPlusSuiteCatalog = (serialized) => {
  if (typeof serialized !== 'string' || serialized.length > 1_000_000) {
    fail('$', 'serialized catalog must be a string under 1 MiB')
  }
  let parsed
  try {
    parsed = JSON.parse(serialized)
  } catch {
    fail('$', 'serialized catalog is not valid JSON')
  }
  return validateMmoommMvpPlusSuiteCatalog(parsed)
}

export const MMOOMM_MVP_PLUS_SUITE_CATALOG = validateMmoommMvpPlusSuiteCatalog(catalogSource)

export const getMmoommMvpPlusApplicationRole = (applicationKey) =>
  MMOOMM_MVP_PLUS_SUITE_CATALOG.applications.find(({ key }) => key === applicationKey)
