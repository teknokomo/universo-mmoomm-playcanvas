import type { MmoommVisualLabScene } from '@teknokomo/mmoomm-playcanvas/contracts'
import type {
  PlayCanvasWidgetActionModel,
  PlayCanvasWidgetChoicePanel,
  PlayCanvasWidgetRealtimeStatus,
  PlayCanvasWidgetText,
  PlayCanvasWidgetViewModel
} from '@teknokomo/platformo-react-contracts/playcanvas/host'
import { buildMmoommWidgetDialogs, type MmoommWidgetDialogContext } from './widgetControllerDialogs.js'
import { buildMmoommWidgetHudPresentation, type MmoommWidgetHudPresentationInput } from './widgetControllerPresentation.js'
import { CAMERA_ACTIONS, STATUS_TEXT, localized } from './widgetControllerText.js'

export interface MmoommWidgetModelContext extends MmoommWidgetDialogContext {
  canControlScene: boolean
  realtimeStatus: PlayCanvasWidgetRealtimeStatus
  participantSummary: Readonly<{ total: number; remote: number }>
  localShipAssigned: boolean
  movementEnabled: boolean
  miningAction: Readonly<{ label: PlayCanvasWidgetText; disabled: boolean }> | null
  controlActions: Readonly<{
    canAcquire: boolean
    acquireLabel: PlayCanvasWidgetText
    release: Readonly<{ disabled: boolean; label: PlayCanvasWidgetText }> | null
  }> | null
  hud: MmoommWidgetHudPresentationInput | null
  visualLabScene: MmoommVisualLabScene | null
  selectedVariant: string | null
  gateTravelPanel: PlayCanvasWidgetChoicePanel | null
  productionPanels: readonly PlayCanvasWidgetChoicePanel[]
  miningAlert: Readonly<{ code: string | null; fallback: string }> | null
}

const buildActions = (context: MmoommWidgetModelContext): readonly PlayCanvasWidgetActionModel[] => {
  if (context.isVisualShowcase) return CAMERA_ACTIONS
  const actions: PlayCanvasWidgetActionModel[] = []
  if (context.runtimeAccessMode === 'member') {
    actions.push({
      id: 'open-economy',
      label: localized('playcanvasCanvas.openEconomy', 'Economy'),
      icon: 'dialog',
      disabled: false,
      dialogId: 'economy'
    })
    if (context.canOpenGateTravel) {
      actions.push({
        id: 'open-gate-travel',
        label: localized('playcanvasCanvas.gateTravel.open', 'Gate travel'),
        icon: 'dialog',
        disabled: false,
        dialogId: 'gate-travel'
      })
    }
    if (context.canControlScene && context.controlActions) {
      actions.push({
        id: 'acquire-control',
        label: context.controlActions.acquireLabel,
        icon: 'action',
        disabled: !context.controlActions.canAcquire
      })
      if (context.controlActions.release) {
        actions.push({
          id: 'release-control',
          label: context.controlActions.release.label,
          icon: 'action',
          disabled: context.controlActions.release.disabled
        })
      }
    }
    actions.push({
      id: 'fire-mining',
      label: context.miningAction?.label ?? localized('playcanvasCanvas.mining.fire', 'Fire mining laser'),
      icon: 'action',
      disabled: context.miningAction?.disabled ?? true,
      shortcut: 'f'
    })
  }
  actions.push(
    {
      id: 'move-to-target',
      label: localized('playcanvasCanvas.moveToTarget', 'Move to target'),
      icon: 'navigate',
      disabled: !context.movementEnabled,
      shortcut: 'Enter'
    },
    {
      id: 'stop',
      label: localized('playcanvasCanvas.stop', 'Stop'),
      icon: 'stop',
      disabled: !context.movementEnabled,
      shortcut: 'Escape'
    },
    ...CAMERA_ACTIONS
  )
  return actions
}

const buildHudItems = (context: MmoommWidgetModelContext): PlayCanvasWidgetViewModel['hud']['items'] => {
  if (context.runtimeAccessMode !== 'member' || context.isVisualShowcase || !context.hud) return []
  return buildMmoommWidgetHudPresentation(context.hud)
}

const buildPanels = (context: MmoommWidgetModelContext): PlayCanvasWidgetViewModel['panels'] => {
  const panels: NonNullable<PlayCanvasWidgetViewModel['panels']>[number][] = []
  const scene = context.visualLabScene
  if (scene) {
    const variants =
      scene.variants ??
      Array.from(
        new Map(
          scene.objects.map((object, index) => [
            object.variant,
            { slug: object.variant, title: object.name, family: object.family, index: index + 1 }
          ])
        ).values()
      )
    if (variants.length > 0) {
      const selected = variants.find((variant) => variant.slug === context.selectedVariant)
      panels.push({
        id: 'visual-variants',
        label: localized('playcanvasCanvas.visualLab.variants', 'Visual variants'),
        ...(selected
          ? {
              selectedSummary: localized('playcanvasCanvas.visualLab.selectedVariant', 'Selected: {{index}}. {{title}} · {{family}}', {
                index: selected.index,
                title: selected.title,
                family: localized('playcanvasCanvas.visualLab.families.' + selected.family, selected.family)
              })
            }
          : {}),
        choices: variants.map((variant) => ({
          value: variant.slug,
          label: localized('playcanvasCanvas.visualLab.variants.' + variant.slug, variant.title),
          detail: localized('playcanvasCanvas.visualLab.families.' + variant.family, variant.family),
          pressed: variant.slug === context.selectedVariant
        }))
      })
    }
  }
  if (context.canOpenGateTravel && context.gateTravelPanel) panels.push(context.gateTravelPanel)
  if (context.runtimeAccessMode === 'member' && !context.isVisualShowcase) panels.push(...context.productionPanels)
  return panels
}

