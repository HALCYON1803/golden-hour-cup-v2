// A tiny seeded random source so the same seed always stages the same frame.
// Mulberry32: small, fast, and good enough for crowd speckle and drift.
// One source per concern: the world keeps its own, the renderer its own,
// so drawing a frame never advances the simulation's dice.

export function makeRandom(seed) {
  let a = seed >>> 0;
  if (a === 0) a = 0x9e3779b9;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A random number in [min, max) from a seeded source. */
export function range(rnd, min, max) {
  return min + rnd() * (max - min);
}

/** A random integer in [min, max] from a seeded source. */
export function int(rnd, min, max) {
  return min + Math.floor(rnd() * (max - min + 1));
}

/** Pick one entry from a list, seeded. */
export function pick(rnd, list) {
  return list[Math.floor(rnd() * list.length) % list.length];
}
