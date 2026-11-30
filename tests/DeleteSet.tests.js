import * as t from 'lib0/testing'
import * as prng from 'lib0/prng'
import * as map from 'lib0/map'
import { addToDeleteSet, createDeleteSet, equalDeleteSets, mergeDeleteSets, DeleteSet } from '../src/internals.js' // eslint-disable-line

/**
 * @param {DeleteSet} ds
 * @return {Array<[number, Array<[number, number]>]>}
 */
const deleteSetToArray = ds => Array.from(ds.clients.entries()).map(([client, dels]) => [client, dels.map(del => /** @type {[number, number]} */ ([del.clock, del.len]))])

/**
 * @param {t.TestCase} tc
 */
export const testRepeatMergeDeleteSets = tc => {
  const clients = 5
  const clockRange = 50
  /**
   * @type {Array<DeleteSet>}
   */
  const dss = []
  const numOfSets = prng.int32(tc.prng, 0, 4)
  for (let i = 0; i < numOfSets; i++) {
    if (dss.length > 0 && prng.int32(tc.prng, 0, 4) === 0) {
      dss.push(prng.oneOf(tc.prng, dss))
      continue
    }
    const ds = createDeleteSet()
    const numOfRanges = prng.int32(tc.prng, 0, 10)
    for (let j = 0; j < numOfRanges; j++) {
      const clock = prng.int32(tc.prng, 0, clockRange - 1)
      addToDeleteSet(ds, prng.int32(tc.prng, 0, clients - 1), clock, prng.int32(tc.prng, 1, clockRange - clock))
    }
    dss.push(ds)
  }
  const inputsBefore = dss.map(deleteSetToArray)
  const merged = mergeDeleteSets(dss)
  t.compare(dss.map(deleteSetToArray), inputsBefore)
  /**
   * @type {Map<number, Set<number>>}
   */
  const deletedClocks = new Map()
  dss.forEach(ds => {
    ds.clients.forEach((dels, client) => {
      const clocks = map.setIfUndefined(deletedClocks, client, () => new Set())
      dels.forEach(del => {
        for (let clock = del.clock; clock < del.clock + del.len; clock++) {
          clocks.add(clock)
        }
      })
    })
  })
  const expected = createDeleteSet()
  deletedClocks.forEach((clocks, client) => {
    const sortedClocks = Array.from(clocks).sort((a, b) => a - b)
    let rangeStart = 0
    for (let i = 1; i <= sortedClocks.length; i++) {
      if (i === sortedClocks.length || sortedClocks[i] !== sortedClocks[i - 1] + 1) {
        addToDeleteSet(expected, client, sortedClocks[rangeStart], i - rangeStart)
        rangeStart = i
      }
    }
  })
  t.assert(equalDeleteSets(merged, expected))
}
