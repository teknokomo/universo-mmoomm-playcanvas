"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.createMmoommVisualLabAdapter = exports.createMmoommPlayCanvasAdapter = void 0;
const pc = __importStar(require("playcanvas"));
const host_1 = require("@teknokomo/platformo-react-contracts/playcanvas/host");
const colyseus_1 = require("@teknokomo/mmoomm-contracts/colyseus");
const movement_js_1 = require("./movement.js");
const scripts_js_1 = require("./scripts.js");
const scenePicker_js_1 = require("./scenePicker.js");
const connect_js_1 = require("../realtime/connect.js");
const layer_js_1 = require("../mining/layer.js");
const visualLinkupLab_js_1 = require("./visualLinkupLab.js");
const engine_js_1 = require("../playcanvas/engine.js");
const contract_js_1 = require("../realtime/contract.js");
const widgetController_js_1 = require("./widgetController.js");
const widgetControlLease_js_1 = require("./widgetControlLease.js");
const sceneEntities_js_1 = require("./sceneEntities.js");
const MAX_RUNTIME_STRUCTURE_ENTITIES = 500;
const createMmoommPlayCanvasAdapter = (options) => ({
    contractVersion: host_1.PLAYCANVAS_HOST_CONTRACT_VERSION,
    mount(context) {
        const app = context.app;
        const { canvas } = context;
        let disposed = false;
        const entities = new Map();
        const structureEntities = new Map();
        const localShipIdRef = { current: null };
        const intentSeqRef = { current: 0 };
        const predictionQueueRef = { current: [] };
        const authoritativeUpdateCountRef = { current: 0 };
        const { sceneObjects, controlledObjectId, targetObjectId, canControlScene, sceneConfig } = options;
        const controlledSceneObject = sceneObjects.find((object) => object.id === controlledObjectId && object.role !== 'camera');
        if (!controlledSceneObject) {
            throw new Error('Controlled scene object is missing');
        }
        const controlledHalfExtents = controlledSceneObject
            ? {
                x: Math.abs(controlledSceneObject.scale.x) / 2,
                y: Math.abs(controlledSceneObject.scale.y) / 2,
                z: Math.abs(controlledSceneObject.scale.z) / 2
            }
            : { x: 0, y: 0, z: 0 };
        app.scene.ambientLight = new pc.Color(0.25, 0.25, 0.25);
        const light = new pc.Entity('main-light');
        light.addComponent('light', { type: 'directional', intensity: 1.5 });
        light.setEulerAngles(45, 45, 0);
        app.root.addChild(light);
        const cameraObject = sceneObjects.find((object) => object.role === 'camera');
        const camera = new pc.Entity(cameraObject?.id ?? 'follow-camera');
        camera.addComponent('camera', { clearColor: new pc.Color(0.02, 0.025, 0.035) });
        if (cameraObject) {
            camera.setPosition(cameraObject.position.x, cameraObject.position.y, cameraObject.position.z);
            entities.set(cameraObject.id, camera);
        }
        app.root.addChild(camera);
        const materials = {
            ship: (0, engine_js_1.createMmoommStandardMaterial)(new pc.Color(0.16, 0.72, 1)),
            shipAccent: (0, engine_js_1.createMmoommStandardMaterial)(new pc.Color(0.96, 0.76, 0.34)),
            station: (0, engine_js_1.createMmoommStandardMaterial)(new pc.Color(1, 0.43, 0.13)),
            neutral: (0, engine_js_1.createMmoommStandardMaterial)(new pc.Color(0.58, 0.63, 0.72))
        };
        for (const object of sceneObjects) {
            if (object.role === 'camera')
                continue;
            const kind = object.id === controlledObjectId ? 'ship' : object.id === targetObjectId ? 'station' : 'generic';
            const entity = (0, sceneEntities_js_1.createMmoommSceneObjectEntity)(object, kind, materials);
            entities.set(object.id, entity);
            app.root.addChild(entity);
        }
        const controlled = entities.get(controlledObjectId);
        if (!controlled) {
            throw new Error('Controlled scene object is missing');
        }
        const resolveFlightControl = () => (0, scripts_js_1.getMmoommEntityScriptInstance)(controlled, scripts_js_1.FLIGHT_CONTROL_SCRIPT_NAME);
        const resolveFollowCameraApi = () => (0, scripts_js_1.getMmoommEntityScriptInstance)(camera, scripts_js_1.FOLLOW_CAMERA_SCRIPT_NAME);
        const resolveRemoteShips = () => (0, scripts_js_1.getMmoommEntityScriptInstance)(controlled, scripts_js_1.REMOTE_SHIPS_SCRIPT_NAME);
        const resolveCanvasRay = (clientX, clientY) => {
            const cameraComponent = camera.camera;
            if (!cameraComponent) {
                return null;
            }
            const rect = canvas.getBoundingClientRect();
            if (rect.width <= 0 || rect.height <= 0) {
                return null;
            }
            const screenX = ((clientX - rect.left) / rect.width) * canvas.width;
            const screenY = ((clientY - rect.top) / rect.height) * canvas.height;
            const near = cameraComponent.screenToWorld(screenX, screenY, cameraComponent.nearClip);
            const far = cameraComponent.screenToWorld(screenX, screenY, cameraComponent.farClip);
            const direction = far.clone().sub(near).normalize();
            return { origin: near, direction };
        };
        const scenePicker = (0, scenePicker_js_1.createMmoommScenePicker)({
            canvas,
            sceneObjects,
            controlledObjectId,
            ...(sceneConfig?.intentDistance !== undefined ? { intentDistance: sceneConfig.intentDistance } : {}),
            resolveCameraRay: resolveCanvasRay,
            resolveControlledPosition: () => {
                const position = entities.get(controlledObjectId)?.getPosition();
                return position ? { x: position.x, y: position.y, z: position.z } : null;
            },
            resolveFlightForward: () => resolveFlightControl()?.getForward() ?? { x: 1, y: 0, z: 0 }
        });
        const pickAt = scenePicker.pickAt;
        const mining = (0, layer_js_1.createMmoommMiningLayer)({
            app,
            canvas,
            camera,
            controlledObjectId,
            entities,
            resolveFlightControl,
            resolveCanvasRay
        });
        const controlCanvas = canvas;
        const previousPickAt = controlCanvas.__playcanvasPickAt;
        const previousPickAsteroid = controlCanvas.__playcanvasPickAsteroid;
        const pickAtHook = (clientX, clientY, includePlane) => pickAt(clientX, clientY, includePlane);
        const pickAsteroidHook = (clientX, clientY) => mining.pickAsteroidAt(clientX, clientY);
        controlCanvas.__playcanvasPickAt = pickAtHook;
        controlCanvas.__playcanvasPickAsteroid = pickAsteroidHook;
        let getControlCredential = () => null;
        // PlayCanvas invokes update/postUpdate on manifest-attached scripts;
        // the widget only projects room/camera state into HUD markers and
        // animates the mining effects here.
        const handleUpdate = (updateDt) => {
            const controlledEntity = entities.get(controlledObjectId);
            if (!controlledEntity)
                return;
            const nextPosition = controlledEntity.getPosition();
            const nextPositionValue = { x: nextPosition.x, y: nextPosition.y, z: nextPosition.z };
            canvas.dataset.authoritativeUpdates = String(authoritativeUpdateCountRef.current);
            const flightControl = resolveFlightControl();
            const shipForward = flightControl?.getForward() ?? { x: 1, y: 0, z: 0 };
            if (!flightControl) {
                canvas.dataset.shipX = nextPosition.x.toFixed(2);
                canvas.dataset.shipY = nextPosition.y.toFixed(2);
                canvas.dataset.shipZ = nextPosition.z.toFixed(2);
                canvas.dataset.shipForwardX = shipForward.x.toFixed(4);
                canvas.dataset.shipForwardY = shipForward.y.toFixed(4);
                canvas.dataset.shipForwardZ = shipForward.z.toFixed(4);
            }
            const cameraComponent = camera.camera;
            const stationEntity = targetObjectId ? entities.get(targetObjectId) : null;
            if (cameraComponent && stationEntity) {
                const shipScreen = cameraComponent.worldToScreen(new pc.Vec3(nextPosition.x, nextPosition.y, nextPosition.z));
                const nosePosition = {
                    x: nextPositionValue.x + shipForward.x * controlledHalfExtents.x,
                    y: nextPositionValue.y + shipForward.y * controlledHalfExtents.x,
                    z: nextPositionValue.z + shipForward.z * controlledHalfExtents.x
                };
                const noseScreen = cameraComponent.worldToScreen(new pc.Vec3(nosePosition.x, nosePosition.y, nosePosition.z));
                const stationScreen = cameraComponent.worldToScreen(stationEntity.getPosition());
                canvas.dataset.shipScreenX = shipScreen.x.toFixed(1);
                canvas.dataset.shipScreenY = shipScreen.y.toFixed(1);
                canvas.dataset.shipNoseScreenX = noseScreen.x.toFixed(1);
                canvas.dataset.shipNoseScreenY = noseScreen.y.toFixed(1);
                canvas.dataset.stationScreenX = stationScreen.x.toFixed(1);
                canvas.dataset.stationScreenY = stationScreen.y.toFixed(1);
            }
            mining.update(updateDt);
        };
        const dispatchHostIntent = (intent) => {
            const room = realtime.getRoom();
            const currentRealtimeStatus = canvas.dataset.realtimeStatus ?? 'connecting';
            if (!room || !localShipIdRef.current || !(0, contract_js_1.isMmoommRealtimeMovementEnabled)(currentRealtimeStatus, canControlScene)) {
                return null;
            }
            const controlCredential = getControlCredential();
            if (!controlCredential)
                return null;
            const sequence = intentSeqRef.current + 1;
            if (!Number.isInteger(sequence) || sequence <= 0 || sequence > 2147483647) {
                return null;
            }
            const controlledEntity = entities.get(controlledObjectId);
            const currentPosition = controlledEntity?.getPosition();
            const currentPositionValue = currentPosition ? { x: currentPosition.x, y: currentPosition.y, z: currentPosition.z } : null;
            let predictionTarget = null;
            let sentIntent;
            if (intent.type === 'stop') {
                sentIntent = (0, movement_js_1.createMmoommStopIntent)(sequence, controlCredential);
            }
            else if (intent.type === 'move_to_object') {
                const objectId = intent.objectId.trim();
                if (!objectId || objectId.length > 128) {
                    return null;
                }
                sentIntent = (0, movement_js_1.createMmoommMoveToObjectIntent)(objectId, sequence, controlCredential);
                const object = sceneObjects.find((item) => item.id === objectId);
                predictionTarget = object?.position ?? null;
            }
            else {
                if (!(0, contract_js_1.isFiniteMmoommVector3)(intent.target)) {
                    return null;
                }
                const target = { x: intent.target.x, y: intent.target.y, z: intent.target.z };
                sentIntent = (0, movement_js_1.createMmoommMoveToPointIntent)(target, sequence, controlCredential);
                predictionTarget = target;
            }
            try {
                room.send('intent', sentIntent);
            }
            catch {
                return null;
            }
            intentSeqRef.current = sequence;
            if (intent.type === 'stop') {
                predictionQueueRef.current = [{ seq: sequence, target: null }];
                resolveFlightControl()?.setPredictionTarget(null);
                canvas.dataset.lastIntentKind = 'stop';
                canvas.dataset.predictionActive = 'false';
                delete canvas.dataset.lastIntentObjectId;
                delete canvas.dataset.lastIntentTargetX;
                delete canvas.dataset.lastIntentTargetY;
                delete canvas.dataset.lastIntentTargetZ;
            }
            else {
                const remoteShipCount = Number(canvas.dataset.remoteShipCount);
                const shouldPredictMovement = !Number.isFinite(remoteShipCount) || remoteShipCount <= 0;
                const flightControl = resolveFlightControl();
                const safeTarget = currentPositionValue && predictionTarget ? flightControl?.resolveTarget?.(predictionTarget) ?? predictionTarget : predictionTarget;
                const canPredictMovement = Boolean(flightControl);
                const predictedTarget = canPredictMovement && shouldPredictMovement ? safeTarget : null;
                predictionQueueRef.current.push({ seq: sequence, target: predictedTarget });
                flightControl?.setPredictionTarget(predictedTarget);
                if (currentPositionValue && predictedTarget) {
                    flightControl?.updateDesiredOrientation(currentPositionValue, predictedTarget);
                }
                canvas.dataset.lastIntentKind = intent.type;
                canvas.dataset.predictionActive = predictedTarget ? 'true' : 'false';
                if (intent.type === 'move_to_object') {
                    canvas.dataset.lastIntentObjectId = intent.objectId.trim();
                }
                else {
                    delete canvas.dataset.lastIntentObjectId;
                }
                if (safeTarget) {
                    canvas.dataset.lastIntentTargetX = safeTarget.x.toFixed(2);
                    canvas.dataset.lastIntentTargetY = safeTarget.y.toFixed(2);
                    canvas.dataset.lastIntentTargetZ = safeTarget.z.toFixed(2);
                }
                else {
                    delete canvas.dataset.lastIntentTargetX;
                    delete canvas.dataset.lastIntentTargetY;
                    delete canvas.dataset.lastIntentTargetZ;
                }
            }
            resolveFlightControl()?.setPendingPredictionCount(predictionQueueRef.current.length);
            return sequence;
        };
        const getParticipants = () => {
            const total = Number(canvas.dataset.shipCount);
            const remote = Number(canvas.dataset.remoteShipCount);
            return {
                total: Number.isInteger(total) && total >= 0 ? total : 0,
                remote: Number.isInteger(remote) && remote >= 0 ? remote : 0
            };
        };
        const sendMessage = (messageType, payload) => {
            if (messageType !== 'intent')
                return false;
            const parsed = colyseus_1.mmoommMovementCommandSchema.safeParse(payload);
            return parsed.success && dispatchHostIntent(parsed.data) !== null;
        };
        const handleCameraControl = (detail) => {
            const cameraApi = resolveFollowCameraApi();
            if (!cameraApi)
                return;
            if (detail === 'zoomIn')
                cameraApi.zoomBy(-12);
            else if (detail === 'zoomOut')
                cameraApi.zoomBy(12);
            else if (detail === 'rotateLeft')
                cameraApi.rotateBy(-0.25);
            else if (detail === 'rotateRight')
                cameraApi.rotateBy(0.25);
            else if (detail === 'reset')
                cameraApi.resetView();
        };
        const handleCameraDrag = (deltaX, deltaY) => {
            resolveFollowCameraApi()?.setDragDelta(deltaX, deltaY);
        };
        const widgetController = (0, widgetController_js_1.createMmoommWidgetController)({
            runtimeAccessMode: options.runtimeAccessMode,
            ...(options.applicationId !== undefined ? { applicationId: options.applicationId } : {}),
            ...(options.widgetId !== undefined ? { widgetId: options.widgetId } : {}),
            ...(options.currentWorkspaceId !== undefined ? { currentWorkspaceId: options.currentWorkspaceId } : {}),
            canControlScene,
            sceneObjects,
            ...(targetObjectId ? { targetObjectId } : {}),
            hostCapabilities: options.widgetCapabilities,
            mining,
            moveToTarget: (target, objectId) => {
                if (!target)
                    return;
                const intent = objectId ? { type: 'move_to_object', objectId } : { type: 'move_to_point', target };
                void dispatchHostIntent(intent);
            },
            stop: () => void dispatchHostIntent({ type: 'stop' }),
            cameraControl: handleCameraControl,
            cameraDrag: handleCameraDrag,
            pickAt
        });
        getControlCredential = widgetController.getControlCredential;
        let realtimeForLeaseEvents = null;
        let controlLeaseAckRoom = null;
        let disposeControlLeaseAckListener = null;
        let structureSnapshotRevision = -1;
        const pendingStructurePlacements = new Map();
        const upsertStructurePlacement = (placement) => {
            const position = {
                x: placement.position.x / 1000,
                y: placement.position.y / 1000,
                z: placement.position.z / 1000
            };
            if (![position.x, position.y, position.z].every((coordinate) => Number.isFinite(coordinate) && Math.abs(coordinate) <= 100_000)) {
                return;
            }
            const diameter = (placement.collisionRadiusMm / 1000) * 2;
            if (!Number.isFinite(diameter) || diameter <= 0)
                return;
            let entity = structureEntities.get(placement.placementId);
            if (!entity && structureEntities.size >= MAX_RUNTIME_STRUCTURE_ENTITIES)
                return;
            const sceneObject = {
                id: `mmoomm-structure-${placement.placementId}`,
                role: 'mesh',
                position,
                scale: { x: diameter, y: diameter, z: diameter },
                selectable: false
            };
            if (!entity) {
                entity = (0, sceneEntities_js_1.createMmoommSceneObjectEntity)(sceneObject, 'generic', materials);
                app.root.addChild(entity);
                structureEntities.set(placement.placementId, entity);
            }
            else {
                entity.setLocalPosition(position.x, position.y, position.z);
                entity.setLocalScale(diameter, diameter, diameter);
            }
        };
        const applyStructureSnapshot = (snapshot) => {
            if (disposed ||
                !Number.isSafeInteger(snapshot.revision) ||
                snapshot.revision < 0 ||
                snapshot.revision < structureSnapshotRevision ||
                !Array.isArray(snapshot.placements) ||
                snapshot.placements.length > MAX_RUNTIME_STRUCTURE_ENTITIES) {
                return;
            }
            const snapshotIds = new Set();
            for (const placement of snapshot.placements) {
                const coordinates = [placement.position.x, placement.position.y, placement.position.z];
                if (typeof placement.placementId !== 'string' ||
                    placement.placementId.length !== 36 ||
                    snapshotIds.has(placement.placementId) ||
                    !coordinates.every((coordinate) => Number.isSafeInteger(coordinate) && Math.abs(coordinate) <= 1_000_000_000) ||
                    !Number.isSafeInteger(placement.collisionRadiusMm) ||
                    placement.collisionRadiusMm < 1 ||
                    placement.collisionRadiusMm > 1_000_000) {
                    return;
                }
                snapshotIds.add(placement.placementId);
            }
            for (const [placementId, entity] of structureEntities) {
                if (snapshotIds.has(placementId))
                    continue;
                entity.destroy();
                structureEntities.delete(placementId);
            }
            for (const placement of snapshot.placements)
                upsertStructurePlacement(placement);
            for (const revision of pendingStructurePlacements.keys()) {
                if (revision <= snapshot.revision)
                    pendingStructurePlacements.delete(revision);
            }
            for (const [revision, placement] of [...pendingStructurePlacements].sort(([left], [right]) => left - right)) {
                if (revision > snapshot.revision)
                    upsertStructurePlacement(placement);
            }
            structureSnapshotRevision = snapshot.revision;
        };
        const unsubscribeStructureSnapshot = widgetController.subscribeMmoommRuntimeEvent('mmoomm_structure_placements_snapshot', applyStructureSnapshot);
        const bindControlLeaseAckListener = () => {
            if (disposed)
                return;
            const room = realtimeForLeaseEvents?.getRoom();
            if (!room || controlLeaseAckRoom === room)
                return;
            disposeControlLeaseAckListener?.();
            const roomForAcknowledgements = room;
            const onMessage = room.onMessage;
            const unsubscribe = onMessage?.call(room, colyseus_1.MMOOMM_CONTROL_LEASE_APPLIED_MESSAGE_TYPE, (payload) => {
                if (disposed || realtimeForLeaseEvents?.getRoom() !== roomForAcknowledgements)
                    return;
                (0, widgetControlLease_js_1.acknowledgeMmoommControlLeaseHostEvent)(payload);
            });
            controlLeaseAckRoom = room;
            disposeControlLeaseAckListener = typeof unsubscribe === 'function' ? unsubscribe : null;
        };
        const realtime = (0, connect_js_1.connectMmoommRealtime)({
            ...(options.applicationId !== undefined ? { applicationId: options.applicationId } : {}),
            apiBaseUrl: options.apiBaseUrl,
            runtimeAccessMode: options.runtimeAccessMode,
            ...(options.widgetId !== undefined ? { widgetId: options.widgetId } : {}),
            ...(options.currentWorkspaceId !== undefined ? { currentWorkspaceId: options.currentWorkspaceId } : {}),
            ...(options.objectCollectionId !== undefined ? { objectCollectionId: options.objectCollectionId } : {}),
            moduleCodename: options.moduleCodename,
            canvas,
            canControlScene,
            controlledObjectId,
            entities,
            isDisposed: () => disposed,
            resolveFlightControl,
            resolveRemoteShips,
            localShipIdRef,
            intentSeqRef,
            predictionQueueRef,
            authoritativeUpdateCountRef,
            onRealtimeStatus: (status) => {
                widgetController.setRealtimeStatus(status);
                options.onRealtimeStatus?.(status);
            },
            onParticipantSummary: (summary) => {
                widgetController.setParticipants(summary);
                options.onParticipantSummary?.(summary);
            },
            onLocalShipAssigned: (assigned) => {
                widgetController.setLocalShipAssigned(assigned);
                if (assigned)
                    bindControlLeaseAckListener();
                options.onLocalShipAssigned?.(assigned);
            },
            onGateTransferHandoff: () => widgetController.clearControlLeaseAfterServerRevocation(),
            onStructurePlacementUpdated: (event) => {
                widgetController.publishMmoommRuntimeEvent({ type: 'mmoomm_structure_placement_updated', payload: event });
                const revision = event.revision;
                if (!Number.isSafeInteger(revision) || revision <= structureSnapshotRevision)
                    return;
                pendingStructurePlacements.set(revision, event.placement);
                upsertStructurePlacement(event.placement);
            },
            onShipIntegrityUpdated: (event) => {
                widgetController.publishMmoommRuntimeEvent({ type: 'mmoomm_ship_integrity_updated', payload: event });
            },
            onLogisticsShipmentUpdated: () => {
                widgetController.publishMmoommRuntimeEvent({ type: 'mmoomm_logistics_shipment_updated', payload: null });
            }
        });
        realtimeForLeaseEvents = realtime;
        const hostBridge = {
            sendMessage,
            pickAt,
            getParticipants
        };
        return {
            entities,
            hostBridge,
            widgetController,
            ready: realtime.ready.then(() => {
                bindControlLeaseAckListener();
                widgetController.start();
            }),
            onCameraControl: handleCameraControl,
            onCameraDrag: handleCameraDrag,
            onWheelZoom: (direction) => resolveFollowCameraApi()?.zoomBy(direction === 'in' ? -12 : 12),
            onUpdate: handleUpdate,
            dispose: () => {
                if (disposed)
                    return;
                disposed = true;
                unsubscribeStructureSnapshot();
                widgetController.dispose();
                disposeControlLeaseAckListener?.();
                disposeControlLeaseAckListener = null;
                controlLeaseAckRoom = null;
                realtime.dispose();
                mining.dispose();
                for (const entity of structureEntities.values())
                    entity.destroy();
                structureEntities.clear();
                pendingStructurePlacements.clear();
                if (controlCanvas.__playcanvasPickAt === pickAtHook) {
                    if (previousPickAt)
                        controlCanvas.__playcanvasPickAt = previousPickAt;
                    else
                        delete controlCanvas.__playcanvasPickAt;
                }
                if (controlCanvas.__playcanvasPickAsteroid === pickAsteroidHook) {
                    if (previousPickAsteroid)
                        controlCanvas.__playcanvasPickAsteroid = previousPickAsteroid;
                    else
                        delete controlCanvas.__playcanvasPickAsteroid;
                }
                materials.ship.destroy();
                materials.shipAccent.destroy();
                materials.station.destroy();
                materials.neutral.destroy();
                for (const key of [
                    'authoritativeUpdates',
                    'authoritativeShipX',
                    'authoritativeShipY',
                    'authoritativeShipZ',
                    'lastProcessedInputSeq',
                    'pendingPredictionCount',
                    'lastIntentKind',
                    'lastIntentObjectId',
                    'lastIntentTargetX',
                    'lastIntentTargetY',
                    'lastIntentTargetZ',
                    'localShipIdAssigned',
                    'observedShipAssigned',
                    'predictionActive',
                    'realtimeStatus',
                    'reconnectRestored',
                    'remoteShipCount',
                    'remoteShipX',
                    'remoteShipY',
                    'remoteShipZ',
                    'remoteShipForwardX',
                    'remoteShipForwardY',
                    'remoteShipForwardZ',
                    'shipCount',
                    'shipX',
                    'shipY',
                    'shipZ',
                    'shipForwardX',
                    'shipForwardY',
                    'shipForwardZ',
                    'shipScreenX',
                    'shipScreenY',
                    'shipNoseScreenX',
                    'shipNoseScreenY',
                    'stationScreenX',
                    'stationScreenY'
                ]) {
                    delete canvas.dataset[key];
                }
                predictionQueueRef.current = [];
            }
        };
    }
});
exports.createMmoommPlayCanvasAdapter = createMmoommPlayCanvasAdapter;
const createMmoommVisualLabAdapter = (options) => ({
    contractVersion: host_1.PLAYCANVAS_HOST_CONTRACT_VERSION,
    mount(context) {
        if (!options.visualLabScene)
            throw new Error('Visual Linkup Lab scene is missing');
        const mount = (0, visualLinkupLab_js_1.mountVisualLinkupLabRuntime)({
            app: context.app,
            canvas: context.canvas,
            visualLabScene: options.visualLabScene,
            requiresRuntimeModule: options.requiresRuntimeModule === true
        });
        const widgetController = (0, widgetController_js_1.createMmoommWidgetController)({
            runtimeAccessMode: options.runtimeAccessMode,
            canControlScene: false,
            sceneObjects: [],
            hostCapabilities: options.widgetCapabilities,
            visualLabScene: options.visualLabScene,
            moveToTarget: () => undefined,
            stop: () => undefined,
            cameraControl: (control) => mount.onCameraControl?.(control),
            cameraDrag: (deltaX, deltaY) => mount.onCameraDrag?.(deltaX, deltaY),
            pickAt: () => null,
            focusVariant: (slug) => mount.focusVariant(slug)
        });
        return {
            ...mount,
            widgetController,
            ready: Promise.resolve().then(() => widgetController.start()),
            dispose: () => {
                widgetController.dispose();
                mount.dispose?.();
            }
        };
    }
});
exports.createMmoommVisualLabAdapter = createMmoommVisualLabAdapter;
//# sourceMappingURL=runtime.js.map