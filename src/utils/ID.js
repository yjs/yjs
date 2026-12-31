import * as decoding from 'lib0/decoding'
import * as encoding from 'lib0/encoding'
import * as error from 'lib0/error'

export class ID {
  /**
   * @param {number} client client id
   * @param {number} clock unique per client id, continuous number
   */
  constructor (client, clock) {
    /**
     * Client id
     * @type {number}
     */
    this.client = client
    /**
     * unique per client id, continuous number
     * @type {number}
     */
    this.clock = clock
  }
}

/**
 * @param {ID | null} a
 * @param {ID | null} b
 * @return {boolean}
 *
 * @function
 */
export const compareIDs = (a, b) => a === b || (a !== null && b !== null && a.client === b.client && a.clock === b.clock)

/**
 * @param {number} client
 * @param {number} clock
 *
 * @private
 * @function
 */
export const createID = (client, clock) => new ID(client, clock)

/**
 * @param {encoding.Encoder} encoder
 * @param {ID} id
 *
 * @private
 * @function
 */
export const writeID = (encoder, id) => {
  encoding.writeVarUint(encoder, id.client)
  encoding.writeVarUint(encoder, id.clock)
}

/**
 * Read ID.
 * * If first varUint read is 0xFFFFFF a RootID is returned.
 * * Otherwise an ID is returned
 *
 * @param {decoding.Decoder} decoder
 * @return {ID}
 *
 * @private
 * @function
 */
export const readID = decoder =>
  createID(decoding.readVarUint(decoder), decoding.readVarUint(decoder))

const rootKeys = Symbol('rootKeys')

/**
 * Index only registered roots, without keeping removed nodes alive.
 * @extends {Map<string, YNode>}
 */
export class RootTypeMap extends Map {
  /** @param {Iterable<[string, YNode]>} [entries] */
  constructor (entries) {
    super()
    /** @type {WeakMap<YNode, string | undefined>} */
    this[rootKeys] = new WeakMap()
    if (entries) {
      for (const [key, type] of entries) this.set(key, type)
    }
  }

  /**
   * @param {string} key
   * @param {YNode} type
   */
  set (key, type) {
    // Multiple registrations need the first matching entry in map order.
    const keys = this[rootKeys]
    keys.set(type, keys.has(type) ? undefined : key)
    return super.set(key, type)
  }
}

/**
 * Find the name under which a root is registered in its document.
 *
 * @param {YNode<any>} type
 * @return {string}
 *
 * @private
 * @function
 */
export const findRootTypeKey = type => {
  const share = /** @type {Doc} */ (type.doc).share
  const name = share instanceof RootTypeMap ? share[rootKeys].get(type) : undefined
  if (name !== undefined && share.get(name) === type) {
    return name
  }
  // Keep doc.share authoritative if it was changed directly.
  for (const [key, value] of share.entries()) {
    if (value === type) {
      return key
    }
  }
  throw error.unexpectedCase()
}
