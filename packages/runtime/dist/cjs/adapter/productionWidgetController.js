"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createMmoommProductionManager = void 0;
const widgetControllerText_js_1 = require("./widgetControllerText.js");
const PRODUCTION_UUID_V7 = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu;
const PRODUCTION_IDENTIFIER = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/u;
const PRODUCTION_COMMAND_ATTEMPTS = 3;
const PRODUCTION_RETRY_DELAYS_MS = [120, 320];
const PRODUCTION_MAX_STEPS = 128;
const PRODUCTION_MAX_DEPENDENCIES_PER_STEP = 128;
const PRODUCTION_MAX_BATCHES = 1_000_000;
const PRODUCTION_MAX_OPERATION_FINGERPRINT_CHARS = 65_536;
const isRecord = (value) => typeof value === 'object' && value !== null && !Array.isArray(value);
const productionText = (key, en, ru, values) => ({
    key: 'playcanvasCanvas.production.' + key,
    defaultValue: en,
    localized: { en, ru },
    ...(values ? { values } : {})
});
const productionStatusText = (status) => {
    const labels = {
        reserved: ['Reserved', 'Зарезервировано'],
        running: ['In progress', 'Выполняется'],
        recovering: ['Needs recovery', 'Требуется восстановление'],
        completed: ['Completed', 'Завершено'],
        cancelled: ['Cancelled', 'Отменено']
    };
    const [en, ru] = labels[status];
    return productionText('status.' + status, en, ru);
};
const readProductionField = (row, field) => row[field] !== undefined ? row[field] : isRecord(row.data) ? row.data[field] : undefined;
const readProductionIdentifier = (value) => {
    if (typeof value === 'string' && PRODUCTION_IDENTIFIER.test(value))
        return value;
    if (!isRecord(value))
        return null;
    for (const key of ['id', 'recordId', 'referenceId', 'value']) {
        const candidate = value[key];
        if (typeof candidate === 'string' && PRODUCTION_IDENTIFIER.test(candidate))
            return candidate;
    }
    return null;
};
const readProductionRows = (value) => isRecord(value) && Array.isArray(value.rows) ? value.rows.filter(isRecord) : null;
const readProductionNumber = (value) => {
    const number = typeof value === 'number' ? value : typeof value === 'string' && value.trim() ? Number(value) : NaN;
    return Number.isSafeInteger(number) && number >= 0 ? number : null;
};
const parseProductionBatches = (value) => {
    const batches = Number(value);
    return Number.isSafeInteger(batches) && batches >= 1 && batches <= PRODUCTION_MAX_BATCHES ? batches : null;
};
const nextUnusedProductionStepId = (steps) => {
    const used = new Set(steps.map((step) => step.stepId));
    for (let number = 1; number <= PRODUCTION_MAX_STEPS; number += 1) {
        const candidate = `step-${number}`;
        if (!used.has(candidate))
            return candidate;
    }
    return null;
};
const isProductionPlanAcyclic = (steps) => {
    const stepsById = new Map(steps.map((step) => [step.stepId, step]));
    const indegree = new Map(steps.map((step) => [step.stepId, 0]));
    const dependents = new Map();
    for (const step of steps) {
        const seen = new Set();
        for (const dependencyId of step.dependsOnStepIds) {
            if (dependencyId === step.stepId || seen.has(dependencyId) || !stepsById.has(dependencyId))
                return false;
            seen.add(dependencyId);
            indegree.set(step.stepId, (indegree.get(step.stepId) ?? 0) + 1);
            const children = dependents.get(dependencyId) ?? [];
            children.push(step.stepId);
            dependents.set(dependencyId, children);
        }
    }
    const ready = [...indegree].filter(([, degree]) => degree === 0).map(([stepId]) => stepId);
    let visited = 0;
    while (ready.length > 0) {
        const stepId = ready.pop();
        if (!stepId)
            continue;
        visited += 1;
        for (const child of dependents.get(stepId) ?? []) {
            const next = (indegree.get(child) ?? 0) - 1;
            indegree.set(child, next);
            if (next === 0)
                ready.push(child);
        }
    }
    return visited === steps.length;
};
const readStoredProductionPlan = (value) => {
    if (!isRecord(value) || !Array.isArray(value.steps) || value.steps.length === 0 || value.steps.length > PRODUCTION_MAX_STEPS)
        return null;
    const steps = [];
    const stepIds = new Set();
    for (const candidate of value.steps) {
        if (!isRecord(candidate) ||
            typeof candidate.stepId !== 'string' ||
            !PRODUCTION_IDENTIFIER.test(candidate.stepId) ||
            typeof candidate.recipeId !== 'string' ||
            !PRODUCTION_IDENTIFIER.test(candidate.recipeId) ||
            !Array.isArray(candidate.dependsOnStepIds) ||
            candidate.dependsOnStepIds.length > PRODUCTION_MAX_DEPENDENCIES_PER_STEP) {
            return null;
        }
        const batches = readProductionNumber(candidate.batches);
        if (batches === null || batches === 0 || batches > PRODUCTION_MAX_BATCHES || stepIds.has(candidate.stepId))
            return null;
        const dependencies = [];
        const seenDependencies = new Set();
        for (const dependencyId of candidate.dependsOnStepIds) {
            if (typeof dependencyId !== 'string' || !PRODUCTION_IDENTIFIER.test(dependencyId) || seenDependencies.has(dependencyId))
                return null;
            seenDependencies.add(dependencyId);
            dependencies.push(dependencyId);
        }
        stepIds.add(candidate.stepId);
        steps.push({ stepId: candidate.stepId, recipeId: candidate.recipeId, batches: String(batches), dependsOnStepIds: dependencies });
    }
    if (!isProductionPlanAcyclic(steps))
        return null;
    return steps;
};
const readProductionAssumptionsVersion = (operations, jobId) => {
    for (const operation of operations) {
        if (!isRecord(operation) || operation.jobId !== jobId || typeof operation.requestFingerprint !== 'string')
            continue;
        if (operation.requestFingerprint.length > PRODUCTION_MAX_OPERATION_FINGERPRINT_CHARS)
            continue;
        try {
            const fingerprint = JSON.parse(operation.requestFingerprint);
            if (isRecord(fingerprint) &&
                fingerprint.type === 'reserve' &&
                fingerprint.jobId === jobId &&
                Number.isSafeInteger(fingerprint.assumptionsVersion) &&
                fingerprint.assumptionsVersion > 0) {
                return fingerprint.assumptionsVersion;
            }
        }
        catch {
            continue;
        }
    }
    return undefined;
};
const readProductionState = (value) => {
    if (typeof value !== 'string')
        return null;
    let parsed;
    try {
        parsed = JSON.parse(value);
    }
    catch {
        return null;
    }
    if (!isRecord(parsed))
        return null;
    const ownerUserId = readProductionIdentifier(parsed.ownerUserId);
    const facilityId = readProductionIdentifier(parsed.facilityId);
    const worldId = readProductionIdentifier(parsed.worldId);
    const revision = readProductionNumber(parsed.revision);
    if (!ownerUserId ||
        !facilityId ||
        !worldId ||
        revision === null ||
        !Array.isArray(parsed.recipes) ||
        parsed.recipes.length > 256 ||
        !Array.isArray(parsed.inventory) ||
        parsed.inventory.length > 4096 ||
        !Array.isArray(parsed.jobs) ||
        parsed.jobs.length > 2048 ||
        !Array.isArray(parsed.operations) ||
        parsed.operations.length > 1024) {
        return null;
    }
    const recipes = [];
    for (const candidate of parsed.recipes) {
        if (!isRecord(candidate) ||
            typeof candidate.recipeId !== 'string' ||
            !PRODUCTION_IDENTIFIER.test(candidate.recipeId) ||
            candidate.ownerUserId !== ownerUserId ||
            candidate.facilityId !== facilityId ||
            candidate.worldId !== worldId ||
            !Array.isArray(candidate.outputs) ||
            candidate.outputs.length === 0 ||
            !Array.isArray(candidate.inputs)) {
            return null;
        }
        const durationMs = readProductionNumber(candidate.durationMsPerBatch);
        if (durationMs === null || durationMs === 0)
            return null;
        recipes.push({ recipeId: candidate.recipeId, outputCount: candidate.outputs.length, durationMs });
    }
    const assumptionsVersionByJobId = new Map();
    for (const operation of parsed.operations) {
        if (!isRecord(operation) || typeof operation.jobId !== 'string')
            continue;
        const assumptionsVersion = readProductionAssumptionsVersion([operation], operation.jobId);
        if (assumptionsVersion !== undefined)
            assumptionsVersionByJobId.set(operation.jobId, assumptionsVersion);
    }
    const allowedStatuses = ['reserved', 'running', 'recovering', 'completed', 'cancelled'];
    const jobs = [];
    for (const candidate of parsed.jobs) {
        if (!isRecord(candidate) ||
            typeof candidate.jobId !== 'string' ||
            !PRODUCTION_UUID_V7.test(candidate.jobId) ||
            !allowedStatuses.includes(candidate.status))
            continue;
        const reservedAtMs = readProductionNumber(candidate.reservedAtMs);
        const reservationExpiresAtMs = readProductionNumber(candidate.reservationExpiresAtMs);
        if (reservedAtMs === null || reservationExpiresAtMs === null)
            continue;
        if (candidate.ownerUserId !== ownerUserId || candidate.facilityId !== facilityId || candidate.worldId !== worldId)
            continue;
        const plan = readStoredProductionPlan(candidate.plan);
        const assumptionsVersion = Number.isSafeInteger(candidate.assumptionsVersion) && candidate.assumptionsVersion > 0
            ? candidate.assumptionsVersion
            : assumptionsVersionByJobId.get(candidate.jobId);
        jobs.push({
            jobId: candidate.jobId,
            status: candidate.status,
            reservedAtMs,
            reservationExpiresAtMs,
            ...(plan ? { plan } : {}),
            ...(assumptionsVersion !== undefined ? { assumptionsVersion } : {})
        });
    }
    return { ownerUserId, facilityId, worldId, revision, recipes, jobs };
};
const readProductionError = (error) => {
    if (!isRecord(error))
        return { code: null, status: null };
    const response = isRecord(error.response) ? error.response : isRecord(error.data) ? error.data : null;
    const code = typeof error.code === 'string' ? error.code : response && typeof response.code === 'string' ? response.code : null;
    const rawStatus = error.status ?? error.statusCode ?? response?.status;
    const status = typeof rawStatus === 'number' ? rawStatus : typeof rawStatus === 'string' ? Number(rawStatus) : NaN;
    return { code, status: Number.isInteger(status) ? status : null };
};
const waitForProductionRetry = (delayMs) => new Promise((resolve) => setTimeout(resolve, delayMs));
const canRecoverProductionJob = (job) => Boolean(job &&
    (job.status === 'running' ||
        (job.status === 'reserved' && job.reservationExpiresAtMs !== undefined && Date.now() >= job.reservationExpiresAtMs)));
