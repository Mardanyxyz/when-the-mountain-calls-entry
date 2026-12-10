// Seeded randomness for When the Mountain Calls: one small deterministic generator so
// the same seed always builds the same pass, the same quest and the same encounters.

/** FNV-1a hash of a string into an unsigned 32-bit seed. */
export function hashSeed(text) {
  let hash = 0x811c9dc5;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/** mulberry32: a tiny fast seeded PRNG with a good spread for map generation. */
export function createRng(seed) {
  let state = seed >>> 0;
  function next() {
    state = (state + 0x6d2b79f5) | 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  }
  return {
    next,
    /** Integer in [0, max). */
    int(max) {
      return Math.floor(next() * max);
    },
    /** Integer in [min, max] inclusive. */
    range(min, max) {
      return min + Math.floor(next() * (max - min + 1));
    },
    /** Pick one element of an array. */
    pick(array) {
      return array[Math.floor(next() * array.length)];
    },
    /** Fisher-Yates shuffle, in place, returning the array. */
    shuffle(array) {
      for (let index = array.length - 1; index > 0; index -= 1) {
        const other = Math.floor(next() * (index + 1));
        const tmp = array[index];
        array[index] = array[other];
        array[other] = tmp;
      }
      return array;
    },
    /** True with probability p (0..1). */
    chance(p) {
      return next() < p;
    },
  };
}
