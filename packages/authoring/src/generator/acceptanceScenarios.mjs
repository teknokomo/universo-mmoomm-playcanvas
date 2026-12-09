const CATALOG_ID = 'mmoomm.mvp-plus.acceptance'
const PRODUCT_PACKAGE = '@teknokomo/mmoomm-playcanvas'
const PRODUCT_SUBPATH = './acceptance-scenarios'
const FEATURE_SURFACES = Object.freeze({
  mining: ['./runtime'],
  economy: ['./runtime'],
  'ship-operations': ['./browser-ui'],
  production: ['./runtime'],
  mission: ['./runtime', './browser-ui'],
  navigation: ['./browser-ui'],
  exploration: ['./browser-ui'],
  ringo: ['./browser-ui']
})
const OPERATION_NAMES = Object.freeze({
  'runtime-action': new Set(['fire-mining', 'economy-trade-buy', 'economy-trade-sell']),
  'host-command': new Set([
    'mmoomm.mission.accept',
    'mmoomm.mission.refresh',
    'mmoomm.mission.claim',
    'mmoomm.production.initialize',
    'mmoomm.production.reserve',
    'mmoomm.production.start',
    'mmoomm.production.complete',
    'mmoomm.ship.inventory.transfer',
    'mmoomm.ship.fitting.preview',
    'mmoomm.ship.fitting.apply'
  ]),
  'browser-client-method': new Set([
    'scan',
    'loadJournal',
    'snapshot',
    'reserve',
    'commit',
    'arrive',
    'createConversation',
    'sendMessage',
    'listMessages'
  ])
})
const FEATURE_OPERATIONS = Object.freeze({
  mining: { 'runtime-action': ['fire-mining'] },
  economy: { 'runtime-action': ['economy-trade-buy', 'economy-trade-sell'] },
  'ship-operations': {
    'host-command': ['mmoomm.ship.inventory.transfer', 'mmoomm.ship.fitting.preview', 'mmoomm.ship.fitting.apply']
  },
  production: {
    'host-command': ['mmoomm.production.initialize', 'mmoomm.production.reserve', 'mmoomm.production.start', 'mmoomm.production.complete']
  },
  mission: {
    'host-command': ['mmoomm.mission.accept', 'mmoomm.mission.refresh', 'mmoomm.mission.claim'],
    'browser-client-method': ['snapshot', 'reserve', 'commit', 'arrive']
  },
  navigation: { 'browser-client-method': ['snapshot', 'reserve', 'commit', 'arrive'] },
  exploration: { 'browser-client-method': ['scan', 'loadJournal'] },
  ringo: { 'browser-client-method': ['createConversation', 'sendMessage', 'listMessages'] }
})

const isRecord = (value) => {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false
  const prototype = Object.getPrototypeOf(value)
  if (prototype !== Object.prototype && prototype !== null) return false
  return Reflect.ownKeys(value).every((key) => {
    if (typeof key !== 'string') return false
    const descriptor = Object.getOwnPropertyDescriptor(value, key)
    return descriptor !== undefined && Object.hasOwn(descriptor, 'value')
  })
}

const fail = (path, expectation) => {
  throw new TypeError(`Invalid MMOOMM acceptance catalog at ${path}: ${expectation}`)
}

const exactKeys = (value, expectedKeys, path) => {
  if (!isRecord(value)) fail(path, 'expected a plain object')
  const actualKeys = Reflect.ownKeys(value).sort()
  const sortedExpectedKeys = [...expectedKeys].sort()
  if (actualKeys.length !== sortedExpectedKeys.length || actualKeys.some((key, index) => key !== sortedExpectedKeys[index])) {
    fail(path, `expected exactly these keys: ${sortedExpectedKeys.join(', ')}`)
  }
}

const requireString = (value, path, { max = 500, pattern } = {}) => {
  if (typeof value !== 'string' || value.length === 0 || value.length > max || value.trim() !== value) {
    fail(path, `expected a trimmed non-empty string of at most ${max} characters`)
  }
  if (/[\u0000-\u001f\u007f]/u.test(value)) fail(path, 'control characters are not supported')
  if (pattern && !pattern.test(value)) fail(path, 'value has an unsupported format')
}

const validateLocalizedText = (value, path) => {
  exactKeys(value, ['en', 'ru'], path)
  requireString(value.en, `${path}.en`, { max: 1000 })
  requireString(value.ru, `${path}.ru`, { max: 1000 })
}

