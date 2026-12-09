"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.analyzePlan = exports.createPlanAnalysisBudget = void 0;
const productionPolicy_types_1 = require("./productionPolicy.types");
const productionPolicy_shared_1 = require("./productionPolicy.shared");
const MAX_FLOW_EDGE_CHECKS = productionPolicy_types_1.MAX_PRODUCTION_STEPS * productionPolicy_types_1.MAX_PRODUCTION_STEPS * productionPolicy_types_1.MAX_PRODUCTION_LINES_PER_RECIPE;
const MAX_FLOW_SEARCH_STEPS = 8_388_608;
const createPlanAnalysisBudget = () => ({
    remainingSearchSteps: MAX_FLOW_SEARCH_STEPS,
    remainingEdgeChecks: MAX_FLOW_EDGE_CHECKS
});
exports.createPlanAnalysisBudget = createPlanAnalysisBudget;
const addFlowEdge = (graph, from, to, capacity) => {
    const fromEdges = graph[from];
    const toEdges = graph[to];
    if (!fromEdges || !toEdges)
        return;
    fromEdges.push({ to, reverse: toEdges.length, capacity });
    toEdges.push({ to: from, reverse: fromEdges.length - 1, capacity: 0 });
};
const maximumFlow = (graph, source, sink, budget) => {
    let flow = 0;
    while (flow < Number.MAX_SAFE_INTEGER) {
        const levels = Array(graph.length).fill(-1);
        levels[source] = 0;
        const queue = [source];
        for (let cursor = 0; cursor < queue.length; cursor += 1) {
            const node = queue[cursor];
            if (node === undefined)
                continue;
            for (const edge of graph[node] ?? []) {
                if (budget.remainingSearchSteps === 0)
                    return null;
                budget.remainingSearchSteps -= 1;
                if (edge.capacity > 0 && levels[edge.to] === -1) {
                    levels[edge.to] = (levels[node] ?? 0) + 1;
                    queue.push(edge.to);
                }
            }
        }
        if (levels[sink] === -1)
            return flow;
        const nextEdge = Array(graph.length).fill(0);
        const send = (node, limit) => {
            if (node === sink)
                return limit;
            const edges = graph[node] ?? [];
            while ((nextEdge[node] ?? 0) < edges.length) {
                if (budget.remainingSearchSteps === 0)
                    return null;
                budget.remainingSearchSteps -= 1;
                const index = nextEdge[node] ?? 0;
                const edge = edges[index];
                if (edge && edge.capacity > 0 && levels[edge.to] === (levels[node] ?? 0) + 1) {
                    const amount = send(edge.to, Math.min(limit, edge.capacity));
                    if (amount === null)
                        return null;
                    const reverse = graph[edge.to]?.[edge.reverse];
                    if (amount > 0 && reverse) {
                        edge.capacity -= amount;
                        reverse.capacity += amount;
                        return amount;
                    }
                }
                nextEdge[node] = index + 1;
            }
            return 0;
        };
        let sending = true;
        while (sending) {
            const sent = send(source, Number.MAX_SAFE_INTEGER);
            if (sent === null)
                return null;
            if (sent === 0) {
                sending = false;
                continue;
            }
            const total = (0, productionPolicy_shared_1.addExact)(flow, sent);
            if (total === null)
                return null;
            flow = total;
        }
    }
    return flow;
};
const maximumInternalFlow = (producers, consumers, ancestorsByStep, budget) => {
    const eligible = [];
    for (let producerIndex = 0; producerIndex < producers.length; producerIndex += 1) {
        const producer = producers[producerIndex];
        if (!producer)
            continue;
        for (let consumerIndex = 0; consumerIndex < consumers.length; consumerIndex += 1) {
            const consumer = consumers[consumerIndex];
            if (!consumer || !ancestorsByStep.get(consumer.stepId)?.has(producer.stepId))
                continue;
            eligible.push({ producerIndex, consumerIndex, capacity: Math.min(producer.quantity, consumer.quantity) });
        }
    }
    if (eligible.length === 0)
        return 0;
    const source = 0;
    const firstProducer = 1;
    const firstConsumer = firstProducer + producers.length;
    const sink = firstConsumer + consumers.length;
    const graph = Array.from({ length: sink + 1 }, () => []);
    for (let index = 0; index < producers.length; index += 1) {
        const producer = producers[index];
        if (producer)
            addFlowEdge(graph, source, firstProducer + index, producer.quantity);
    }
    for (let index = 0; index < consumers.length; index += 1) {
        const consumer = consumers[index];
        if (consumer)
            addFlowEdge(graph, firstConsumer + index, sink, consumer.quantity);
    }
    for (const edge of eligible) {
        addFlowEdge(graph, firstProducer + edge.producerIndex, firstConsumer + edge.consumerIndex, edge.capacity);
    }
    return maximumFlow(graph, source, sink, budget);
};
const analyzePlan = (state, input, budget = (0, exports.createPlanAnalysisBudget)(), productionSpeedBonusBps = 0) => {
    if (!Number.isSafeInteger(productionSpeedBonusBps) || productionSpeedBonusBps < 0 || productionSpeedBonusBps > 10_000)
        return { ok: false, code: 'INVALID_PLAN' };
    if (!(0, productionPolicy_shared_1.isRecord)(input) || !(0, productionPolicy_shared_1.hasOnlyKeys)(input, ['steps']) || !Array.isArray(input.steps)) {
        return { ok: false, code: 'INVALID_PLAN' };
    }
    if (input.steps.length === 0 || input.steps.length > productionPolicy_types_1.MAX_PRODUCTION_STEPS)
        return { ok: false, code: 'INVALID_PLAN' };
    const recipesById = new Map(state.recipes.map((recipe) => [recipe.recipeId, recipe]));
    const stepsById = new Map();
    for (const rawStep of input.steps) {
        if (!(0, productionPolicy_shared_1.isRecord)(rawStep) ||
            !(0, productionPolicy_shared_1.hasOnlyKeys)(rawStep, ['stepId', 'recipeId', 'batches', 'dependsOnStepIds']) ||
            !(0, productionPolicy_shared_1.isIdentifier)(rawStep.stepId) ||
            !(0, productionPolicy_shared_1.isIdentifier)(rawStep.recipeId) ||
            !(0, productionPolicy_shared_1.isSafeQuantity)(rawStep.batches, false) ||
            rawStep.batches > productionPolicy_types_1.MAX_PRODUCTION_BATCHES ||
            !Array.isArray(rawStep.dependsOnStepIds) ||
            rawStep.dependsOnStepIds.length > productionPolicy_types_1.MAX_PRODUCTION_DEPENDENCIES_PER_STEP) {
            return { ok: false, code: 'INVALID_PLAN' };
        }
        if (stepsById.has(rawStep.stepId))
            return { ok: false, code: 'DUPLICATE_STEP_ID' };
        if (!recipesById.has(rawStep.recipeId))
            return { ok: false, code: 'RECIPE_NOT_FOUND' };
        const dependencies = [];
        const seenDependencies = new Set();
        for (const dependency of rawStep.dependsOnStepIds) {
            if (!(0, productionPolicy_shared_1.isIdentifier)(dependency))
                return { ok: false, code: 'INVALID_PLAN' };
            if (seenDependencies.has(dependency))
                return { ok: false, code: 'DUPLICATE_DEPENDENCY' };
            seenDependencies.add(dependency);
            dependencies.push(dependency);
        }
        stepsById.set(rawStep.stepId, {
            stepId: rawStep.stepId,
            recipeId: rawStep.recipeId,
            batches: rawStep.batches,
            dependsOnStepIds: Object.freeze(dependencies.sort(productionPolicy_shared_1.compareText))
        });
    }
    const dependents = new Map();
    const inDegree = new Map();
    for (const step of stepsById.values()) {
        inDegree.set(step.stepId, step.dependsOnStepIds.length);
        for (const dependency of step.dependsOnStepIds) {
            if (!stepsById.has(dependency))
                return { ok: false, code: 'MISSING_DEPENDENCY' };
            const children = dependents.get(dependency) ?? [];
            children.push(step.stepId);
            dependents.set(dependency, children);
        }
    }
    const ready = [...stepsById.keys()].filter((stepId) => inDegree.get(stepId) === 0).sort(productionPolicy_shared_1.compareText);
    const orderedStepIds = [];
    while (ready.length > 0) {
        const stepId = ready.shift();
        if (stepId === undefined)
            break;
        orderedStepIds.push(stepId);
        const children = (dependents.get(stepId) ?? []).sort(productionPolicy_shared_1.compareText);
        for (const child of children) {
            const remaining = inDegree.get(child);
            if (remaining === undefined)
                return { ok: false, code: 'INVALID_PLAN' };
            const nextDegree = remaining - 1;
            inDegree.set(child, nextDegree);
            if (nextDegree === 0) {
                ready.push(child);
                ready.sort(productionPolicy_shared_1.compareText);
            }
        }
    }
    if (orderedStepIds.length !== stepsById.size)
        return { ok: false, code: 'DEPENDENCY_CYCLE' };
    const normalizedPlan = (0, productionPolicy_shared_1.freezePlan)({ steps: [...stepsById.values()] });
    if (JSON.stringify(normalizedPlan).length > productionPolicy_types_1.MAX_PRODUCTION_PLAN_SERIALIZED_LENGTH) {
        return { ok: false, code: 'PLAN_TOO_LARGE' };
    }
    const ancestorsByStep = new Map();
    const inputsByResource = new Map();
    const outputsByResource = new Map();
    const totalInputs = new Map();
    const totalOutputs = new Map();
    let durationMs = 0;
    for (const stepId of orderedStepIds) {
        const step = stepsById.get(stepId);
        if (!step)
            return { ok: false, code: 'INVALID_PLAN' };
        const recipe = recipesById.get(step.recipeId);
        if (!recipe)
            return { ok: false, code: 'RECIPE_NOT_FOUND' };
        const ancestors = new Set();
        for (const dependency of step.dependsOnStepIds) {
            ancestors.add(dependency);
            for (const ancestor of ancestorsByStep.get(dependency) ?? [])
                ancestors.add(ancestor);
        }
        ancestorsByStep.set(stepId, ancestors);
        const baseStepDuration = (0, productionPolicy_shared_1.multiplyExact)(recipe.durationMsPerBatch, step.batches);
        if (baseStepDuration === null)
            return { ok: false, code: 'QUANTITY_OVERFLOW' };
        const divisor = BigInt(10_000 + productionSpeedBonusBps);
        const dividend = BigInt(baseStepDuration) * 10000n;
        const stepDuration = Number((dividend + divisor - 1n) / divisor);
        if (!Number.isSafeInteger(stepDuration) || stepDuration < 0)
            return { ok: false, code: 'QUANTITY_OVERFLOW' };
        const nextDuration = (0, productionPolicy_shared_1.addExact)(durationMs, stepDuration);
        if (nextDuration === null)
            return { ok: false, code: 'QUANTITY_OVERFLOW' };
        if (nextDuration > productionPolicy_types_1.MAX_PRODUCTION_JOB_DURATION_MS)
            return { ok: false, code: 'JOB_DURATION_OUT_OF_BOUNDS' };
        durationMs = nextDuration;
        for (const inputLine of recipe.inputs) {
            const inputQuantity = (0, productionPolicy_shared_1.multiplyExact)(inputLine.quantity, step.batches);
            if (inputQuantity === null)
                return { ok: false, code: 'QUANTITY_OVERFLOW' };
            const key = (0, productionPolicy_shared_1.resourceKey)(inputLine.itemId, inputLine.unitId);
            if (!(0, productionPolicy_shared_1.addToMap)(totalInputs, key, inputQuantity))
                return { ok: false, code: 'QUANTITY_OVERFLOW' };
            const consumers = inputsByResource.get(key) ?? [];
            consumers.push({ stepId, quantity: inputQuantity });
            inputsByResource.set(key, consumers);
        }
        for (const outputLine of recipe.outputs) {
            const outputQuantity = (0, productionPolicy_shared_1.multiplyExact)(outputLine.quantity, step.batches);
            if (outputQuantity === null)
                return { ok: false, code: 'QUANTITY_OVERFLOW' };
            const key = (0, productionPolicy_shared_1.resourceKey)(outputLine.itemId, outputLine.unitId);
            if (!(0, productionPolicy_shared_1.addToMap)(totalOutputs, key, outputQuantity))
                return { ok: false, code: 'QUANTITY_OVERFLOW' };
            const producers = outputsByResource.get(key) ?? [];
            producers.push({ stepId, quantity: outputQuantity });
            outputsByResource.set(key, producers);
        }
    }
    const produced = new Map();
    const required = new Map();
    const resources = new Set([...totalInputs.keys(), ...totalOutputs.keys()]);
    for (const resource of resources) {
        const producers = outputsByResource.get(resource) ?? [];
        const consumers = inputsByResource.get(resource) ?? [];
        const pairCount = producers.length * consumers.length;
        if (budget.remainingEdgeChecks < pairCount)
            return { ok: false, code: 'FLOW_WORK_LIMIT' };
        budget.remainingEdgeChecks -= pairCount;
        const internal = maximumInternalFlow(producers, consumers, ancestorsByStep, budget);
        if (internal === null)
            return { ok: false, code: 'FLOW_WORK_LIMIT' };
        const input = totalInputs.get(resource) ?? 0;
        const output = totalOutputs.get(resource) ?? 0;
        if (input > internal)
            required.set(resource, input - internal);
        if (output > internal)
            produced.set(resource, output - internal);
    }
    return {
        ok: true,
        plan: normalizedPlan,
        orderedStepIds: Object.freeze(orderedStepIds),
        requiredInputs: (0, productionPolicy_shared_1.linesFromMap)(required),
        outputs: (0, productionPolicy_shared_1.linesFromMap)(produced),
        durationMs
    };
};
exports.analyzePlan = analyzePlan;
//# sourceMappingURL=productionPolicy.plan.js.map