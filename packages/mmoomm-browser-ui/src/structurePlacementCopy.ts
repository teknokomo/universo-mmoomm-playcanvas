import type { MmoommBrowserUiLocale } from './localization.js'

const COPY = {
  en: {
    title: 'Orbital structures',
    refresh: 'Refresh structures',
    loading: 'Loading placement data…',
    ready: 'Structure data is up to date.',
    unavailable: 'Structure placement is unavailable. Refresh and try again.',
    working: 'Placing structure…',
    operationUnconfirmed: 'The placement could not be confirmed. Refresh before trying again.',
    world: 'Current world',
    availableBlueprints: 'Available structures',
    noBlueprints: 'No structure blueprints are available here.',
    currentPlacements: 'Deployed structures',
    noPlacements: 'No structures have been deployed in this world.',
    place: 'Place at current ship position',
    unavailableAtPosition: 'This structure cannot be placed at the current ship position.',
    cost: 'Required materials',
    stock: 'Available',
    placed: 'Structure placed.',
    zoneUnavailable: 'The current position is outside a valid construction zone.',
    collision: 'There is not enough clear space at the current position.',
    insufficientStock: 'There are not enough materials for this structure.',
    accessDenied: 'You do not have permission to place structures here.',
    stateChanged: 'World data changed in another session. Refresh the structures.',
    structureLimit: 'The placement limit for this world has been reached.',
    genericError: 'The structure could not be placed. Refresh and try again.'
  },
  ru: {
    title: 'Орбитальные сооружения',
    refresh: 'Обновить сооружения',
    loading: 'Загрузка данных размещения…',
    ready: 'Данные сооружений обновлены.',
    unavailable: 'Размещение сооружений недоступно. Обновите данные и повторите попытку.',
    working: 'Размещение сооружения…',
    operationUnconfirmed: 'Не удалось подтвердить размещение. Перед повтором обновите данные.',
    world: 'Текущий мир',
    availableBlueprints: 'Доступные сооружения',
    noBlueprints: 'Здесь нет доступных проектов сооружений.',
    currentPlacements: 'Размещённые сооружения',
    noPlacements: 'В этом мире пока нет сооружений.',
    place: 'Разместить у текущего корабля',
    unavailableAtPosition: 'Здесь нельзя разместить это сооружение.',
    cost: 'Необходимые материалы',
    stock: 'Доступно',
    placed: 'Сооружение размещено.',
    zoneUnavailable: 'Текущая позиция находится вне подходящей зоны строительства.',
    collision: 'На текущей позиции недостаточно свободного места.',
    insufficientStock: 'Для этого сооружения недостаточно материалов.',
    accessDenied: 'У вас нет разрешения размещать сооружения здесь.',
    stateChanged: 'Данные мира изменились в другой сессии. Обновите список сооружений.',
    structureLimit: 'Достигнут лимит сооружений в этом мире.',
    genericError: 'Не удалось разместить сооружение. Обновите данные и повторите попытку.'
  }
} as const

export type StructurePlacementCopyKey = keyof typeof COPY.en

export const structurePlacementText = (key: StructurePlacementCopyKey, locale: MmoommBrowserUiLocale): string => COPY[locale][key]
