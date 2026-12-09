import { z } from 'zod'

export const MMOOMM_GATE_TRAVEL_COMMAND_NAMES = [
  'mmoomm.gate.reserve',
  'mmoomm.gate.commit',
  'mmoomm.gate.arrive',
  'mmoomm.gate.cancel',
  'mmoomm.gate.recover'
] as const

export const MMOOMM_GATE_TRANSFER_STATUSES = ['reserved', 'committed', 'recovering', 'arrived', 'cancelled'] as const

export const mmoommGateTravelUuidV7Schema = z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu)

export const mmoommGateTransferStatusSchema = z.enum(MMOOMM_GATE_TRANSFER_STATUSES)

const reservePayloadSchema = z
  .object({
    sourceGateId: mmoommGateTravelUuidV7Schema,
    destinationGateId: mmoommGateTravelUuidV7Schema
  })
  .strict()
  .refine((value) => value.sourceGateId !== value.destinationGateId)

const transferPayloadSchema = z.object({ transferId: mmoommGateTravelUuidV7Schema }).strict()

const commandBaseSchema = {
  contractVersion: z.literal(1),
  operationId: mmoommGateTravelUuidV7Schema,
  scope: z.literal('runtime')
}

export const mmoommGateTravelCommandSchema = z.discriminatedUnion('commandName', [
  z
    .object({
      ...commandBaseSchema,
      commandName: z.literal('mmoomm.gate.reserve'),
      payload: reservePayloadSchema
    })
    .strict(),
  z
    .object({
      ...commandBaseSchema,
      commandName: z.literal('mmoomm.gate.commit'),
      payload: transferPayloadSchema
    })
    .strict(),
  z
    .object({
      ...commandBaseSchema,
      commandName: z.literal('mmoomm.gate.arrive'),
      payload: transferPayloadSchema
    })
    .strict(),
  z
    .object({
      ...commandBaseSchema,
      commandName: z.literal('mmoomm.gate.cancel'),
      payload: transferPayloadSchema
    })
    .strict(),
  z
    .object({
      ...commandBaseSchema,
      commandName: z.literal('mmoomm.gate.recover'),
      payload: transferPayloadSchema
    })
    .strict()
])

export type MmoommGateTravelCommand = z.infer<typeof mmoommGateTravelCommandSchema>
export type MmoommGateTransferStatus = z.infer<typeof mmoommGateTransferStatusSchema>
export type MmoommGateTravelCommandResult = z.infer<typeof mmoommGateTravelCommandResultSchema>

export const mmoommGateTravelCommandResultSchema = z
  .object({
    transferId: mmoommGateTravelUuidV7Schema,
    shipId: mmoommGateTravelUuidV7Schema,
    status: mmoommGateTransferStatusSchema,
    sourceWorldId: mmoommGateTravelUuidV7Schema.optional(),
    sourceGateId: mmoommGateTravelUuidV7Schema.optional(),
    destinationWorldId: mmoommGateTravelUuidV7Schema.optional(),
    destinationGateId: mmoommGateTravelUuidV7Schema.optional()
  })
  .strict()

export const mmoommGateTravelCommandResponseSchema = z
  .object({
    contractVersion: z.literal(1),
    operationId: mmoommGateTravelUuidV7Schema,
    status: z.literal('completed'),
    result: mmoommGateTravelCommandResultSchema
  })
  .strict()

const directoryNameSchema = z.string().trim().min(1).max(160)

export const mmoommGateDirectoryWorldSchema = z
  .object({
    worldId: mmoommGateTravelUuidV7Schema,
    code: z.string().trim().min(1).max(64),
    nameEn: directoryNameSchema,
    nameRu: directoryNameSchema
  })
  .strict()

