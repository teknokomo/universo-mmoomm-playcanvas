import type { PlayCanvasWidgetHudItem, PlayCanvasWidgetText } from '@teknokomo/platformo-react-contracts/playcanvas/host'
import { localized } from './widgetControllerText.js'

export interface MmoommWidgetHudPresentationInput {
  capacityKg: number | null
  cargoUsedKg: number | null
  controlLease: Readonly<{ message: PlayCanvasWidgetText; hasError: boolean }> | null
  targetName: string | null
  targetState: Readonly<{ distanceMeters: number | null; inRange: boolean }> | null
}

/** Build HUD view models from an explicit snapshot without reading runtime state. */
export const buildMmoommWidgetHudPresentation = (input: MmoommWidgetHudPresentationInput): readonly PlayCanvasWidgetHudItem[] => {
  const items: PlayCanvasWidgetHudItem[] = []
  const { capacityKg, cargoUsedKg, controlLease, targetState } = input
  const targetName = input.targetName

  items.push(
    cargoUsedKg !== null && capacityKg !== null
      ? {
          id: 'cargo',
          message: localized('playcanvasCanvas.mining.cargo', 'Cargo: {{used}} / {{max}} kg', {
            used: cargoUsedKg.toFixed(1),
            max: capacityKg.toFixed(1)
          })
        }
      : { id: 'cargo', message: localized('playcanvasCanvas.mining.cargoPending', 'Cargo: …') }
  )
  items.push({
    id: 'gameplay-hint',
    message: localized(
      'playcanvasCanvas.gameplayHint',
      'Your ship is blue; the amber ring is a station. Select a rock, then fire the mining laser. Fly to the station to trade.'
    )
  })
  if (controlLease) {
    items.push({
      id: 'control-lease',
      message: controlLease.message,
      ...(controlLease.hasError ? { tone: 'warning' as const } : {})
    })
  }
  if (capacityKg !== null && capacityKg > 0 && cargoUsedKg !== null && cargoUsedKg / capacityKg >= 0.9) {
    items.push({
      id: 'cargo-warning',
      tone: 'warning',
      message: localized('playcanvasCanvas.mining.cargoNearFull', 'Cargo almost full — sell ore at the station')
    })
  }
  if (targetName !== null) {
    if (targetState) {
      items.push({
        id: 'target',
        message: localized('playcanvasCanvas.mining.targetInfo', '{{name}} — {{distance}} m ({{range}})', {
          name: targetName,
          distance: targetState.distanceMeters ?? '—',
          range: localized(
            targetState.inRange ? 'playcanvasCanvas.mining.inRange' : 'playcanvasCanvas.mining.outOfRange',
            targetState.inRange ? 'in range' : 'out of range'
          )
        })
      })
    } else {
      items.push({ id: 'target', message: { key: '', defaultValue: targetName } })
    }
  }
  return items
}
