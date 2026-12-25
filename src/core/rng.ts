// 상태에 들어 있는 난수. 같은 씨앗이면 언제나 같은 순서로 나온다.

export interface HasRng {
  rng: number;
}

/** 글자로 된 씨앗을 숫자로 */
export function seedToNumber(seed: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < seed.length; i += 1) {
    hash = Math.imul(hash ^ seed.charCodeAt(i), 0x01000193);
  }
  // 비슷한 씨앗이 비슷한 게임이 되지 않도록 한 번 더 섞는다
  hash = Math.imul(hash ^ (hash >>> 15), 0x2c1b3c6d);
  hash = Math.imul(hash ^ (hash >>> 12), 0x297a2d39);
  return (hash ^ (hash >>> 15)) | 0;
}

/** 0 이상 1 미만. mulberry32 */
export function random(state: HasRng): number {
  state.rng = (state.rng + 0x6d2b79f5) | 0;
  let t = Math.imul(state.rng ^ (state.rng >>> 15), 1 | state.rng);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function chance(state: HasRng, probability: number): boolean {
  return random(state) < probability;
}

export function pick<T>(state: HasRng, items: readonly T[]): T {
  if (items.length === 0) throw new Error('고를 것이 없다');
  return items[Math.floor(random(state) * items.length)] as T;
}

export function shuffle<T>(state: HasRng, items: readonly T[]): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random(state) * (i + 1));
    [result[i], result[j]] = [result[j] as T, result[i] as T];
  }
  return result;
}

/** 무게에 비례해 하나를 고른다. 무게가 모두 0이면 고르게 고른다 */
export function pickWeighted<T>(state: HasRng, items: readonly T[], weightOf: (item: T) => number): T {
  const weights = items.map((item) => Math.max(0, weightOf(item)));
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  if (total <= 0) return pick(state, items);
  let roll = random(state) * total;
  for (let i = 0; i < items.length; i += 1) {
    roll -= weights[i] as number;
    if (roll < 0) return items[i] as T;
  }
  return items[items.length - 1] as T;
}
