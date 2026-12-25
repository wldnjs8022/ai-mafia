import type { Emotion, PlaceId, Role, Team, WalkReason } from '../core/types.ts';

export const ROLE_NAMES: Record<Role, string> = {
  mafia: '마피아',
  police: '경찰',
  doctor: '의사',
  citizen: '시민',
};

export const TEAM_NAMES: Record<Team, string> = {
  mafia: '마피아',
  town: '시민',
};

export const PLACE_NAMES: Record<PlaceId, string> = {
  kitchen: '부엌',
  cellar: '지하 창고',
  library: '서재',
  yard: '뒷마당',
  boiler: '보일러실',
  bath: '욕실',
  attic: '다락방',
  porch: '현관',
  corridor: '2층 복도',
};

export const WALK_REASONS: Record<WalkReason, string> = {
  kill: '사람을 해치러 나와',
  steal: '여벌 열쇠를 훔치고 나와',
  check: '누군가를 조사하러 나와',
  protect: '누군가를 지키러 나와',
  secret: '비밀 때문에',
};

export const EMOTION_NAMES: Record<Emotion, string> = {
  calm: '담담',
  smug: '여유',
  angry: '발끈',
  nervous: '초조',
  sad: '울컥',
  surprised: '깜짝',
};

const PARTICLES = {
  '이/가': ['이', '가'],
  '은/는': ['은', '는'],
  '을/를': ['을', '를'],
  '과/와': ['과', '와'],
  '이었다/였다': ['이었다', '였다'],
  '으로/로': ['으로', '로'],
} as const;

export type Particle = keyof typeof PARTICLES;

/** 마지막 소리에 받침이 있는지. 한글이 아니면 읽는 소리로 어림한다 */
function finalSound(word: string): 'none' | 'rieul' | 'other' {
  const last = word.trim().at(-1);
  if (!last) return 'none';
  const code = last.charCodeAt(0);
  if (code >= 0xac00 && code <= 0xd7a3) {
    const final = (code - 0xac00) % 28;
    return final === 0 ? 'none' : final === 8 ? 'rieul' : 'other';
  }
  if (/[178]/.test(last)) return 'rieul';
  if (/[036]/.test(last)) return 'other';
  if (/[lr]/i.test(last)) return 'rieul';
  if (/[bcdgkmnpt]/i.test(last)) return 'other';
  return 'none';
}

/** 낱말에 맞는 조사를 붙인다. josa('백만석', '이/가') → '백만석이' */
export function josa(word: string, particle: Particle): string {
  // 이름을 비운 사람은 '나'로 불린다. "나가 숨졌다"는 밖으로 나갔다는 말로 읽힌다
  if (word === '나' && particle === '이/가') return '내가';
  const sound = finalSound(word);
  const [withFinal, withoutFinal] = PARTICLES[particle];
  if (particle === '으로/로' && sound === 'rieul') return word + withoutFinal;
  return word + (sound === 'none' ? withoutFinal : withFinal);
}
