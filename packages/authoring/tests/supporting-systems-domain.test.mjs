import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'

const source = await readFile(new URL('../src/generator/supportingSystemsDomainData.ts', import.meta.url), 'utf8')

const objectDefinition = (symbol) => {
  const start = source.indexOf(`codename: ${symbol},`)
  assert.notEqual(start, -1, `Missing supporting-system object ${symbol}`)
  const end = source.indexOf('\n  },', start)
  assert.notEqual(end, -1, `Missing end of supporting-system object ${symbol}`)
  return source.slice(start, end)
}

test('persisted epoch-millisecond fields use numeric precision large enough for Unix milliseconds', () => {
  assert.match(source, /precision\?: number/u)

  for (const symbol of ['PILOT_SKILLS_STATE_CODE', 'STRUCTURE_PLACEMENT_STATE_CODE']) {
    assert.match(
      objectDefinition(symbol),
      /codename: 'UpdatedAtMs', dataType: 'NUMBER', precision: 15, scale: 0, required: true, serverOwned: true/u
    )
  }
})
