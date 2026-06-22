/**
 * lib/dedup.ts
 * Generates a SimHash fingerprint for an article title+summary.
 * Two articles with similarity >= DEDUP_THRESHOLD are considered duplicates.
 */

const DEDUP_THRESHOLD = 0.95;

/** Normalize text: lowercase, strip punctuation, collapse spaces */
function normalize(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Build a frequency map of n-grams (default bigrams) */
function getNgrams(text: string, n = 2): Map<string, number> {
  const words = text.split(' ');
  const map = new Map<string, number>();
  for (let i = 0; i <= words.length - n; i++) {
    const gram = words.slice(i, i + n).join(' ');
    map.set(gram, (map.get(gram) ?? 0) + 1);
  }
  return map;
}

/** Simple hash function for a string → 32-bit integer */
function hashString(str: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = (hash * 0x01000193) >>> 0;
  }
  return hash;
}

/** Compute SimHash as a 32-bit number */
function simHash(text: string): number {
  const ngrams = getNgrams(normalize(text));
  const v = new Array(32).fill(0);

  for (const [gram, freq] of ngrams) {
    const h = hashString(gram);
    for (let i = 0; i < 32; i++) {
      v[i] += (h >>> i) & 1 ? freq : -freq;
    }
  }

  let fingerprint = 0;
  for (let i = 0; i < 32; i++) {
    if (v[i] > 0) fingerprint |= 1 << i;
  }
  return fingerprint >>> 0;
}

/** Count differing bits between two hashes (Hamming distance) */
function hammingDistance(a: number, b: number): number {
  let xor = (a ^ b) >>> 0;
  let count = 0;
  while (xor) {
    count += xor & 1;
    xor >>>= 1;
  }
  return count;
}

/** Compute similarity (0–1) between two fingerprints */
function similarity(a: number, b: number): number {
  return 1 - hammingDistance(a, b) / 32;
}

/** Generate a hex fingerprint string for storage in MongoDB */
export function generateFingerprint(title: string, summary = ''): string {
  const combined = `${title} ${summary}`.slice(0, 1000); // cap input size
  return simHash(combined).toString(16).padStart(8, '0');
}

/** Check if two stored fingerprint strings are duplicates */
export function isDuplicate(fpA: string, fpB: string): boolean {
  const a = parseInt(fpA, 16);
  const b = parseInt(fpB, 16);
  return similarity(a, b) >= DEDUP_THRESHOLD;
}

export { DEDUP_THRESHOLD };