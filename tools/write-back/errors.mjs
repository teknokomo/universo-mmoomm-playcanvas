export class WriteBackError extends Error {
  constructor(code, message, conflicts = []) {
    super(message)
    this.name = 'WriteBackError'
    this.code = code
    this.conflicts = conflicts
  }

  toJSON() {
    return { code: this.code, message: this.message, conflicts: this.conflicts }
  }
}

export const invalidInput = (message) => new WriteBackError('INVALID_INPUT', message)

export const invalidBundle = (message) => new WriteBackError('INVALID_BUNDLE', message)

export const baseConflict = (conflicts) =>
  new WriteBackError('BASE_CONFLICT', 'Repository base hashes do not match the write-back bundle', conflicts)