const validateArray = (value, path, { min = 0, max = 32 } = {}) => {
  if (!Array.isArray(value) || value.length < min || value.length > max || Object.getPrototypeOf(value) !== Array.prototype) {
    fail(path, `expected a standard array with ${min} to ${max} entries`)
  }
  const ownKeys = Reflect.ownKeys(value)
  if (ownKeys.length !== value.length + 1 || !ownKeys.includes('length')) {
    fail(path, 'arrays must be dense and must not have extra properties')
  }
  return Array.from({ length: value.length }, (_, index) => {
    const descriptor = Object.getOwnPropertyDescriptor(value, String(index))
    if (!descriptor || !Object.hasOwn(descriptor, 'value') || !descriptor.enumerable) {
      fail(`${path}[${index}]`, 'array entries must be dense data properties')
    }
    return descriptor.value
  })
}

const validateStringArray = (value, path, { min = 0, max = 16, pattern } = {}) => {
  const entries = validateArray(value, path, { min, max })
  entries.forEach((entry, index) => requireString(entry, `${path}[${index}]`, { max: 240, pattern }))
  if (new Set(entries).size !== entries.length) fail(path, 'entries must be unique')
}

const validateSurface = (surface, feature, path) => {
  exactKeys(surface, ['id', 'packageSubpath', 'sourceFiles'], path)
  requireString(surface.id, `${path}.id`, { max: 64, pattern: /^[a-z][a-z0-9-]*$/u })
  if (!FEATURE_SURFACES[feature]?.includes(surface.packageSubpath)) {
    fail(`${path}.packageSubpath`, `surface is not supported for feature ${feature}`)
  }
  validateStringArray(surface.sourceFiles, `${path}.sourceFiles`, {
    min: 1,
    max: 12,
    pattern: /^packages\/(?:authoring|runtime|server-policy|mmoomm-browser-ui)\/[A-Za-z0-9_.\/-]+$/u
  })
  for (const sourceFile of surface.sourceFiles) {
    if (sourceFile.includes('..') || sourceFile.includes('//') || sourceFile.includes('/dist/')) {
      fail(`${path}.sourceFiles`, 'paths must be canonical source paths inside the product package')
    }
  }
}

const validateDataReference = (reference, path) => {
  exactKeys(reference, ['objectCodename', 'key'], path)
  requireString(reference.objectCodename, `${path}.objectCodename`, { max: 100, pattern: /^[A-Za-z][A-Za-z0-9]*$/u })
  requireString(reference.key, `${path}.key`, { max: 100, pattern: /^[a-z][a-z0-9-]*$/u })
}

const validateOperation = (operation, feature, surface, path) => {
  exactKeys(operation, ['kind', 'name'], path)
  if (!Object.hasOwn(OPERATION_NAMES, operation.kind)) fail(`${path}.kind`, 'unsupported operation kind')
  requireString(operation.name, `${path}.name`, { max: 120, pattern: /^[A-Za-z][A-Za-z0-9.-]*$/u })
  if (!OPERATION_NAMES[operation.kind].has(operation.name)) fail(`${path}.name`, 'operation is not part of the supported MMOOMM surface')
  const validKindForSurface =
    (surface.packageSubpath === './runtime' && ['runtime-action', 'host-command'].includes(operation.kind)) ||
    (surface.packageSubpath === './browser-ui' && ['host-command', 'browser-client-method'].includes(operation.kind))
  if (!validKindForSurface) fail(`${path}.kind`, 'operation kind does not match the public product surface')
  if (!FEATURE_OPERATIONS[feature]?.[operation.kind]?.includes(operation.name)) {
    fail(`${path}.name`, `operation is not supported by feature ${feature}`)
  }
}

const validateStep = (step, scenario, surfacesById, index) => {
  const path = `scenarios[${scenario.id}].steps[${index}]`
  exactKeys(step, ['id', 'surfaceId', 'label', 'operation', 'expectedEffect'], path)
  requireString(step.id, `${path}.id`, { max: 64, pattern: /^[a-z][a-z0-9-]*$/u })
  requireString(step.surfaceId, `${path}.surfaceId`, { max: 64, pattern: /^[a-z][a-z0-9-]*$/u })
  const surface = surfacesById.get(step.surfaceId)
  if (!surface) fail(`${path}.surfaceId`, 'must reference a declared scenario surface')
  validateLocalizedText(step.label, `${path}.label`)
  validateOperation(step.operation, scenario.feature, surface, `${path}.operation`)
  exactKeys(step.expectedEffect, ['key', 'description'], `${path}.expectedEffect`)
  requireString(step.expectedEffect.key, `${path}.expectedEffect.key`, {
    max: 120,
    pattern: /^[a-z][a-z0-9]*(?:[.-][a-z0-9]+)*$/u
  })
  validateLocalizedText(step.expectedEffect.description, `${path}.expectedEffect.description`)
}

