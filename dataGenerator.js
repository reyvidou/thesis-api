// =========================================================================
// Deterministic payload generator.
// Produces a JSON response of EXACTLY targetBytes (UTF-8), filled with
// realistic records. Given the same seed, the output is byte-identical every
// time -> a given experimental condition always returns the same payload.
// =========================================================================

// Mulberry32: a tiny seedable PRNG. Same seed -> same sequence of numbers.
// We use this instead of Math.random() so nothing in the payload is random
// across runs.
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const CATEGORIES = ['electronics', 'apparel', 'grocery', 'home', 'sports', 'books'];

// One realistic record. This mirrors the kind of list data a React Native app
// would fetch and render, which keeps the experiment ecologically valid.
function makeRecord(rng, index) {
  return {
    id: index + 1,
    sku: `SKU-${Math.floor(rng() * 1e9).toString(36).toUpperCase()}`,
    name: `Item ${index + 1}`,
    category: CATEGORIES[Math.floor(rng() * CATEGORIES.length)],
    price: Math.round(rng() * 1_000_000) / 100,
    rating: Math.round(rng() * 50) / 10,
    inStock: rng() > 0.3,
    updatedAt: new Date(1_700_000_000_000 + Math.floor(rng() * 1e9)).toISOString(),
    description:
      'Lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor.',
  };
}

// Builds a payload whose serialized size lands on targetBytes exactly.
// Strategy: add realistic records until just under the target, then pad a
// final field (1 ASCII char = 1 byte) to hit the precise byte count.
function buildPayload(targetBytes, seed) {
  const rng = mulberry32(seed);
  const records = [];

  const envelope = () => ({
    meta: { generatedBy: 'thesis-api', targetBytes, count: records.length },
    data: records,
    _pad: '',
  });

  // MARGIN must exceed one record's size so the last push never overshoots.
  const MARGIN = 512;
  while (Buffer.byteLength(JSON.stringify(envelope())) < targetBytes - MARGIN) {
    records.push(makeRecord(rng, records.length));
  }

  const obj = envelope();
  const without = Buffer.byteLength(JSON.stringify(obj));
  const padNeeded = Math.max(0, targetBytes - without);
  obj._pad = 'a'.repeat(padNeeded);

  const json = JSON.stringify(obj);
  return { json, bytes: Buffer.byteLength(json), count: records.length };
}

module.exports = { buildPayload };
