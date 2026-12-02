'use strict'

const { createMmoommSchemaClasses } = require('./packages/contracts/dist/cjs/colyseus/schema.js')
const { MMOOMM_RUNTIME_ADAPTER_MANIFEST } = require('./packages/contracts/dist/cjs/colyseus/protocol.js')
const { createMmoommServerRoomPolicy } = require('./packages/server-policy/dist/cjs/roomPolicy.js')

/** Neutral Node-side adapter composed only from the prebuilt product artifacts. */
function createProductRuntimeAdapter() {
  return {
    manifest: MMOOMM_RUNTIME_ADAPTER_MANIFEST,
    policyVersion: 1,
    createSchemaClasses: createMmoommSchemaClasses,
    createRoomPolicy(context) {
      return createMmoommServerRoomPolicy(context.roomOptions)
    }
  }
}

module.exports = { createProductRuntimeAdapter }
