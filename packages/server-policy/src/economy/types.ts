import type { EconomyErrorCode } from '@teknokomo/mmoomm-contracts'

export type EconomyPolicyResult<T, TCode extends EconomyErrorCode = EconomyErrorCode> = { ok: true; value: T } | { ok: false; code: TCode }

export const policySuccess = <T>(value: T) => ({ ok: true as const, value })

export const policyFailure = <TCode extends EconomyErrorCode>(code: TCode) => ({ ok: false as const, code })