const buildAlerts = (context: MmoommWidgetModelContext): PlayCanvasWidgetViewModel['alerts'] => {
  const alerts: PlayCanvasWidgetViewModel['alerts'][number][] = []
  const realtimeAlerts: Partial<
    Record<PlayCanvasWidgetRealtimeStatus, { tone: 'error' | 'info' | 'success' | 'warning'; message: PlayCanvasWidgetText }>
  > = {
    unauthorized: {
      tone: 'error',
      message: localized('playcanvasCanvas.realtime.unauthorizedDescription', 'Realtime control is not available for your account.')
    },
    room_full: {
      tone: 'warning',
      message: localized('playcanvasCanvas.realtime.roomFullDescription', 'Realtime room is full. Try again later.')
    },
    version_mismatch: {
      tone: 'warning',
      message: localized('playcanvasCanvas.realtime.versionMismatchDescription', 'Realtime version mismatch. Reload the application.')
    },
    unavailable: {
      tone: 'warning',
      message: localized('playcanvasCanvas.realtime.unavailableDescription', 'Realtime control is unavailable for this application.')
    },
    reconnecting: {
      tone: 'info',
      message: localized('playcanvasCanvas.realtime.reconnectingDescription', 'Realtime control is reconnecting.')
    },
    restored: {
      tone: 'success',
      message: localized('playcanvasCanvas.realtime.restoredDescription', 'Realtime control was restored.')
    },
    failed_reconnect: {
      tone: 'warning',
      message: localized('playcanvasCanvas.realtime.failedReconnectDescription', 'Realtime control could not reconnect.')
    },
    disconnected: {
      tone: 'warning',
      message: localized('playcanvasCanvas.realtime.disconnectedDescription', 'Realtime control is not connected.')
    }
  }
  const realtimeAlert = context.isVisualShowcase ? null : realtimeAlerts[context.realtimeStatus] ?? null
  if (realtimeAlert) alerts.push({ id: 'realtime-status', ...realtimeAlert, dismissible: false })
  if (context.miningAlert) {
    const message = context.miningAlert.code
      ? localized('runtime.economyErrors.' + context.miningAlert.code, context.miningAlert.fallback)
      : localized('runtime.economyErrors.generic', 'The request could not be completed.')
    alerts.push({
      id: 'mining-error',
      tone: 'error',
      message,
      dismissible: true,
      ...(context.miningAlert.code === 'ECONOMY_CAPACITY_EXCEEDED'
        ? { action: { id: 'open-economy', label: localized('playcanvasCanvas.mining.sellOre', 'Sell ore') } }
        : {})
    })
  }
  return alerts
}

export const buildMmoommWidgetViewModel = (context: MmoommWidgetModelContext): PlayCanvasWidgetViewModel => ({
  status: context.isVisualShowcase
    ? {
        id: 'static',
        message: localized('playcanvasCanvas.visualLab.staticMode', 'Static visual lab'),
        tone: 'default',
        testId: 'playcanvas-runtime-mode-status'
      }
    : {
        id: context.realtimeStatus,
        message: STATUS_TEXT[context.realtimeStatus],
        tone:
          context.realtimeStatus === 'unauthorized' ||
          context.realtimeStatus === 'disconnected' ||
          context.realtimeStatus === 'failed_reconnect'
            ? 'error'
            : context.realtimeStatus === 'restored'
            ? 'success'
            : context.realtimeStatus === 'connecting' || context.realtimeStatus === 'reconnecting'
            ? 'info'
            : context.realtimeStatus === 'unavailable' ||
              context.realtimeStatus === 'room_full' ||
              context.realtimeStatus === 'version_mismatch'
            ? 'warning'
            : 'default',
        testId: 'playcanvas-realtime-status'
      },
  participants: context.participantSummary,
  ...(!context.isVisualShowcase ? { participantLabel: localized('playcanvasCanvas.participantsLabel', 'Ships') } : {}),
  showViewOnly:
    !context.isVisualShowcase &&
    (context.realtimeStatus === 'connected' || context.realtimeStatus === 'restored') &&
    (!context.canControlScene || !context.localShipAssigned),
  actions: buildActions(context),
  hud: {
    visible: context.runtimeAccessMode === 'member' && !context.isVisualShowcase,
    items: buildHudItems(context)
  },
  panels: buildPanels(context),
  dialogs: buildMmoommWidgetDialogs(context),
  alerts: buildAlerts(context)
})
