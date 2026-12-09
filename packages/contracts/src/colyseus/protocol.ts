import { z } from 'zod'

export const MMOOMM_PRODUCT_ID = 'universo-mmoomm' as const
export const MMOOMM_PRODUCT_VERSION = '0.1.0' as const
export const MMOOMM_PROTOCOL_VERSION = 2 as const
export const MMOOMM_CONTROL_LEASE_APPLIED_MESSAGE_TYPE = 'runtime.host.controller-lease-applied' as const

export const MMOOMM_SCHEMA_DESCRIPTOR =
  'fixed-tick-scene:v1:ships.map<ship>{shipId:string,displayName:string,connected:boolean,currentCommand:string,currentCommandObjectId:string,lastProcessedInputSeq:number,lastServerTick:number,position:vector3,velocity:vector3,heading:vector3,target:vector3,hasTarget:boolean,speed:number};serverTick:number' as const

export const MMOOMM_SCHEMA_FINGERPRINT = `mmoomm:${MMOOMM_SCHEMA_DESCRIPTOR}` as const

export const MMOOMM_RUNTIME_ADAPTER_MANIFEST = {
  productId: MMOOMM_PRODUCT_ID,
  productVersion: MMOOMM_PRODUCT_VERSION,
  protocolVersion: MMOOMM_PROTOCOL_VERSION,
  schemaFingerprint: MMOOMM_SCHEMA_FINGERPRINT
} as const

export interface MmoommVector3 {
  x: number
  y: number
  z: number
}

export interface MmoommRoomHandshake {
  protocolVersion: typeof MMOOMM_PROTOCOL_VERSION
  schemaFingerprint: typeof MMOOMM_SCHEMA_FINGERPRINT
  applicationId: string
  workspaceId: string
  productVersion: string
}

const mmoommRoomHandshakeEnvelopeSchema = z
  .object({
    protocolVersion: z.number().int(),
    schemaFingerprint: z.string().min(1),
    applicationId: z.string().min(1),
    workspaceId: z.string().min(1),
    productVersion: z.string().min(1)
  })
  .strict()

export class MmoommCompatibilityError extends Error {
  readonly code: 'MMOOMM_PROTOCOL_MISMATCH' | 'MMOOMM_SCHEMA_MISMATCH'

  constructor(code: MmoommCompatibilityError['code']) {
    super(code)
    this.name = 'MmoommCompatibilityError'
    this.code = code
  }
}

export const assertMmoommCompatibleHandshake = (
  input: unknown,
  expected: Pick<MmoommRoomHandshake, 'protocolVersion' | 'schemaFingerprint'>
): asserts input is MmoommRoomHandshake => {
  const envelope = mmoommRoomHandshakeEnvelopeSchema.safeParse(input)
  if (!envelope.success) throw new MmoommCompatibilityError('MMOOMM_PROTOCOL_MISMATCH')
  const candidate = envelope.data
  if (candidate.protocolVersion !== expected.protocolVersion) {
    throw new MmoommCompatibilityError('MMOOMM_PROTOCOL_MISMATCH')
  }
  if (candidate.schemaFingerprint !== expected.schemaFingerprint) {
    throw new MmoommCompatibilityError('MMOOMM_SCHEMA_MISMATCH')
  }
}