export const mmoommGateDirectoryGateSchema = z
  .object({
    gateId: mmoommGateTravelUuidV7Schema,
    code: z.string().trim().min(1).max(128),
    nameEn: directoryNameSchema,
    nameRu: directoryNameSchema,
    routeCode: z.string().trim().min(1).max(128),
    worldId: mmoommGateTravelUuidV7Schema,
    destinationWorldId: mmoommGateTravelUuidV7Schema
  })
  .strict()

export type MmoommGateDirectoryWorld = z.infer<typeof mmoommGateDirectoryWorldSchema>
export type MmoommGateDirectoryGate = z.infer<typeof mmoommGateDirectoryGateSchema>

export interface MmoommGateTravelDestination {
  sourceGateId: string
  destinationGateId: string
  sourceWorldId: string
  destinationWorldId: string
  routeCode: string
  sourceWorldCode: string
  destinationWorldCode: string
  sourceWorldNameEn: string
  sourceWorldNameRu: string
  destinationWorldNameEn: string
  destinationWorldNameRu: string
  sourceGateNameEn: string
  sourceGateNameRu: string
  destinationGateNameEn: string
  destinationGateNameRu: string
}

const TRAVEL_WORLD_CODES = new Set(['SOL', 'FRONTIER'])

/** Pairs only reciprocal, authorized gate rows and keeps the first travel loop scoped to Sol/Frontier. */
export const buildMmoommGateTravelDestinations = (
  gates: readonly MmoommGateDirectoryGate[],
  worlds: readonly MmoommGateDirectoryWorld[]
): MmoommGateTravelDestination[] => {
  const worldById = new Map(worlds.map((world) => [world.worldId, world]))
  const destinations: MmoommGateTravelDestination[] = []
  const seenPairs = new Set<string>()

  for (const sourceGate of gates) {
    const sourceWorld = worldById.get(sourceGate.worldId)
    const destinationWorld = worldById.get(sourceGate.destinationWorldId)
    if (
      !sourceWorld ||
      !destinationWorld ||
      sourceWorld.worldId === destinationWorld.worldId ||
      !TRAVEL_WORLD_CODES.has(sourceWorld.code.toUpperCase()) ||
      !TRAVEL_WORLD_CODES.has(destinationWorld.code.toUpperCase())
    ) {
      continue
    }

    for (const destinationGate of gates) {
      if (
        destinationGate.worldId !== destinationWorld.worldId ||
        destinationGate.destinationWorldId !== sourceWorld.worldId ||
        destinationGate.routeCode !== sourceGate.routeCode ||
        destinationGate.gateId === sourceGate.gateId
      ) {
        continue
      }

      const pairKey = sourceGate.gateId + ':' + destinationGate.gateId
      if (seenPairs.has(pairKey)) continue
      seenPairs.add(pairKey)
      destinations.push({
        sourceGateId: sourceGate.gateId,
        destinationGateId: destinationGate.gateId,
        sourceWorldId: sourceWorld.worldId,
        destinationWorldId: destinationWorld.worldId,
        routeCode: sourceGate.routeCode,
        sourceWorldCode: sourceWorld.code,
        destinationWorldCode: destinationWorld.code,
        sourceWorldNameEn: sourceWorld.nameEn,
        sourceWorldNameRu: sourceWorld.nameRu,
        destinationWorldNameEn: destinationWorld.nameEn,
        destinationWorldNameRu: destinationWorld.nameRu,
        sourceGateNameEn: sourceGate.nameEn,
        sourceGateNameRu: sourceGate.nameRu,
        destinationGateNameEn: destinationGate.nameEn,
        destinationGateNameRu: destinationGate.nameRu
      })
    }
  }

  return destinations.sort((left, right) => {
    const byDestination = left.destinationWorldCode.localeCompare(right.destinationWorldCode)
    if (byDestination !== 0) return byDestination
    const bySource = left.sourceWorldCode.localeCompare(right.sourceWorldCode)
    if (bySource !== 0) return bySource
    return left.destinationGateId.localeCompare(right.destinationGateId)
  })
}