const cloneAndFreeze = (value) => {
  if (Array.isArray(value)) return Object.freeze(Array.from(value, cloneAndFreeze))
  if (!isRecord(value)) return value
  return Object.freeze(Object.fromEntries(Object.entries(value).map(([key, entry]) => [key, cloneAndFreeze(entry)])))
}

/** Validates and returns an immutable copy of a product-owned scenario catalog. */
export const validateMmoommAcceptanceScenarioCatalog = (input) => {
  exactKeys(input, ['catalogId', 'catalogVersion', 'productPackage', 'target', 'scenarios'], 'catalog')
  if (input.catalogId !== CATALOG_ID) fail('catalogId', `must equal ${CATALOG_ID}`)
  requireString(input.catalogVersion, 'catalogVersion', { max: 32, pattern: /^\d+\.\d+\.\d+$/u })
  if (input.productPackage !== PRODUCT_PACKAGE) fail('productPackage', `must equal ${PRODUCT_PACKAGE}`)

  exactKeys(input.target, ['metahubCodename', 'applicationKey'], 'target')
  if (input.target.metahubCodename !== 'UniversoMmoomm' || input.target.applicationKey !== 'mmoomm-app') {
    fail('target', 'must identify the existing MMOOMM metahub and application definition')
  }

  const scenarios = validateArray(input.scenarios, 'scenarios', { min: 1, max: 32 })
  const scenarioIds = new Set()
  for (const [index, scenario] of scenarios.entries()) {
    const path = `scenarios[${index}]`
    exactKeys(scenario, ['id', 'feature', 'title', 'summary', 'preconditions', 'surfaces', 'dataRefs', 'steps'], path)
    requireString(scenario.id, `${path}.id`, { max: 120, pattern: /^[a-z][a-z0-9]*(?:[.-][a-z0-9]+)*$/u })
    if (scenarioIds.has(scenario.id)) fail(`${path}.id`, 'scenario IDs must be unique')
    scenarioIds.add(scenario.id)
    if (!Object.hasOwn(FEATURE_SURFACES, scenario.feature)) fail(`${path}.feature`, 'unsupported MMOOMM feature')
    validateLocalizedText(scenario.title, `${path}.title`)
    validateLocalizedText(scenario.summary, `${path}.summary`)

    validateArray(scenario.preconditions, `${path}.preconditions`, { max: 8 }).forEach((precondition, preconditionIndex) =>
      validateLocalizedText(precondition, `${path}.preconditions[${preconditionIndex}]`)
    )

    const surfaces = validateArray(scenario.surfaces, `${path}.surfaces`, { min: 1, max: 8 })
    const surfacesById = new Map()
    for (const [surfaceIndex, surface] of surfaces.entries()) {
      validateSurface(surface, scenario.feature, `${path}.surfaces[${surfaceIndex}]`)
      if (surfacesById.has(surface.id)) fail(`${path}.surfaces[${surfaceIndex}].id`, 'surface IDs must be unique')
      surfacesById.set(surface.id, surface)
    }

    const dataRefs = validateArray(scenario.dataRefs, `${path}.dataRefs`, { max: 24 })
    const dataRefKeys = new Set()
    dataRefs.forEach((reference, referenceIndex) => {
      validateDataReference(reference, `${path}.dataRefs[${referenceIndex}]`)
      const key = `${reference.objectCodename}:${reference.key}`
      if (dataRefKeys.has(key)) fail(`${path}.dataRefs[${referenceIndex}]`, 'authored data references must be unique')
      dataRefKeys.add(key)
    })

    const steps = validateArray(scenario.steps, `${path}.steps`, { min: 1, max: 24 })
    const stepIds = new Set()
    for (const [stepIndex, step] of steps.entries()) {
      validateStep(step, scenario, surfacesById, stepIndex)
      if (stepIds.has(step.id)) fail(`${path}.steps[${stepIndex}].id`, 'step IDs must be unique within a scenario')
      stepIds.add(step.id)
    }
  }

  return /** @type {import('./acceptanceScenarios').MmoommAcceptanceScenarioCatalog} */ (cloneAndFreeze(input))
}

