// 브라우저에 남겨 두는 것. 하던 판과 로비에서 마지막으로 고른 것.
// 저장할 수 없는 환경이면 창이 열려 있는 동안만 기억한다. 게임은 그대로 할 수 있다.

import { castMember } from '../content/index.ts';
import type { GameState, PlayerId } from '../core/types.ts';
import type { Speed } from './pace.ts';
import { CAST_SIZES, type Engine, type Setup } from './setup.ts';

const GAME_KEY = 'seolyajang.game.v1';
const SETUP_KEY = 'seolyajang.setup.v1';
const SPEED_KEY = 'seolyajang.speed.v1';

export interface SavedGame {
  state: GameState;
  /** 다 본 사건 수. 이어 하면 그다음 사건부터 무대에 올린다 */
  seen: number;
  seeAll: boolean;
  marks: PlayerId[];
  engine: Engine;
}

/** 저장이 막혔거나 가득 찼을 때 대신 들고 있는 것 */
const unsaved = new Map<string, unknown>();

function read(key: string): unknown {
  if (unsaved.has(key)) return unsaved.get(key);
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null');
  } catch {
    return null;
  }
}

function write(key: string, value: unknown): void {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
    unsaved.delete(key);
  } catch {
    unsaved.set(key, value);
  }
}

/** 뒷이야기까지 다 본 판인지 */
const isFinished = ({ state, seen }: SavedGame): boolean => state.phase === 'over' && seen >= state.log.length;

export function loadGame(): SavedGame | null {
  const saved = read(GAME_KEY) as SavedGame | null;
  const usable =
    saved?.state?.version === 1 &&
    !isFinished(saved) &&
    saved.seen >= 0 &&
    saved.state.players.every((player) => player.human || castMember(player.id));
  return usable ? saved : null;
}

export const clearGame = (): void => write(GAME_KEY, null);

/** 다른 창이 하던 판을 바꾸거나 지우면 알린다. 이 창에서 한 것은 알리지 않는다 */
export function watchGame(changed: () => void): () => void {
  const onStorage = ({ key }: StorageEvent) => {
    if (key === GAME_KEY) changed();
  };
  window.addEventListener('storage', onStorage);
  return () => window.removeEventListener('storage', onStorage);
}

/** 하던 판을 남긴다. 다 본 판이면 지운다. 다른 창에서 새로 시작한 판은 지우지 않는다 */
export function saveGame(saved: SavedGame): void {
  if (!isFinished(saved)) write(GAME_KEY, saved);
  else if ((read(GAME_KEY) as SavedGame | null)?.state?.config?.seed === saved.state.config.seed) clearGame();
}

export function loadSetup(): Partial<Setup> {
  const saved = read(SETUP_KEY) as Partial<Setup> | null;
  if (!saved || typeof saved !== 'object') return {};
  const cast = Array.isArray(saved.cast) ? [...new Set(saved.cast)].filter((id) => castMember(id)) : [];
  const { cast: _checked, ...rest } = saved;
  return cast.length >= CAST_SIZES.min && cast.length <= CAST_SIZES.max ? { ...rest, cast } : rest;
}

export const saveSetup = (setup: Partial<Setup>): void => write(SETUP_KEY, setup);

export function loadSpeed(): Speed {
  const saved = read(SPEED_KEY);
  return saved === 'slow' || saved === 'fast' ? saved : 'normal';
}

export const saveSpeed = (speed: Speed): void => write(SPEED_KEY, speed);
