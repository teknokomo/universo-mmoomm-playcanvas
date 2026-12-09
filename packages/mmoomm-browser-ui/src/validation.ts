import type {
  PlayCanvasWidgetController,
  PlayCanvasWidgetText,
  PlayCanvasWidgetViewModel
} from '@teknokomo/platformo-react-contracts/playcanvas/host'

const TONES = new Set(['default', 'error', 'info', 'success', 'warning'])
const ACTION_ICONS = new Set(['dialog', 'action', 'navigate', 'stop', 'reset-view', 'zoom-in', 'zoom-out', 'rotate-left', 'rotate-right'])

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value)

const isFiniteNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value)

const isWidgetText = (value: unknown, seen = new Set<object>()): value is PlayCanvasWidgetText => {
  if (!isRecord(value) || typeof value.key !== 'string' || typeof value.defaultValue !== 'string' || seen.has(value)) return false
  seen.add(value)

  const localizedIsValid =
    value.localized === undefined ||
    (isRecord(value.localized) && Object.values(value.localized).every((entry) => typeof entry === 'string'))
  const valuesAreValid =
    value.values === undefined ||
    (isRecord(value.values) &&
      Object.values(value.values).every((entry) => typeof entry === 'string' || isFiniteNumber(entry) || isWidgetText(entry, seen)))

  seen.delete(value)
  return localizedIsValid && valuesAreValid
}

const isAction = (value: unknown): boolean =>
  isRecord(value) &&
  typeof value.id === 'string' &&
  isWidgetText(value.label) &&
  ACTION_ICONS.has(String(value.icon)) &&
  typeof value.disabled === 'boolean' &&
  (value.shortcut === undefined || typeof value.shortcut === 'string') &&
  (value.dialogId === undefined || typeof value.dialogId === 'string')

const isChoice = (value: unknown): boolean =>
  isRecord(value) &&
  typeof value.value === 'string' &&
  isWidgetText(value.label) &&
  (value.detail === undefined || isWidgetText(value.detail)) &&
  typeof value.pressed === 'boolean'

const isPanel = (value: unknown): boolean =>
  isRecord(value) &&
  typeof value.id === 'string' &&
  isWidgetText(value.label) &&
  (value.selectedSummary === undefined || isWidgetText(value.selectedSummary)) &&
  Array.isArray(value.choices) &&
  value.choices.every(isChoice)

const isDialogRow = (value: unknown): boolean =>
  isRecord(value) &&
  typeof value.id === 'string' &&
  isWidgetText(value.label) &&
  isWidgetText(value.value) &&
  (value.tone === undefined || TONES.has(String(value.tone)))

const isDialogField = (value: unknown): boolean =>
  isRecord(value) &&
  typeof value.id === 'string' &&
  isWidgetText(value.label) &&
  typeof value.value === 'string' &&
  (value.type === 'text' || value.type === 'number') &&
  (value.min === undefined || isFiniteNumber(value.min)) &&
  (value.step === undefined || isFiniteNumber(value.step)) &&
  (value.disabled === undefined || typeof value.disabled === 'boolean') &&
  (value.error === undefined || typeof value.error === 'boolean') &&
  (value.helperText === undefined || isWidgetText(value.helperText))

const isDialogSection = (value: unknown): boolean =>
  isRecord(value) &&
  typeof value.id === 'string' &&
  (value.title === undefined || isWidgetText(value.title)) &&
  (value.description === undefined || isWidgetText(value.description)) &&
  (value.rows === undefined || (Array.isArray(value.rows) && value.rows.every(isDialogRow))) &&
  (value.fields === undefined || (Array.isArray(value.fields) && value.fields.every(isDialogField))) &&
  (value.actions === undefined || (Array.isArray(value.actions) && value.actions.every(isDialogAction))) &&
  (value.progress === undefined || isDialogProgress(value.progress))

function isDialogAction(value: unknown): boolean {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    isWidgetText(value.label) &&
    (value.disabled === undefined || typeof value.disabled === 'boolean')
  )
}

function isDialogProgress(value: unknown): boolean {
  return isRecord(value) && isFiniteNumber(value.value) && isFiniteNumber(value.max) && isWidgetText(value.label)
}

const isDialog = (value: unknown): boolean =>
  isRecord(value) &&
  typeof value.id === 'string' &&
  isWidgetText(value.title) &&
  (value.closeLabel === undefined || isWidgetText(value.closeLabel)) &&
  Array.isArray(value.sections) &&
  value.sections.every(isDialogSection)

const isAlert = (value: unknown): boolean =>
  isRecord(value) &&
  typeof value.id === 'string' &&
  typeof value.tone === 'string' &&
  value.tone !== 'default' &&
  TONES.has(value.tone) &&
  isWidgetText(value.message) &&
  typeof value.dismissible === 'boolean' &&
  (value.action === undefined || (isRecord(value.action) && typeof value.action.id === 'string' && isWidgetText(value.action.label)))

const isHudItem = (value: unknown): boolean =>
  isRecord(value) &&
  typeof value.id === 'string' &&
  isWidgetText(value.message) &&
  (value.tone === undefined || TONES.has(String(value.tone)))

export const isPlayCanvasWidgetController = (value: unknown): value is PlayCanvasWidgetController =>
  isRecord(value) &&
  typeof value.getSnapshot === 'function' &&
  typeof value.subscribe === 'function' &&
  typeof value.dispatch === 'function'

export const isPlayCanvasWidgetViewModel = (value: unknown): value is PlayCanvasWidgetViewModel => {
  if (!isRecord(value) || !isRecord(value.status) || !isRecord(value.participants) || !isRecord(value.hud)) return false

  return (
    typeof value.status.id === 'string' &&
    isWidgetText(value.status.message) &&
    TONES.has(String(value.status.tone)) &&
    (value.status.testId === undefined || typeof value.status.testId === 'string') &&
    isFiniteNumber(value.participants.total) &&
    isFiniteNumber(value.participants.remote) &&
    (value.participantLabel === undefined || isWidgetText(value.participantLabel)) &&
    typeof value.showViewOnly === 'boolean' &&
    Array.isArray(value.actions) &&
    value.actions.every(isAction) &&
    typeof value.hud.visible === 'boolean' &&
    Array.isArray(value.hud.items) &&
    value.hud.items.every(isHudItem) &&
    Array.isArray(value.panels) &&
    value.panels.every(isPanel) &&
    Array.isArray(value.dialogs) &&
    value.dialogs.every(isDialog) &&
    Array.isArray(value.alerts) &&
    value.alerts.every(isAlert)
  )
}
