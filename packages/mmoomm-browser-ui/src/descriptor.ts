import { PLAYCANVAS_HOST_CONTRACT_VERSION } from '@teknokomo/platformo-react-contracts/playcanvas/host'

export const descriptor = Object.freeze({
  artifactType: 'mmoomm-browser-ui',
  browserUiAbiVersion: 1,
  productId: 'universo-mmoomm',
  productVersion: '0.1.0',
  hostContractVersion: PLAYCANVAS_HOST_CONTRACT_VERSION,
  moduleFormat: 'esm'
} as const)

export type MmoommBrowserUiDescriptor = typeof descriptor
