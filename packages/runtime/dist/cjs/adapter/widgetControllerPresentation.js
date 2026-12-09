"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.buildMmoommWidgetHudPresentation = void 0;
const widgetControllerText_js_1 = require("./widgetControllerText.js");
/** Build HUD view models from an explicit snapshot without reading runtime state. */
const buildMmoommWidgetHudPresentation = (input) => {
    const items = [];
    const { capacityKg, cargoUsedKg, controlLease, targetState } = input;
    const targetName = input.targetName;
    items.push(cargoUsedKg !== null && capacityKg !== null
        ? {
            id: 'cargo',
            message: (0, widgetControllerText_js_1.localized)('playcanvasCanvas.mining.cargo', 'Cargo: {{used}} / {{max}} kg', {
                used: cargoUsedKg.toFixed(1),
                max: capacityKg.toFixed(1)
            })
        }
        : { id: 'cargo', message: (0, widgetControllerText_js_1.localized)('playcanvasCanvas.mining.cargoPending', 'Cargo: …') });
    items.push({
        id: 'gameplay-hint',
        message: (0, widgetControllerText_js_1.localized)('playcanvasCanvas.gameplayHint', 'Your ship is blue; the amber ring is a station. Select a rock, then fire the mining laser. Fly to the station to trade.')
    });
    if (controlLease) {
        items.push({
            id: 'control-lease',
            message: controlLease.message,
            ...(controlLease.hasError ? { tone: 'warning' } : {})
        });
    }
    if (capacityKg !== null && capacityKg > 0 && cargoUsedKg !== null && cargoUsedKg / capacityKg >= 0.9) {
        items.push({
            id: 'cargo-warning',
            tone: 'warning',
            message: (0, widgetControllerText_js_1.localized)('playcanvasCanvas.mining.cargoNearFull', 'Cargo almost full — sell ore at the station')
        });
    }
    if (targetName !== null) {
        if (targetState) {
            items.push({
                id: 'target',
                message: (0, widgetControllerText_js_1.localized)('playcanvasCanvas.mining.targetInfo', '{{name}} — {{distance}} m ({{range}})', {
                    name: targetName,
                    distance: targetState.distanceMeters ?? '—',
                    range: (0, widgetControllerText_js_1.localized)(targetState.inRange ? 'playcanvasCanvas.mining.inRange' : 'playcanvasCanvas.mining.outOfRange', targetState.inRange ? 'in range' : 'out of range')
                })
            });
        }
        else {
            items.push({ id: 'target', message: { key: '', defaultValue: targetName } });
        }
    }
    return items;
};
exports.buildMmoommWidgetHudPresentation = buildMmoommWidgetHudPresentation;
//# sourceMappingURL=widgetControllerPresentation.js.map