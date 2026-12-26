// 끝난 뒤 저마다 짓는 얼굴. 이긴 편은 으스대고 진 편은 성내거나 운다. 들킨 마피아는 진땀을 뺀다.

import { teamOf } from '../../core/rules.ts';
import type { Emotion, Team, ViewPlayer } from '../../core/types.ts';

type Guest = Pick<ViewPlayer, 'role' | 'alive' | 'death'>;

export function moodOf({ role, alive }: Guest, winner: Team): Emotion {
  if (role && teamOf(role) === winner) return alive ? 'smug' : 'calm';
  if (role === 'mafia') return 'nervous';
  return alive ? 'angry' : 'sad';
}

/** 투표로 잡힌 마피아. 붉은 끈에 묶여 선다 */
export const isCaught = ({ role, death }: Guest): boolean => role === 'mafia' && death?.cause === 'executed';
