"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.buildMmoommWidgetViewModel = void 0;
const widgetControllerDialogs_js_1 = require("./widgetControllerDialogs.js");
const widgetControllerPresentation_js_1 = require("./widgetControllerPresentation.js");
const widgetControllerText_js_1 = require("./widgetControllerText.js");
const buildActions = (context) => {
    if (context.isVisualShowcase)
        return widgetControllerText_js_1.CAMERA_ACTIONS;
    const actions = [];
    if (context.runtimeAccessMode === 'member') {
        actions.push({
            id: 'open-economy',
            label: (0, widgetControllerText_js_1.localized)('playcanvasCanvas.openEconomy', 'Economy'),
            icon: 'dialog',
            disabled: false,
            dialogId: 'economy'
        });
        if (context.canOpenGateTravel) {
            actions.push({
                id: 'open-gate-travel',
                label: (0, widgetControllerText_js_1.localized)('playcanvasCanvas.gateTravel.open', 'Gate travel'),
                icon: 'dialog',
                disabled: false,
                dialogId: 'gate-travel'
            });
        }
        if (context.canControlScene && context.controlActions) {
            actions.push({
                id: 'acquire-control',
                label: context.controlActions.acquireLabel,
                icon: 'action',
                disabled: !context.controlActions.canAcquire
            });
            if (context.controlActions.release) {
                actions.push({
                    id: 'release-control',
                    label: context.controlActions.release.label,
                    icon: 'action',
                    disabled: context.controlActions.release.disabled
                });
            }
        }
        actions.push({
            id: 'fire-mining',
            label: context.miningAction?.label ?? (0, widgetControllerText_js_1.localized)('playcanvasCanvas.mining.fire', 'Fire mining laser'),
            icon: 'action',
            disabled: context.miningAction?.disabled ?? true,
            shortcut: 'f'
        });
    }
    actions.push({
        id: 'move-to-target',
        label: (0, widgetControllerText_js_1.localized)('playcanvasCanvas.moveToTarget', 'Move to target'),
        icon: 'navigate',
        disabled: !context.movementEnabled,
        shortcut: 'Enter'
    }, {
        id: 'stop',
        label: (0, widgetControllerText_js_1.localized)('playcanvasCanvas.stop', 'Stop'),
        icon: 'stop',
        disabled: !context.movementEnabled,
        shortcut: 'Escape'
    }, ...widgetControllerText_js_1.CAMERA_ACTIONS);
    return actions;
};
const buildHudItems = (context) => {
    if (context.runtimeAccessMode !== 'member' || context.isVisualShowcase || !context.hud)
        return [];
    return (0, widgetControllerPresentation_js_1.buildMmoommWidgetHudPresentation)(context.hud);
};
const buildPanels = (context) => {
    const panels = [];
    const scene = context.visualLabScene;
    if (scene) {
        const variants = scene.variants ??
            Array.from(new Map(scene.objects.map((object, index) => [
                object.variant,
                { slug: object.variant, title: object.name, family: object.family, index: index + 1 }
            ])).values());
        if (variants.length > 0) {
            const selected = variants.find((variant) => variant.slug === context.selectedVariant);
            panels.push({
                id: 'visual-variants',
                label: (0, widgetControllerText_js_1.localized)('playcanvasCanvas.visualLab.variants', 'Visual variants'),
                ...(selected
                    ? {
                        selectedSummary: (0, widgetControllerText_js_1.localized)('playcanvasCanvas.visualLab.selectedVariant', 'Selected: {{index}}. {{title}} · {{family}}', {
                            index: selected.index,
                            title: selected.title,
                            family: (0, widgetControllerText_js_1.localized)('playcanvasCanvas.visualLab.families.' + selected.family, selected.family)
                        })
                    }
                    : {}),
                choices: variants.map((variant) => ({
                    value: variant.slug,
                    label: (0, widgetControllerText_js_1.localized)('playcanvasCanvas.visualLab.variants.' + variant.slug, variant.title),
                    detail: (0, widgetControllerText_js_1.localized)('playcanvasCanvas.visualLab.families.' + variant.family, variant.family),
                    pressed: variant.slug === context.selectedVariant
                }))
            });
        }
    }
    if (context.canOpenGateTravel && context.gateTravelPanel)
        panels.push(context.gateTravelPanel);
    if (context.runtimeAccessMode === 'member' && !context.isVisualShowcase)
        panels.push(...context.productionPanels);
    return panels;
};
const buildAlerts = (context) => {
    const alerts = [];
    const realtimeAlerts = {
        unauthorized: {
            tone: 'error',
            message: (0, widgetControllerText_js_1.localized)('playcanvasCanvas.realtime.unauthorizedDescription', 'Realtime control is not available for your account.')
        },
        room_full: {
            tone: 'warning',
            message: (0, widgetControllerText_js_1.localized)('playcanvasCanvas.realtime.roomFullDescription', 'Realtime room is full. Try again later.')
        },
        version_mismatch: {
            tone: 'warning',
            message: (0, widgetControllerText_js_1.localized)('playcanvasCanvas.realtime.versionMismatchDescription', 'Realtime version mismatch. Reload the application.')
        },
        unavailable: {
            tone: 'warning',
            message: (0, widgetControllerText_js_1.localized)('playcanvasCanvas.realtime.unavailableDescription', 'Realtime control is unavailable for this application.')
        },
        reconnecting: {
            tone: 'info',
            message: (0, widgetControllerText_js_1.localized)('playcanvasCanvas.realtime.reconnectingDescription', 'Realtime control is reconnecting.')
        },
        restored: {
            tone: 'success',
            message: (0, widgetControllerText_js_1.localized)('playcanvasCanvas.realtime.restoredDescription', 'Realtime control was restored.')
        },
        failed_reconnect: {
            tone: 'warning',
            message: (0, widgetControllerText_js_1.localized)('playcanvasCanvas.realtime.failedReconnectDescription', 'Realtime control could not reconnect.')
        },
        disconnected: {
            tone: 'warning',
            message: (0, widgetControllerText_js_1.localized)('playcanvasCanvas.realtime.disconnectedDescription', 'Realtime control is not connected.')
        }
    };
    const realtimeAlert = context.isVisualShowcase ? null : realtimeAlerts[context.realtimeStatus] ?? null;
    if (realtimeAlert)
        alerts.push({ id: 'realtime-status', ...realtimeAlert, dismissible: false });
    if (context.miningAlert) {
        const message = context.miningAlert.code
            ? (0, widgetControllerText_js_1.localized)('runtime.economyErrors.' + context.miningAlert.code, context.miningAlert.fallback)
            : (0, widgetControllerText_js_1.localized)('runtime.economyErrors.generic', 'The request could not be completed.');
        alerts.push({
            id: 'mining-error',
            tone: 'error',
            message,
            dismissible: true,
            ...(context.miningAlert.code === 'ECONOMY_CAPACITY_EXCEEDED'
                ? { action: { id: 'open-economy', label: (0, widgetControllerText_js_1.localized)('playcanvasCanvas.mining.sellOre', 'Sell ore') } }
                : {})
        });
    }
    return alerts;
};
const buildMmoommWidgetViewModel = (context) => ({
    status: context.isVisualShowcase
        ? {
            id: 'static',
            message: (0, widgetControllerText_js_1.localized)('playcanvasCanvas.visualLab.staticMode', 'Static visual lab'),
            tone: 'default',
            testId: 'playcanvas-runtime-mode-status'
        }
        : {
            id: context.realtimeStatus,
            message: widgetControllerText_js_1.STATUS_TEXT[context.realtimeStatus],
            tone: context.realtimeStatus === 'unauthorized' ||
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
    ...(!context.isVisualShowcase ? { participantLabel: (0, widgetControllerText_js_1.localized)('playcanvasCanvas.participantsLabel', 'Ships') } : {}),
    showViewOnly: !context.isVisualShowcase &&
        (context.realtimeStatus === 'connected' || context.realtimeStatus === 'restored') &&
        (!context.canControlScene || !context.localShipAssigned),
    actions: buildActions(context),
    hud: {
        visible: context.runtimeAccessMode === 'member' && !context.isVisualShowcase,
        items: buildHudItems(context)
    },
    panels: buildPanels(context),
    dialogs: (0, widgetControllerDialogs_js_1.buildMmoommWidgetDialogs)(context),
    alerts: buildAlerts(context)
});
exports.buildMmoommWidgetViewModel = buildMmoommWidgetViewModel;
//# sourceMappingURL=widgetControllerModel.js.map