/** Parses serialized catalog JSON and applies the same strict validation as object input. */
export const parseMmoommAcceptanceScenarioCatalog = (serialized) => {
  if (typeof serialized !== 'string' || serialized.length > 250_000) {
    fail('serialized', 'expected JSON text of at most 250000 characters')
  }
  let parsed
  try {
    parsed = JSON.parse(serialized)
  } catch {
    fail('serialized', 'expected valid JSON')
  }
  return validateMmoommAcceptanceScenarioCatalog(parsed)
}

const catalogSource = {
  catalogId: CATALOG_ID,
  catalogVersion: '1.0.0',
  productPackage: PRODUCT_PACKAGE,
  target: { metahubCodename: 'UniversoMmoomm', applicationKey: 'mmoomm-app' },
  scenarios: [
    {
      id: 'mmoomm.mining.ore-extraction',
      feature: 'mining',
      title: { en: 'Extract ore', ru: 'Добыть руду' },
      summary: {
        en: 'Use the existing mining action and verify the authoritative asteroid and cargo effects.',
        ru: 'Выполнить существующее действие добычи и проверить подтверждённое сервером изменение астероида и груза.'
      },
      preconditions: [
        {
          en: 'The player has an active ship-control lease and a compatible mining laser.',
          ru: 'У игрока есть активная аренда управления кораблём и совместимый буровой лазер.'
        },
        {
          en: 'An eligible asteroid is in mining range and has remaining material.',
          ru: 'Подходящий астероид находится в радиусе добычи и содержит остаточный материал.'
        }
      ],
      surfaces: [
        {
          id: 'runtime',
          packageSubpath: './runtime',
          sourceFiles: [
            'packages/runtime/src/adapter/widgetController.ts',
            'packages/runtime/src/mining/layer.ts',
            'packages/server-policy/src/economy/miningPolicy.ts',
            'packages/authoring/src/generator/data.ts'
          ]
        }
      ],
      dataRefs: [],
      steps: [
        {
          id: 'fire-mining',
          surfaceId: 'runtime',
          label: { en: 'Fire the mining laser', ru: 'Включить буровой лазер' },
          operation: { kind: 'runtime-action', name: 'fire-mining' },
          expectedEffect: {
            key: 'mining.asteroid-and-cargo-updated',
            description: {
              en: 'The server reduces the asteroid reserve and credits the mined material to ship cargo.',
              ru: 'Сервер уменьшает запас астероида и добавляет добытый материал в груз корабля.'
            }
          }
        }
      ]
    },
    {
      id: 'mmoomm.economy.station-purchase',
      feature: 'economy',
      title: { en: 'Buy a station item', ru: 'Купить товар на станции' },
      summary: {
        en: 'Complete a seeded station purchase through the existing economy controls and posting lifecycle.',
        ru: 'Купить товар из исходного ассортимента станции через существующие средства экономики и проведение операции.'
      },
      preconditions: [
        {
          en: 'The player has sufficient wallet balance and the station has stock for the selected item.',
          ru: 'На кошельке игрока достаточно средств, а на станции есть запас выбранного товара.'
        }
      ],
      surfaces: [
        {
          id: 'runtime',
          packageSubpath: './runtime',
          sourceFiles: [
            'packages/runtime/src/adapter/widgetController.ts',
            'packages/authoring/src/generator/data.ts',
            'packages/authoring/modules/mmoomm-economy-posting-module.ts'
          ]
        }
      ],
      dataRefs: [
        { objectCodename: 'FlightStation', key: 'flight-station' },
        { objectCodename: 'Nomenclature', key: 'ore' }
      ],
      steps: [
        {
          id: 'buy-item',
          surfaceId: 'runtime',
          label: { en: 'Buy the selected item', ru: 'Купить выбранный товар' },
          operation: { kind: 'runtime-action', name: 'economy-trade-buy' },
          expectedEffect: {
            key: 'economy.purchase.posted',
            description: {
              en: 'A posted purchase debits the wallet and credits ship inventory exactly once.',
              ru: 'Проведённая покупка один раз списывает средства и добавляет товар в инвентарь корабля.'
            }
          }
        }
      ]
    },
    {
      id: 'mmoomm.ship-operations.fit-and-transfer',
      feature: 'ship-operations',
      title: { en: 'Fit the ship and transfer cargo', ru: 'Оснастить корабль и переместить груз' },
      summary: {
        en: 'Preview and apply a compatible fitting, then transfer an item using the existing ship-operations panel.',
        ru: 'Проверить и применить совместимую комплектацию, затем переместить товар через существующую панель операций корабля.'
      },
      preconditions: [
        {
          en: 'The player ship and the seeded operations station are available in the same world.',
          ru: 'Корабль игрока и исходная операционная станция доступны в одном мире.'
        },
        {
          en: 'The selected fitting is compatible and the transfer stays within cargo limits.',
          ru: 'Выбранное оборудование совместимо, а перемещение не превышает ограничения трюма.'
        }
      ],
      surfaces: [
        {
          id: 'ship-operations',
          packageSubpath: './browser-ui',
          sourceFiles: [
            'packages/mmoomm-browser-ui/src/shipOperationsPanel.ts',
            'packages/server-policy/src/shipOperationsPolicy.ts',
            'packages/authoring/src/generator/shipOperationsDomainData.ts'
          ]
        }
      ],
      dataRefs: [
        { objectCodename: 'MmoommOperationsStation', key: 'sol-station' },
        { objectCodename: 'MmoommShipModel', key: 'scout' }
      ],
      steps: [
        {
          id: 'preview-fitting',
          surfaceId: 'ship-operations',
          label: { en: 'Preview the fitting', ru: 'Проверить комплектацию' },
          operation: { kind: 'host-command', name: 'mmoomm.ship.fitting.preview' },
          expectedEffect: {
            key: 'ship.fitting.compatibility-checked',
            description: {
              en: 'The server reports whether the selected equipment fits the ship slots and power budget.',
              ru: 'Сервер сообщает, подходит ли оборудование слотам корабля и доступной мощности.'
            }
          }
        },
        {
          id: 'apply-fitting',
          surfaceId: 'ship-operations',
          label: { en: 'Apply the fitting', ru: 'Применить комплектацию' },
          operation: { kind: 'host-command', name: 'mmoomm.ship.fitting.apply' },
          expectedEffect: {
            key: 'ship.fitting.persisted',
            description: {
              en: 'The compatible fitting is saved to the player ship.',
              ru: 'Совместимая комплектация сохранена для корабля игрока.'
            }
          }
        },
        {
          id: 'transfer-item',
          surfaceId: 'ship-operations',
          label: { en: 'Transfer an item to ship cargo', ru: 'Переместить товар в трюм корабля' },
          operation: { kind: 'host-command', name: 'mmoomm.ship.inventory.transfer' },
          expectedEffect: {
            key: 'ship.cargo-transfer.persisted',
            description: {
              en: 'Station stock and ship cargo reflect the same confirmed transfer.',
              ru: 'Запас станции и груз корабля отражают одно и то же подтверждённое перемещение.'
            }
          }
        }
      ]
    },
    {
      id: 'mmoomm.production.complete-recipe',
      feature: 'production',
      title: { en: 'Complete a production recipe', ru: 'Выполнить производственный рецепт' },
      summary: {
        en: 'Initialize a facility and complete a job from the existing seeded recipe catalog.',
        ru: 'Инициализировать площадку и выполнить задание по существующему исходному каталогу рецептов.'
      },
      preconditions: [
        {
          en: 'The player can use a production facility and its selected recipe has available inputs.',
          ru: 'Игроку доступна производственная площадка, а для выбранного рецепта есть необходимые материалы.'
        }
      ],
      surfaces: [
        {
          id: 'runtime',
          packageSubpath: './runtime',
          sourceFiles: [
            'packages/runtime/src/adapter/productionWidgetController.ts',
            'packages/server-policy/src/productionPolicy.ts',
            'packages/authoring/src/generator/domainData.ts'
          ]
        }
      ],
      dataRefs: [{ objectCodename: 'ProductionCatalog', key: 'starter' }],
      steps: [
        {
          id: 'initialize-facility',
          surfaceId: 'runtime',
          label: { en: 'Initialize the facility', ru: 'Инициализировать площадку' },
          operation: { kind: 'host-command', name: 'mmoomm.production.initialize' },
          expectedEffect: {
            key: 'production.state.initialized',
            description: {
              en: 'A player-owned production state is available for the facility.',
              ru: 'Для площадки создано состояние производства, принадлежащее игроку.'
            }
          }
        },
        {
          id: 'reserve-job',
          surfaceId: 'runtime',
          label: { en: 'Reserve the production job', ru: 'Зарезервировать производственное задание' },
          operation: { kind: 'host-command', name: 'mmoomm.production.reserve' },
          expectedEffect: {
            key: 'production.inputs-reserved',
            description: {
              en: 'Required recipe inputs are reserved for the job.',
              ru: 'Необходимые материалы рецепта зарезервированы для задания.'
            }
          }
        },
        {
          id: 'start-job',
          surfaceId: 'runtime',
          label: { en: 'Start the production job', ru: 'Запустить производственное задание' },
          operation: { kind: 'host-command', name: 'mmoomm.production.start' },
          expectedEffect: {
            key: 'production.job.running',
            description: {
              en: 'The reserved job enters its running state.',
              ru: 'Зарезервированное задание переходит в состояние выполнения.'
            }
          }
        },
        {
          id: 'complete-job',
          surfaceId: 'runtime',
          label: { en: 'Complete the production job', ru: 'Завершить производственное задание' },
          operation: { kind: 'host-command', name: 'mmoomm.production.complete' },
          expectedEffect: {
            key: 'production.outputs-credited',
            description: {
              en: 'The completed job records its output and consumes the reserved inputs.',
              ru: 'Завершённое задание фиксирует выпуск и расходует зарезервированные материалы.'
            }
          }
        }
      ]
    },
    {
      id: 'mmoomm.mission.visit-frontier-and-claim',
      feature: 'mission',
      title: { en: 'Visit the Frontier and claim the mission', ru: 'Посетить Пограничье и получить награду за миссию' },
      summary: {
        en: 'Accept the authored visit mission, travel through its seeded gate, refresh progress, and claim the reward.',
        ru: 'Принять исходную миссию посещения, пройти через заданные врата, обновить прогресс и получить награду.'
      },
      preconditions: [
        {
          en: 'The visit-frontier mission is available to the player while the ship is in Sol.',
          ru: 'Игроку доступна миссия visit-frontier, а корабль находится в системе Солнца.'
        },
        {
          en: 'The seeded Sol-to-Frontier gate is reachable and the player has an active control lease.',
          ru: 'Исходные врата из системы Солнца в Пограничье доступны, у игрока активна аренда управления.'
        }
      ],
      surfaces: [
        {
          id: 'runtime',
          packageSubpath: './runtime',
          sourceFiles: ['packages/runtime/src/adapter/missionWidgetController.ts', 'packages/authoring/src/generator/domainData.ts']
        },
        {
          id: 'navigation',
          packageSubpath: './browser-ui',
          sourceFiles: [
            'packages/mmoomm-browser-ui/src/navigationPanel.ts',
            'packages/server-policy/src/gateTransferPolicy.ts',
            'packages/authoring/src/generator/domainData.ts'
          ]
        }
      ],
      dataRefs: [
        { objectCodename: 'MissionCatalog', key: 'visit-frontier' },
        { objectCodename: 'FlightGate', key: 'sol-frontier' }
      ],
      steps: [
        {
          id: 'accept-mission',
          surfaceId: 'runtime',
          label: { en: 'Accept the visit mission', ru: 'Принять миссию посещения' },
          operation: { kind: 'host-command', name: 'mmoomm.mission.accept' },
          expectedEffect: {
            key: 'mission.status.accepted',
            description: {
              en: 'The player mission is accepted and its journal event is recorded.',
              ru: 'Миссия принята игроком, запись о событии добавлена в журнал.'
            }
          }
        },
        {
          id: 'reserve-transfer',
          surfaceId: 'navigation',
          label: { en: 'Reserve the gate transfer', ru: 'Зарезервировать переход через врата' },
          operation: { kind: 'browser-client-method', name: 'reserve' },
          expectedEffect: {
            key: 'navigation.transfer.reserved',
            description: {
              en: 'The server reserves the selected source and destination gates for the ship.',
              ru: 'Сервер резервирует для корабля выбранные исходные и целевые врата.'
            }
          }
        },
        {
          id: 'commit-transfer',
          surfaceId: 'navigation',
          label: { en: 'Commit the gate transfer', ru: 'Подтвердить переход через врата' },
          operation: { kind: 'browser-client-method', name: 'commit' },
          expectedEffect: {
            key: 'navigation.transfer.committed',
            description: {
              en: 'The reserved transfer commits and can be recovered after interruption.',
              ru: 'Зарезервированный переход подтверждён и может быть восстановлен после сбоя.'
            }
          }
        },
        {
          id: 'arrive-at-frontier',
          surfaceId: 'navigation',
          label: { en: 'Complete arrival in the Frontier', ru: 'Завершить прибытие в Пограничье' },
          operation: { kind: 'browser-client-method', name: 'arrive' },
          expectedEffect: {
            key: 'navigation.transfer.arrived',
            description: {
              en: 'The ship is authoritatively placed in the Frontier and the visit objective can progress.',
              ru: 'Корабль подтверждённо перемещён в Пограничье, цель посещения может обновить прогресс.'
            }
          }
        },
        {
          id: 'refresh-mission',
          surfaceId: 'runtime',
          label: { en: 'Refresh mission progress', ru: 'Обновить прогресс миссии' },
          operation: { kind: 'host-command', name: 'mmoomm.mission.refresh' },
          expectedEffect: {
            key: 'mission.objective.completed',
            description: {
              en: 'The authoritative visit event completes the seeded mission objective.',
              ru: 'Подтверждённое событие посещения завершает цель исходной миссии.'
            }
          }
        },
        {
          id: 'claim-reward',
          surfaceId: 'runtime',
          label: { en: 'Claim the mission reward', ru: 'Получить награду за миссию' },
          operation: { kind: 'host-command', name: 'mmoomm.mission.claim' },
          expectedEffect: {
            key: 'mission.reward.claimed-once',
            description: {
              en: 'The mission is claimed, its journal is updated, and its reward is granted once.',
              ru: 'Миссия отмечена полученной, журнал обновлён, награда выдана один раз.'
            }
          }
        }
      ]
    },
    {
      id: 'mmoomm.navigation.complete-gate-transfer',
      feature: 'navigation',
      title: { en: 'Complete a gate transfer', ru: 'Завершить переход через врата' },
      summary: {
        en: 'Exercise the existing reserve, commit, and arrive lifecycle over the authored Sol-to-Frontier route.',
        ru: 'Проверить существующий цикл резервирования, подтверждения и прибытия на исходном маршруте из Солнца в Пограничье.'
      },
      preconditions: [
        {
          en: 'The ship is at the authored Sol gate and the destination gate is available.',
          ru: 'Корабль находится у исходных врат Солнца, целевые врата доступны.'
        }
      ],
      surfaces: [
        {
          id: 'navigation',
          packageSubpath: './browser-ui',
          sourceFiles: [
            'packages/mmoomm-browser-ui/src/navigationPanel.ts',
            'packages/server-policy/src/gateTransferPolicy.ts',
            'packages/authoring/src/generator/domainData.ts'
          ]
        }
      ],
      dataRefs: [{ objectCodename: 'FlightGate', key: 'sol-frontier' }],
      steps: [
        {
          id: 'read-navigation-snapshot',
          surfaceId: 'navigation',
          label: { en: 'Load reachable gates', ru: 'Загрузить доступные врата' },
          operation: { kind: 'browser-client-method', name: 'snapshot' },
          expectedEffect: {
            key: 'navigation.snapshot.authoritative',
            description: {
              en: 'The panel displays worlds and gates returned for the authenticated ship.',
              ru: 'Панель показывает миры и врата, полученные для авторизованного корабля.'
            }
          }
        },
        {
          id: 'reserve-transfer',
          surfaceId: 'navigation',
          label: { en: 'Reserve the transfer', ru: 'Зарезервировать переход' },
          operation: { kind: 'browser-client-method', name: 'reserve' },
          expectedEffect: {
            key: 'navigation.transfer.reserved',
            description: {
              en: 'The server records the source, destination, owner, and transfer status.',
              ru: 'Сервер сохраняет источник, назначение, владельца и состояние перехода.'
            }
          }
        },
        {
          id: 'commit-transfer',
          surfaceId: 'navigation',
          label: { en: 'Commit the transfer', ru: 'Подтвердить переход' },
          operation: { kind: 'browser-client-method', name: 'commit' },
          expectedEffect: {
            key: 'navigation.transfer.committed',
            description: {
              en: 'The transfer enters its committed state before arrival.',
              ru: 'Переход переходит в подтверждённое состояние до прибытия.'
            }
          }
        },
        {
          id: 'arrive-at-destination',
          surfaceId: 'navigation',
          label: { en: 'Arrive at the destination', ru: 'Прибыть в пункт назначения' },
          operation: { kind: 'browser-client-method', name: 'arrive' },
          expectedEffect: {
            key: 'navigation.ship-world-updated',
            description: {
              en: 'The ship and active transfer agree on the destination world.',
              ru: 'Мир корабля и активный переход указывают на одно место назначения.'
            }
          }
        }
      ]
    },
    {
      id: 'mmoomm.exploration.scan-and-review-journal',
      feature: 'exploration',
      title: { en: 'Scan and review discoveries', ru: 'Выполнить сканирование и проверить открытия' },
      summary: {
        en: 'Use the existing exploration panel to scan an eligible site and read the persisted discovery journal.',
        ru: 'Выполнить сканирование подходящего места в существующей панели исследования и прочитать сохранённый журнал открытий.'
      },
      preconditions: [
        {
          en: 'The host provides an eligible undiscovered site within scan range and the player has scan authority.',
          ru: 'Хост предоставляет ещё не открытое место в радиусе сканирования, у игрока есть право сканирования.'
        }
      ],
      surfaces: [
        {
          id: 'exploration',
          packageSubpath: './browser-ui',
          sourceFiles: [
            'packages/mmoomm-browser-ui/src/explorationPanel.ts',
            'packages/server-policy/src/explorationPolicy.ts',
            'packages/server-policy/src/explorationController.ts'
          ]
        }
      ],
      dataRefs: [],
      steps: [
        {
          id: 'scan-site',
          surfaceId: 'exploration',
          label: { en: 'Scan the site', ru: 'Просканировать место' },
          operation: { kind: 'browser-client-method', name: 'scan' },
          expectedEffect: {
            key: 'exploration.discovery-recorded',
            description: {
              en: 'An eligible first discovery returns its localized name and configured experience reward.',
              ru: 'Первое открытие подходящего места возвращает локализованное название и заданную награду опыта.'
            }
          }
        },
        {
          id: 'read-exploration-journal',
          surfaceId: 'exploration',
          label: { en: 'Read the discovery journal', ru: 'Прочитать журнал открытий' },
          operation: { kind: 'browser-client-method', name: 'loadJournal' },
          expectedEffect: {
            key: 'exploration.journal.includes-discovery',
            description: {
              en: 'The discovered site is present in the player journal with its recorded reward and time.',
              ru: 'Открытое место присутствует в журнале игрока с зафиксированными наградой и временем.'
            }
          }
        }
      ]
    },
    {
      id: 'mmoomm.ringo.send-and-read-message',
      feature: 'ringo',
      title: { en: 'Send and read a Ringo message', ru: 'Отправить и прочитать сообщение Ringo' },
      summary: {
        en: 'Create a conversation through the product panel, send a message, and verify it is readable by another authorized participant.',
        ru: 'Создать беседу через продуктовую панель, отправить сообщение и проверить, что его видит другой авторизованный участник.'
      },
      preconditions: [
        {
          en: 'The trusted host exposes an authorized Ringo provider and a second eligible participant.',
          ru: 'Доверенный хост предоставляет авторизованный сервис Ringo и второго подходящего участника.'
        }
      ],
      surfaces: [
        {
          id: 'ringo',
          packageSubpath: './browser-ui',
          sourceFiles: ['packages/mmoomm-browser-ui/src/ringoPanel.ts']
        }
      ],
      dataRefs: [],
      steps: [
        {
          id: 'create-conversation',
          surfaceId: 'ringo',
          label: { en: 'Create a provider conversation', ru: 'Создать беседу с провайдером' },
          operation: { kind: 'browser-client-method', name: 'createConversation' },
          expectedEffect: {
            key: 'ringo.conversation.created',
            description: {
              en: 'The provider creates a conversation available to its authorized participants.',
              ru: 'Провайдер создаёт беседу, доступную её авторизованным участникам.'
            }
          }
        },
        {
          id: 'send-message',
          surfaceId: 'ringo',
          label: { en: 'Send a message', ru: 'Отправить сообщение' },
          operation: { kind: 'browser-client-method', name: 'sendMessage' },
          expectedEffect: {
            key: 'ringo.message.persisted-once',
            description: {
              en: 'The message is accepted with its idempotency key and appears once in history.',
              ru: 'Сообщение принято с ключом идемпотентности и появляется в истории один раз.'
            }
          }
        },
        {
          id: 'read-message-as-participant',
          surfaceId: 'ringo',
          label: { en: 'Read the message as the other participant', ru: 'Прочитать сообщение от имени второго участника' },
          operation: { kind: 'browser-client-method', name: 'listMessages' },
          expectedEffect: {
            key: 'ringo.message.visible-to-participant',
            description: {
              en: 'The other authorized participant can read the persisted message.',
              ru: 'Другой авторизованный участник может прочитать сохранённое сообщение.'
            }
          }
        }
      ]
    }
  ]
}

export const MMOOMM_ACCEPTANCE_SCENARIO_CATALOG = validateMmoommAcceptanceScenarioCatalog(catalogSource)

/** Returns the matching product scenario, or undefined when the ID is unknown. */
export const getMmoommAcceptanceScenario = (scenarioId) =>
  MMOOMM_ACCEPTANCE_SCENARIO_CATALOG.scenarios.find((scenario) => scenario.id === scenarioId)
