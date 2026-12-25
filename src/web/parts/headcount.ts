import type { GameView } from '../../core/types.ts';

/** 남은 사람과 그 가운데 마피아. 죽은 사람의 정체는 모두가 아니까 남은 마피아 수도 모두가 안다 */
export function headcount(view: GameView): { alive: number; mafia: number } {
  const dead = view.players.filter((player) => !player.alive);
  return {
    alive: view.players.length - dead.length,
    mafia: view.counts.mafia - dead.filter((player) => player.role === 'mafia').length,
  };
}