const createMmoommProductionManager = (options) => {
    let disposed = false;
    let loaded = false;
    let loading = false;
    let busy = false;
    let canInitializeFactory = false;
    let loadError = options.canUseHost()
        ? null
        : productionText('hostUnavailable', 'Production needs an authenticated application session. Open this runtime from your workspace and try again.', 'Для производства нужен авторизованный сеанс приложения. Откройте runtime из рабочего пространства и повторите попытку.');
    let commandError = null;
    let records = [];
    let selectedStateId = null;
    let selectedJobId = null;
    let planSteps = [];
    let selectedPlanStepId = null;
    let planDraftDirty = false;
    let pendingCommand = null;
    let reportedJob = null;
    let initializedTarget = null;
    let requestController = null;
    let reloadAfterCurrent = false;
    let reservationRecoveryTimer = null;
    const publish = () => {
        if (!disposed)
            options.publish();
    };
    const selectedRecord = () => records.find((record) => record.productionStateId === selectedStateId) ?? null;
    const selectedPlanStep = () => planSteps.find((step) => step.stepId === selectedPlanStepId) ?? null;
    const selectedRecipe = () => selectedRecord()?.state.recipes.find((recipe) => recipe.recipeId === selectedPlanStep()?.recipeId) ?? null;
    const resetPlanSteps = (record) => {
        const firstRecipe = record?.state.recipes[0];
        if (!record || !firstRecipe) {
            planSteps = [];
            selectedPlanStepId = null;
            planDraftDirty = false;
            return;
        }
        const stepId = nextUnusedProductionStepId([]);
        if (!stepId) {
            planSteps = [];
            selectedPlanStepId = null;
            planDraftDirty = false;
            return;
        }
        const step = {
            stepId,
            recipeId: firstRecipe.recipeId,
            batches: '1',
            dependsOnStepIds: []
        };
        planSteps = [step];
        selectedPlanStepId = step.stepId;
        planDraftDirty = false;
    };
    const restorePlanFromJob = (job) => {
        if (!job?.plan?.length)
            return false;
        planSteps = job.plan.map((step) => ({ ...step, dependsOnStepIds: [...step.dependsOnStepIds] }));
        selectedPlanStepId = planSteps[0]?.stepId ?? null;
        planDraftDirty = false;
        return true;
    };
    const isPlanValid = (record) => {
        if (!record || planSteps.length === 0 || planSteps.length > PRODUCTION_MAX_STEPS)
            return false;
        return (isProductionPlanAcyclic(planSteps) &&
            planSteps.every((step) => step.dependsOnStepIds.length <= PRODUCTION_MAX_DEPENDENCIES_PER_STEP &&
                record.state.recipes.some((recipe) => recipe.recipeId === step.recipeId) &&
                parseProductionBatches(step.batches) !== null));
    };
    const jobsForSelectedRecord = () => {
        const record = selectedRecord();
        if (!record)
            return [];
        const jobs = [...record.state.jobs];
        if (reportedJob?.productionStateId === record.productionStateId && !jobs.some((job) => job.jobId === reportedJob?.jobId)) {
            jobs.push({
                jobId: reportedJob.jobId,
                status: reportedJob.status,
                ...(reportedJob.plan ? { plan: reportedJob.plan } : {}),
                ...(reportedJob.assumptionsVersion !== undefined ? { assumptionsVersion: reportedJob.assumptionsVersion } : {})
            });
        }
        else if (reportedJob?.productionStateId === record.productionStateId) {
            const index = jobs.findIndex((job) => job.jobId === reportedJob?.jobId);
            if (index >= 0) {
                jobs[index] = {
                    ...jobs[index],
                    status: reportedJob.status,
                    ...(reportedJob.plan ? { plan: reportedJob.plan } : {}),
                    ...(reportedJob.assumptionsVersion !== undefined ? { assumptionsVersion: reportedJob.assumptionsVersion } : {})
                };
            }
        }
        return jobs.sort((left, right) => (right.reservedAtMs ?? 0) - (left.reservedAtMs ?? 0)).slice(0, 20);
    };
    const selectedJob = () => jobsForSelectedRecord().find((job) => job.jobId === selectedJobId) ?? null;
    const scheduleReservationRecoveryAvailability = () => {
        if (reservationRecoveryTimer)
            clearTimeout(reservationRecoveryTimer);
        reservationRecoveryTimer = null;
        const job = selectedJob();
        if (job?.status !== 'reserved' || job.reservationExpiresAtMs === undefined)
            return;
        reservationRecoveryTimer = setTimeout(() => {
            reservationRecoveryTimer = null;
            publish();
        }, Math.max(0, job.reservationExpiresAtMs - Date.now()));
    };
    const load = async (force = false) => {
        if (disposed)
            return;
        if (loading) {
            if (force)
                reloadAfterCurrent = true;
            return;
        }
        if (loaded && !force)
            return;
        if (!options.canUseHost()) {
            loaded = true;
            loadError = productionText('hostUnavailable', 'Production needs an authenticated application session. Open this runtime from your workspace and try again.', 'Для производства нужен авторизованный сеанс приложения. Откройте runtime из рабочего пространства и повторите попытку.');
            publish();
            return;
        }
        requestController?.abort();
        const controller = new AbortController();
        requestController = controller;
        loading = true;
        loadError = null;
        publish();
        try {
            const [facilityResponse, stateResponse, worldResponse] = await Promise.all([
                options.requestCatalog('ProductionFacility', controller.signal),
                options.requestCatalog('ProductionState', controller.signal),
                options.requestCatalog('GameWorld', controller.signal)
            ]);
            if (disposed || controller.signal.aborted || requestController !== controller)
                return;
            const facilityRows = readProductionRows(facilityResponse);
            const stateRows = readProductionRows(stateResponse);
            const worldRows = readProductionRows(worldResponse);
            if (!facilityRows || !stateRows || !worldRows)
                throw new Error('PRODUCTION_READ_RESPONSE_INVALID');
            const facilities = new Map();
            for (const row of facilityRows) {
                const facilityId = readProductionIdentifier(readProductionField(row, '__runtimeSourceRowId'));
                const ownerUserId = readProductionIdentifier(readProductionField(row, 'OwnerUserId'));
                const worldId = readProductionIdentifier(readProductionField(row, 'WorldId'));
                if (facilityId && ownerUserId && worldId)
                    facilities.set(facilityId, { ownerUserId, worldId });
            }
            const worlds = new Map();
            for (const row of worldRows) {
                const worldId = readProductionIdentifier(readProductionField(row, '__runtimeSourceRowId'));
                const nameEn = readProductionField(row, 'NameEn');
                const nameRu = readProductionField(row, 'NameRu');
                if (!worldId || typeof nameEn !== 'string' || typeof nameRu !== 'string')
                    continue;
                worlds.set(worldId, productionText('worldName', nameEn, nameRu));
            }
            const nextRecords = [];
            for (const row of stateRows) {
                const productionStateId = readProductionIdentifier(readProductionField(row, '__runtimeSourceRowId'));
                const facilityId = readProductionIdentifier(readProductionField(row, 'FacilityId'));
                const worldId = readProductionIdentifier(readProductionField(row, 'WorldId'));
                const ownerUserId = readProductionIdentifier(readProductionField(row, 'OwnerUserId'));
                const revision = readProductionNumber(readProductionField(row, 'Revision'));
                const facility = facilityId ? facilities.get(facilityId) : undefined;
                const state = readProductionState(readProductionField(row, 'StateJson'));
                if (!productionStateId ||
                    !facilityId ||
                    !worldId ||
                    !ownerUserId ||
                    revision === null ||
                    !facility ||
                    facility.ownerUserId !== ownerUserId ||
                    facility.worldId !== worldId ||
                    !state ||
                    state.ownerUserId !== ownerUserId ||
                    state.facilityId !== facilityId ||
                    state.worldId !== worldId ||
                    state.revision !== revision) {
                    continue;
                }
                const worldName = worlds.get(worldId) ?? productionText('world', 'Game world', 'Игровой мир');
                nextRecords.push({
                    productionStateId,
                    facilityId,
                    worldId,
                    ownerUserId,
                    revision,
                    state,
                    label: productionText('facilityChoice', 'Production facility · {{world}}', 'Производственная площадка · {{world}}', {
                        world: worldName
                    })
                });
            }
            records = nextRecords;
            loaded = true;
            canInitializeFactory = false;
            const previousSelectedStateId = selectedStateId;
            if (!records.some((record) => record.productionStateId === selectedStateId)) {
                selectedStateId = initializedTarget?.productionStateId ?? records[0]?.productionStateId ?? null;
                selectedJobId = null;
            }
            const record = selectedRecord();
            if (record && selectedStateId !== previousSelectedStateId) {
                resetPlanSteps(record);
            }
            else if (record && planSteps.length === 0) {
                resetPlanSteps(record);
            }
            else if (record) {
                for (const step of planSteps) {
                    if (!record.state.recipes.some((recipe) => recipe.recipeId === step.recipeId)) {
                        step.recipeId = record.state.recipes[0]?.recipeId ?? null;
                    }
                }
                if (!planSteps.some((step) => step.stepId === selectedPlanStepId))
                    selectedPlanStepId = planSteps[0]?.stepId ?? null;
            }
            else if (selectedStateId !== previousSelectedStateId) {
                resetPlanSteps(null);
            }
            const initializedScopeMismatch = Boolean(record &&
                initializedTarget &&
                initializedTarget.productionStateId === record.productionStateId &&
                (initializedTarget.facilityId !== record.facilityId || initializedTarget.worldId !== record.worldId));
            if (record && initializedTarget?.productionStateId === record.productionStateId && !initializedScopeMismatch)
                initializedTarget = null;
            const jobs = jobsForSelectedRecord();
            if (!jobs.some((job) => job.jobId === selectedJobId)) {
                selectedJobId =
                    jobs.find((job) => job.status === 'reserved' || job.status === 'running' || job.status === 'recovering')?.jobId ?? null;
            }
            if (!planDraftDirty)
                restorePlanFromJob(selectedJob());
            scheduleReservationRecoveryAvailability();
            if (initializedScopeMismatch) {
                loadError = productionText('initializedScopeMismatch', 'The initialized factory does not match the authorized production record. Ask an administrator to verify its facility and world links.', 'Созданная площадка не совпадает с разрешённой записью производства. Попросите администратора проверить связи с площадкой и миром.');
            }
            else if (initializedTarget && !record) {
                loadError = productionText('initializedPending', 'The factory was initialized. Its authorized production state is not visible yet; reload shortly or ask an administrator to check access.', 'Производство инициализировано. Разрешённое состояние пока не видно; обновите данные позже или попросите администратора проверить доступ.');
            }
            else if (stateRows.length > 0 && records.length === 0) {
                loadError = productionText('stateUnsupported', 'Production data is incomplete or out of scope. Ask an administrator to link the state to its owner, facility, and world, then retry.', 'Данные производства неполны или не согласованы по области. Попросите администратора связать состояние с владельцем, площадкой и миром, затем повторите загрузку.');
            }
            else if (records.length === 0 && facilityRows.length === 0) {
                canInitializeFactory = true;
                loadError = productionText('noFacilities', 'No production factory is set up yet. Initialize a factory to create your production state.', 'Производственная площадка ещё не создана. Инициализируйте площадку, чтобы создать состояние производства.');
            }
            else if (records.length === 0) {
                canInitializeFactory = true;
                loadError = productionText('noState', 'No production state is available for this factory yet. Initialize a factory or ask an administrator to check its setup.', 'Для этой площадки пока нет состояния производства. Инициализируйте площадку или попросите администратора проверить настройку.');
            }
            else if (!record?.state.recipes.length) {
                loadError = productionText('noRecipes', 'This production state has no recipes. Ask an administrator to add a recipe snapshot, then reload.', 'В состоянии производства нет рецептов. Попросите администратора добавить снимок рецепта и обновите данные.');
            }
        }
        catch (error) {
            if (disposed || controller.signal.aborted || requestController !== controller)
                return;
            loaded = true;
            const { code, status } = readProductionError(error);
            const setupFailure = status === 400 || status === 404 || code?.includes('NOT_FOUND') || code?.includes('UNSUPPORTED');
            const accessFailure = status === 401 || status === 403;
            canInitializeFactory = false;
            loadError = accessFailure
                ? productionText('accessDenied', 'Your account cannot read production data in this workspace. Ask a workspace administrator to grant access.', 'У вашей учётной записи нет доступа к данным производства в этом пространстве. Попросите администратора выдать доступ.')
                : setupFailure
                    ? productionText('schemaMissing', 'Production setup is incomplete. Ask an administrator to provision the production catalog, a default game world, and the starter recipe catalog, then retry.', 'Настройка производства не завершена. Попросите администратора подготовить каталог производства, игровой мир по умолчанию и стартовый каталог рецептов, затем повторите попытку.')
                    : productionText('loadFailed', 'Production data could not be loaded. Check the connection and retry.', 'Не удалось загрузить данные производства. Проверьте соединение и повторите попытку.');
        }
        finally {
            if (!disposed && requestController === controller) {
                requestController = null;
                loading = false;
                const shouldReload = reloadAfterCurrent;
                reloadAfterCurrent = false;
                publish();
                if (shouldReload)
                    void load(true);
            }
        }
    };
    const currentCommandResult = (raw, command) => {
        if (!isRecord(raw) ||
            raw.contractVersion !== 1 ||
            raw.operationId !== command.operationId ||
            raw.status !== 'completed' ||
            !isRecord(raw.result)) {
            throw new Error('PRODUCTION_COMMAND_RESPONSE_INVALID');
        }
        const result = raw.result;
        if (command.commandName === 'mmoomm.production.initialize') {
            const productionStateId = readProductionIdentifier(result.productionStateId);
            const facilityId = readProductionIdentifier(result.facilityId);
            const worldId = readProductionIdentifier(result.worldId);
            if (!productionStateId || !facilityId || !worldId)
                throw new Error('PRODUCTION_INITIALIZE_RESPONSE_INVALID');
            return { initialized: { productionStateId, facilityId, worldId } };
        }
        const status = result.status;
        const revision = readProductionNumber(result.revision);
        if (result.productionStateId !== command.payload.productionStateId ||
            result.facilityId !== command.payload.facilityId ||
            result.worldId !== command.payload.worldId ||
            result.jobId !== command.payload.jobId ||
            !['reserved', 'running', 'recovering', 'completed', 'cancelled'].includes(String(status)) ||
            revision === null) {
            throw new Error('PRODUCTION_COMMAND_RESPONSE_INVALID');
        }
        return { status: status, revision };
    };
    const sendCommand = async (command) => {
        let lastError;
        for (let attempt = 0; attempt < PRODUCTION_COMMAND_ATTEMPTS; attempt += 1) {
            try {
                return currentCommandResult(await options.requestCommand(command), command);
            }
            catch (error) {
                lastError = error;
                const { status } = readProductionError(error);
                const retryable = status === null || status === 408 || status === 429 || status >= 500;
                if (!retryable || attempt === PRODUCTION_COMMAND_ATTEMPTS - 1)
                    break;
                await waitForProductionRetry(PRODUCTION_RETRY_DELAYS_MS[attempt] ?? PRODUCTION_RETRY_DELAYS_MS[1]);
            }
        }
        throw lastError;
    };
    const commandErrorText = (error) => {
        const { code, status } = readProductionError(error);
        if (status === 401 || status === 403 || code === 'RUNTIME_PRODUCTION_NOT_FOUND') {
            return productionText('commandDenied', 'The production state is unavailable to this account. Reload or ask an administrator to check access.', 'Это состояние производства недоступно вашей учётной записи. Обновите данные или попросите администратора проверить доступ.');
        }
        if (code === 'RUNTIME_PRODUCTION_STALE_REVISION' || code === 'RUNTIME_COMMAND_CONFLICT') {
            return productionText('stale', 'Production changed elsewhere. Reload the state before trying again.', 'Состояние производства изменилось. Перезагрузите данные перед повторной попыткой.');
        }
        if (code === 'RUNTIME_PRODUCTION_JOB_NOT_READY') {
            return productionText('jobNotReady', 'The host has not marked this job ready to complete yet. Reload and try again later.', 'Хост ещё не подтвердил готовность задания. Обновите данные и попробуйте позже.');
        }
        if (code === 'RUNTIME_PRODUCTION_INSUFFICIENT_INPUT') {
            return productionText('insufficientInput', 'There is not enough inventory for this plan. Choose another recipe or reduce the batch count.', 'Недостаточно ресурсов для плана. Выберите другой рецепт или уменьшите число партий.');
        }
        if (code === 'RUNTIME_PRODUCTION_RECIPE_NOT_FOUND' || code === 'RUNTIME_PRODUCTION_RECIPE_SCOPE_MISMATCH') {
            return productionText('recipeChanged', 'This recipe is no longer available. Reload production data and choose again.', 'Этот рецепт больше недоступен. Обновите данные производства и выберите рецепт снова.');
        }
        if (status !== null && status >= 400 && status < 500 && status !== 408 && status !== 429) {
            return productionText('commandRejected', 'The host rejected this production action. Reload the state and review the job status.', 'Хост отклонил действие производства. Обновите состояние и проверьте статус задания.');
        }
        return productionText('commandFailed', 'The host did not confirm this action. Retry safely or reload production status.', 'Хост не подтвердил действие. Безопасно повторите запрос или обновите статус производства.');
    };
    const issueCommand = async (action, existing) => {
        const record = selectedRecord();
        const job = selectedJob();
        if (disposed || busy || !options.canUseHost())
            return;
        if (!existing && action !== 'initialize' && !record)
            return;
        if (!existing && action !== 'initialize' && action !== 'reserve' && !job)
            return;
        if (!existing && action === 'start' && job?.status !== 'reserved' && job?.status !== 'recovering')
            return;
        if (!existing && action === 'complete' && job?.status !== 'running')
            return;
        if (!existing && action === 'recover' && !canRecoverProductionJob(job))
            return;
        if (!existing && action === 'cancel' && job?.status !== 'reserved' && job?.status !== 'recovering')
            return;
        let command = existing;
        if (!command) {
            let operationId;
            let jobId;
            try {
                operationId = options.createUuidV7();
                jobId = action === 'reserve' ? options.createUuidV7() : job?.jobId;
            }
            catch {
                commandError = productionText('uuidUnavailable', 'A secure operation identifier could not be created. Reload the application and retry.', 'Не удалось создать безопасный идентификатор операции. Перезагрузите приложение и повторите попытку.');
                publish();
                return;
            }
            if (!PRODUCTION_UUID_V7.test(operationId) || (action !== 'initialize' && (!jobId || !PRODUCTION_UUID_V7.test(jobId)))) {
                commandError = productionText('uuidUnavailable', 'A secure operation identifier could not be created. Reload the application and retry.', 'Не удалось создать безопасный идентификатор операции. Перезагрузите приложение и повторите попытку.');
                publish();
                return;
            }
            const payload = {};
            if (action !== 'initialize' && record && jobId) {
                payload.productionStateId = record.productionStateId;
                payload.facilityId = record.facilityId;
                payload.worldId = record.worldId;
                payload.expectedRevision = record.revision;
                payload.jobId = jobId;
            }
            if (action === 'reserve') {
                if (!record || !isPlanValid(record))
                    return;
                payload.plan = {
                    steps: planSteps.map((step) => ({
                        stepId: step.stepId,
                        recipeId: step.recipeId,
                        batches: parseProductionBatches(step.batches),
                        dependsOnStepIds: [...step.dependsOnStepIds].sort()
                    }))
                };
            }
            command = { contractVersion: 1, operationId, scope: 'runtime', commandName: `mmoomm.production.${action}`, payload };
        }
        if (!command)
            return;
        busy = true;
        pendingCommand = command;
        if (command.commandName === 'mmoomm.production.initialize')
            canInitializeFactory = false;
        commandError = null;
        publish();
        let refreshAfterCommand = false;
        try {
            const result = await sendCommand(command);
            if (action === 'initialize' && 'initialized' in result) {
                initializedTarget = result.initialized;
                selectedStateId = result.initialized.productionStateId;
                resetPlanSteps(null);
                selectedJobId = null;
                pendingCommand = null;
                commandError = null;
                refreshAfterCommand = true;
                return;
            }
            const targetRecord = records.find((candidate) => candidate.productionStateId === command?.payload.productionStateId);
            if (!targetRecord)
                throw new Error('PRODUCTION_STATE_DISAPPEARED');
            if (!('revision' in result) || !('status' in result))
                throw new Error('PRODUCTION_COMMAND_RESPONSE_INVALID');
            targetRecord.revision = result.revision;
            const savedPlan = action === 'reserve' ? planSteps.map((step) => ({ ...step, dependsOnStepIds: [...step.dependsOnStepIds] })) : selectedJob()?.plan;
            const savedAssumptionsVersion = action === 'reserve' ? undefined : selectedJob()?.assumptionsVersion;
            const nextReportedJob = {
                productionStateId: targetRecord.productionStateId,
                jobId: String(command.payload.jobId),
                status: result.status,
                ...(savedPlan ? { plan: savedPlan } : {}),
                ...(savedAssumptionsVersion !== undefined ? { assumptionsVersion: savedAssumptionsVersion } : {})
            };
            reportedJob = nextReportedJob;
            if (action === 'reserve')
                planDraftDirty = false;
            selectedStateId = targetRecord.productionStateId;
            selectedJobId = nextReportedJob.jobId;
            scheduleReservationRecoveryAvailability();
            pendingCommand = null;
            commandError = null;
            refreshAfterCommand = true;
        }
        catch (error) {
            const { status } = readProductionError(error);
            if (status !== null && status >= 400 && status < 500 && status !== 408 && status !== 429)
                pendingCommand = null;
            commandError = commandErrorText(error);
            refreshAfterCommand = action === 'initialize' || status === 409 || readProductionError(error).code === 'RUNTIME_COMMAND_CONFLICT';
        }
        finally {
            busy = false;
            publish();
            if (refreshAfterCommand)
                void load(true);
        }
    };
    const getPanels = () => {
        const panels = [];
        const record = selectedRecord();
        if (records.length > 0) {
            panels.push({
                id: 'production-facilities',
                label: productionText('facilityLabel', 'Production facility', 'Производственная площадка'),
                ...(record ? { selectedSummary: record.label } : {}),
                choices: records.map((candidate, index) => ({
                    value: candidate.productionStateId,
                    label: candidate.label,
                    detail: productionText('facilityNumber', 'Facility {{index}}', 'Площадка {{index}}', { index: index + 1 }),
                    pressed: candidate.productionStateId === selectedStateId
                }))
            });
        }
        if (record && planSteps.length > 0) {
            const activeStepIndex = planSteps.findIndex((step) => step.stepId === selectedPlanStepId);
            panels.push({
                id: 'production-plan-steps',
                label: productionText('planSteps', 'Production chain', 'Цепочка производства'),
                ...(activeStepIndex >= 0
                    ? {
                        selectedSummary: productionText('editingStep', 'Editing step {{index}}', 'Редактируется шаг {{index}}', {
                            index: activeStepIndex + 1
                        })
                    }
                    : {}),
                choices: planSteps.map((step, index) => {
                    const recipeIndex = record.state.recipes.findIndex((recipe) => recipe.recipeId === step.recipeId);
                    const recipeLabel = recipeIndex >= 0
                        ? productionText('recipeNumber', 'Recipe {{index}}', 'Рецепт {{index}}', { index: recipeIndex + 1 })
                        : productionText('chooseRecipe', 'Choose a recipe', 'Выберите рецепт');
                    return {
                        value: step.stepId,
                        label: productionText('stepNumber', 'Step {{index}}', 'Шаг {{index}}', { index: index + 1 }),
                        detail: productionText('stepChoiceDetail', '{{recipe}} · {{batches}} batches', '{{recipe}} · партий: {{batches}}', {
                            recipe: recipeLabel,
                            batches: step.batches
                        }),
                        pressed: step.stepId === selectedPlanStepId
                    };
                })
            });
            const stepIndexes = new Map(planSteps.map((step, index) => [step.stepId, index + 1]));
            const edgeChoices = planSteps.flatMap((step, dependentIndex) => step.dependsOnStepIds.flatMap((dependencyId) => {
                const dependencyIndex = stepIndexes.get(dependencyId);
                if (dependencyIndex === undefined)
                    return [];
                return [
                    {
                        value: dependencyId + '|' + step.stepId,
                        label: productionText('graphEdge', 'Step {{from}} → Step {{to}}', 'Шаг {{from}} → шаг {{to}}', {
                            from: dependencyIndex,
                            to: dependentIndex + 1
                        }),
                        pressed: true
                    }
                ];
            }));
            panels.push({
                id: 'production-plan-edges',
                label: productionText('graphEdges', 'Production dependencies', 'Зависимости производства'),
                choices: edgeChoices
            });
            const selectedStepIndex = planSteps.findIndex((step) => step.stepId === selectedPlanStepId);
            const selectedStep = selectedPlanStep();
            if (selectedStep && planSteps.length > 1) {
                panels.push({
                    id: 'production-dependency-candidates',
                    label: productionText('dependenciesForStep', 'Prerequisites for Step {{index}}', 'Предшествующие шаги для шага {{index}}', {
                        index: selectedStepIndex + 1
                    }),
                    selectedSummary: productionText('dependencyToggleHint', 'Select a step to add or remove its prerequisite link.', 'Выберите шаг, чтобы добавить или убрать связь-предшественник.'),
                    choices: planSteps
                        .map((candidate, index) => ({ candidate, index }))
                        .filter(({ candidate }) => candidate.stepId !== selectedStep.stepId)
                        .map(({ candidate, index }) => ({
                        value: candidate.stepId,
                        label: productionText('stepNumber', 'Step {{index}}', 'Шаг {{index}}', { index: index + 1 }),
                        detail: productionText(selectedStep.dependsOnStepIds.includes(candidate.stepId) ? 'dependencyRemove' : 'dependencyAdd', selectedStep.dependsOnStepIds.includes(candidate.stepId) ? 'Connected · select to remove' : 'Select to add as prerequisite', selectedStep.dependsOnStepIds.includes(candidate.stepId)
                            ? 'Связан · выберите, чтобы убрать'
                            : 'Выберите, чтобы добавить связь'),
                        pressed: selectedStep.dependsOnStepIds.includes(candidate.stepId)
                    }))
                });
            }
        }
        if (record?.state.recipes.length) {
            panels.push({
                id: 'production-recipes',
                label: productionText('recipeLabel', 'Recipe', 'Рецепт'),
                ...(selectedRecipe()
                    ? {
                        selectedSummary: productionText('selectedRecipe', 'Recipe {{index}} selected for this step', 'Для этого шага выбран рецепт {{index}}', { index: record.state.recipes.findIndex((recipe) => recipe.recipeId === selectedRecipe()?.recipeId) + 1 })
                    }
                    : {}),
                choices: record.state.recipes.map((recipe, index) => ({
                    value: recipe.recipeId,
                    label: productionText('recipeNumber', 'Recipe {{index}}', 'Рецепт {{index}}', { index: index + 1 }),
                    detail: productionText('recipeDetail', '{{outputs}} outputs · {{minutes}} min per batch', 'Выходов: {{outputs}} · {{minutes}} мин на партию', {
                        outputs: recipe.outputCount,
                        minutes: Math.max(1, Math.ceil(recipe.durationMs / 60_000))
                    }),
                    pressed: recipe.recipeId === selectedPlanStep()?.recipeId
                }))
            });
        }
        const jobs = jobsForSelectedRecord();
        if (jobs.length > 0) {
            panels.push({
                id: 'production-jobs',
                label: productionText('jobLabel', 'Production jobs', 'Производственные задания'),
                choices: jobs.map((job, index) => ({
                    value: job.jobId,
                    label: productionText('jobChoice', 'Job {{index}} · {{status}}', 'Задание {{index}} · {{status}}', {
                        index: index + 1,
                        status: productionStatusText(job.status)
                    }),
                    pressed: job.jobId === selectedJobId
                }))
            });
        }
        return panels;
    };
    const getDialog = () => {
        const record = selectedRecord();
        const recipe = selectedRecipe();
        const job = selectedJob();
        const status = busy
            ? {
                message: productionText('pending', 'Production action is pending host confirmation.', 'Ожидаем подтверждение действия производства от хоста.'),
                tone: 'info'
            }
            : pendingCommand
                ? {
                    message: productionText('recovery', 'The host response is pending. Retry the same request safely.', 'Ожидается ответ хоста. Безопасно повторите тот же запрос.'),
                    tone: 'warning'
                }
                : commandError
                    ? { message: commandError, tone: 'error' }
                    : loadError
                        ? { message: loadError, tone: 'warning' }
                        : initializedTarget && !record
                            ? {
                                message: productionText('initializing', 'Factory created. Loading its production state…', 'Площадка создана. Загружаем её состояние производства…'),
                                tone: 'info'
                            }
                            : loading || (!loaded && options.canUseHost())
                                ? {
                                    message: productionText('loading', 'Loading authorized production data…', 'Загружаем разрешённые данные производства…'),
                                    tone: 'info'
                                }
                                : job
                                    ? {
                                        message: productionStatusText(job.status),
                                        tone: job.status === 'completed' ? 'success' : job.status === 'recovering' ? 'warning' : 'default'
                                    }
                                    : record
                                        ? {
                                            message: productionText('ready', 'Choose a recipe and reserve a job.', 'Выберите рецепт и зарезервируйте задание.'),
                                            tone: 'default'
                                        }
                                        : {
                                            message: productionText('chooseFacility', 'Choose an available production facility.', 'Выберите доступную производственную площадку.'),
                                            tone: 'default'
                                        };
        const rows = [
            { id: 'production-status', label: productionText('statusLabel', 'Status', 'Состояние'), value: status.message, tone: status.tone },
            {
                id: 'production-facility',
                label: productionText('facilityLabel', 'Production facility', 'Производственная площадка'),
                value: record?.label ?? productionText('selectFacility', 'Select a facility from the list.', 'Выберите площадку из списка.')
            },
            {
                id: 'production-recipe',
                label: productionText('recipeLabel', 'Recipe', 'Рецепт'),
                value: recipe
                    ? productionText('recipeNumber', 'Recipe {{index}}', 'Рецепт {{index}}', {
                        index: (record?.state.recipes.findIndex((candidate) => candidate.recipeId === recipe.recipeId) ?? 0) + 1
                    })
                    : productionText('selectRecipe', 'Select an available recipe.', 'Выберите доступный рецепт.')
            },
            {
                id: 'production-job',
                label: productionText('jobLabel', 'Production job', 'Производственное задание'),
                value: job ? productionStatusText(job.status) : productionText('noJob', 'No job selected.', 'Задание не выбрано.')
            },
            {
                id: 'production-plan-persistence',
                label: productionText('planPersistenceLabel', 'Plan persistence', 'Сохранение плана'),
                value: job?.plan && !planDraftDirty
                    ? productionText('planSaved', 'Saved with this production job.', 'План сохранён вместе с этим заданием.')
                    : productionText('planDraft', 'This draft is local. Saving creates a reserved production job.', 'Черновик хранится локально. При сохранении будет создано зарезервированное задание.')
            },
            ...(job?.assumptionsVersion !== undefined
                ? [
                    {
                        id: 'production-assumptions-version',
                        label: productionText('assumptionsLabel', 'Calculation assumptions', 'Параметры расчёта'),
                        value: productionText('assumptionsVersion', 'Production rules version {{version}}', 'Версия правил производства {{version}}', {
                            version: job.assumptionsVersion
                        })
                    }
                ]
                : []),
            ...planSteps.map((step, index) => {
                const stepRecipeIndex = record?.state.recipes.findIndex((candidate) => candidate.recipeId === step.recipeId) ?? -1;
                const stepRecipe = stepRecipeIndex >= 0
                    ? productionText('recipeNumber', 'Recipe {{index}}', 'Рецепт {{index}}', { index: stepRecipeIndex + 1 })
                    : productionText('chooseRecipe', 'Choose a recipe', 'Выберите рецепт');
                const dependency = step.dependsOnStepIds.length === 0
                    ? productionText('independentStep', 'No prerequisites', 'Нет предшествующих шагов')
                    : productionText('dependencyCount', '{{count}} prerequisites', 'Предшествующих шагов: {{count}}', {
                        count: step.dependsOnStepIds.length
                    });
                return {
                    id: 'production-plan-' + step.stepId,
                    label: productionText('stepNumber', 'Step {{index}}', 'Шаг {{index}}', { index: index + 1 }),
                    value: productionText('stepSummary', '{{recipe}} · {{batches}} batches · {{dependency}}', '{{recipe}} · партий: {{batches}} · {{dependency}}', {
                        recipe: stepRecipe,
                        batches: step.batches,
                        dependency
                    })
                };
            })
        ];
        if (commandError)
            rows.push({
                id: 'production-command-error',
                label: productionText('messageLabel', 'Message', 'Сообщение'),
                value: commandError,
                tone: 'error'
            });
        const actions = [
            {
                id: 'production-refresh',
                label: productionText('refresh', 'Reload production data', 'Обновить данные производства'),
                disabled: loading || busy || !options.canUseHost()
            },
            ...(records.length === 0 && canInitializeFactory && !initializedTarget
                ? [
                    {
                        id: 'production-initialize',
                        label: productionText('initialize', 'Initialize factory', 'Инициализировать площадку'),
                        disabled: !loaded || loading || busy || Boolean(pendingCommand) || !options.canUseHost()
                    }
                ]
                : []),
            ...(record?.state.recipes.length
                ? [
                    {
                        id: 'production-add-step',
                        label: productionText('addStep', 'Add step', 'Добавить шаг'),
                        disabled: planSteps.length >= PRODUCTION_MAX_STEPS || loading || busy || Boolean(pendingCommand) || !options.canUseHost()
                    }
                ]
                : []),
            ...(planSteps.length > 0
                ? [
                    {
                        id: 'production-remove-step',
                        label: productionText('removeStep', 'Remove selected step', 'Удалить выбранный шаг'),
                        disabled: planSteps.length <= 1 || !selectedPlanStepId || loading || busy || Boolean(pendingCommand) || !options.canUseHost()
                    }
                ]
                : []),
            {
                id: 'production-reserve',
                label: productionText('reserve', 'Save plan and reserve job', 'Сохранить план и зарезервировать задание'),
                disabled: !isPlanValid(record) || loading || busy || Boolean(pendingCommand) || !options.canUseHost()
            },
            ...(job?.status === 'reserved' || job?.status === 'recovering'
                ? [
                    {
                        id: 'production-start',
                        label: productionText('start', 'Start job', 'Запустить задание'),
                        disabled: loading || busy || Boolean(pendingCommand) || !options.canUseHost()
                    },
                    {
                        id: 'production-cancel',
                        label: productionText('cancel', 'Cancel job', 'Отменить задание'),
                        disabled: loading || busy || Boolean(pendingCommand) || !options.canUseHost()
                    }
                ]
                : []),
            ...(job?.status === 'running'
                ? [
                    {
                        id: 'production-complete',
                        label: productionText('complete', 'Complete job', 'Завершить задание'),
                        disabled: loading || busy || Boolean(pendingCommand) || !options.canUseHost()
                    }
                ]
                : []),
            ...(canRecoverProductionJob(job)
                ? [
                    {
                        id: 'production-recover',
                        label: productionText('recoverAction', 'Recover job', 'Восстановить задание'),
                        disabled: loading || busy || Boolean(pendingCommand) || !options.canUseHost()
                    }
                ]
                : []),
            ...(pendingCommand
                ? [
                    {
                        id: 'production-retry',
                        label: productionText('retryCommand', 'Retry pending request', 'Повторить ожидающий запрос'),
                        disabled: busy || !options.canUseHost()
                    }
                ]
                : [])
        ];
        return {
            id: 'production',
            title: productionText('title', 'Production', 'Производство'),
            closeLabel: (0, widgetControllerText_js_1.localized)('dashboard.widget.economy.close', 'Close'),
            sections: [
                {
                    id: 'production-control',
                    fields: planSteps.map((step, index) => ({
                        id: 'production-batches:' + step.stepId,
                        label: productionText('stepBatches', 'Step {{index}} batches', 'Количество партий для шага {{index}}', { index: index + 1 }),
                        value: step.batches,
                        type: 'number',
                        min: 1,
                        step: 1,
                        disabled: loading || busy || Boolean(pendingCommand),
                        error: parseProductionBatches(step.batches) === null,
                        helperText: parseProductionBatches(step.batches) === null
                            ? productionText('batchesInvalid', 'Enter a whole number from 1 to 1,000,000.', 'Укажите целое число от 1 до 1 000 000.')
                            : productionText('batchesHelper', 'The host checks recipe inputs, chain dependencies, and capacity.', 'Хост проверяет ресурсы рецепта, зависимости шагов и вместимость.')
                    })),
                    rows,
                    actions
                }
            ]
        };
    };
    return {
        activate(actionId) {
            if (actionId === 'production-refresh') {
                void load(true);
                return true;
            }
            if (actionId === 'production-add-step') {
                const record = selectedRecord();
                if (busy || pendingCommand || !record || record.state.recipes.length === 0 || planSteps.length >= PRODUCTION_MAX_STEPS)
                    return true;
                const lastStep = planSteps[planSteps.length - 1];
                const defaultRecipeId = (lastStep?.recipeId && record.state.recipes.some((recipe) => recipe.recipeId === lastStep.recipeId) ? lastStep.recipeId : null) ??
                    record.state.recipes[0]?.recipeId ??
                    null;
                const stepId = nextUnusedProductionStepId(planSteps);
                if (!stepId)
                    return true;
                const step = {
                    stepId,
                    recipeId: defaultRecipeId,
                    batches: '1',
                    dependsOnStepIds: []
                };
                planSteps = [...planSteps, step];
                selectedPlanStepId = step.stepId;
                planDraftDirty = true;
                commandError = null;
                publish();
                return true;
            }
            if (actionId === 'production-remove-step') {
                if (busy || pendingCommand || planSteps.length <= 1 || !selectedPlanStepId)
                    return true;
                const selectedIndex = planSteps.findIndex((step) => step.stepId === selectedPlanStepId);
                if (selectedIndex < 0)
                    return true;
                planSteps = planSteps
                    .filter((step) => step.stepId !== selectedPlanStepId)
                    .map((step) => ({
                    ...step,
                    dependsOnStepIds: step.dependsOnStepIds.filter((dependencyId) => dependencyId !== selectedPlanStepId)
                }));
                selectedPlanStepId = planSteps[Math.max(0, selectedIndex - 1)]?.stepId ?? planSteps[0]?.stepId ?? null;
                planDraftDirty = true;
                commandError = null;
                publish();
                return true;
            }
            if (actionId === 'production-retry' && pendingCommand) {
                void issueCommand(pendingCommand.commandName.slice('mmoomm.production.'.length), pendingCommand);
                return true;
            }
            const action = actionId.startsWith('production-') ? actionId.slice('production-'.length) : '';
            if (['initialize', 'reserve', 'start', 'complete', 'cancel', 'recover'].includes(action)) {
                void issueCommand(action);
                return true;
            }
            return false;
        },
        dispose() {
            disposed = true;
            requestController?.abort();
            requestController = null;
            if (reservationRecoveryTimer)
                clearTimeout(reservationRecoveryTimer);
            reservationRecoveryTimer = null;
        },
        getDialog,
        getPanels,
        load,
        select(panelId, value) {
            if (busy || pendingCommand)
                return;
            if (panelId === 'production-facilities') {
                if (!records.some((record) => record.productionStateId === value))
                    return;
                selectedStateId = value;
                resetPlanSteps(selectedRecord());
                selectedJobId =
                    jobsForSelectedRecord().find((job) => job.status === 'reserved' || job.status === 'running' || job.status === 'recovering')
                        ?.jobId ?? null;
                restorePlanFromJob(selectedJob());
                scheduleReservationRecoveryAvailability();
            }
            else if (panelId === 'production-plan-steps' && planSteps.some((step) => step.stepId === value)) {
                selectedPlanStepId = value;
            }
            else if (panelId === 'production-dependency-candidates') {
                const selectedStep = selectedPlanStep();
                if (!selectedStep || !planSteps.some((step) => step.stepId === value))
                    return;
                const linked = selectedStep.dependsOnStepIds.includes(value);
                const nextSteps = planSteps.map((step) => step.stepId === selectedStep.stepId
                    ? {
                        ...step,
                        dependsOnStepIds: linked
                            ? step.dependsOnStepIds.filter((dependencyId) => dependencyId !== value)
                            : [...step.dependsOnStepIds, value]
                    }
                    : step);
                if (!linked && !isProductionPlanAcyclic(nextSteps)) {
                    commandError = productionText('dependencyCycle', 'That dependency would create a cycle. The link was not added.', 'Эта зависимость создаст цикл. Связь не добавлена.');
                    publish();
                    return;
                }
                planSteps = nextSteps;
                planDraftDirty = true;
            }
            else if (panelId === 'production-recipes' && selectedRecord()?.state.recipes.some((recipe) => recipe.recipeId === value)) {
                const step = selectedPlanStep();
                if (!step)
                    return;
                planSteps = planSteps.map((candidate) => (candidate.stepId === step.stepId ? { ...candidate, recipeId: value } : candidate));
            }
            else if (panelId === 'production-jobs' && jobsForSelectedRecord().some((job) => job.jobId === value)) {
                selectedJobId = value;
                restorePlanFromJob(selectedJob());
                scheduleReservationRecoveryAvailability();
            }
            else {
                return;
            }
            commandError = null;
            if (panelId === 'production-recipes')
                planDraftDirty = true;
            publish();
        },
        setBatchCount(stepId, value) {
            if (busy || pendingCommand || !planSteps.some((step) => step.stepId === stepId))
                return;
            planSteps = planSteps.map((step) => (step.stepId === stepId ? { ...step, batches: value } : step));
            planDraftDirty = true;
            publish();
        }
    };
};
exports.createMmoommProductionManager = createMmoommProductionManager;
//# sourceMappingURL=productionWidgetController.js.map