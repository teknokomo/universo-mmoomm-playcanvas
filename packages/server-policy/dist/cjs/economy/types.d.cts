import type { EconomyErrorCode } from '@teknokomo/mmoomm-contracts';
export type EconomyPolicyResult<T, TCode extends EconomyErrorCode = EconomyErrorCode> = {
    ok: true;
    value: T;
} | {
    ok: false;
    code: TCode;
};
export declare const policySuccess: <T>(value: T) => {
    ok: true;
    value: T;
};
export declare const policyFailure: <TCode extends EconomyErrorCode>(code: TCode) => {
    ok: false;
    code: TCode;
};
//# sourceMappingURL=types.d.ts.map