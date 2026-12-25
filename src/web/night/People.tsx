// 언덕 위에 선 사람들. 고를 차례면 단추가 되고, 구경할 때는 그냥 서 있다.

import type { Emotion, PlayerId, Role } from '../../core/types.ts';
import { ROLE_NAMES } from '../../content/words.ts';
import { portrait } from '../art/index.ts';
import { Card } from '../parts/Card.tsx';

export interface Tip {
  text: string;
  /** 보라는 혼자 아는 것, 흰색은 남이 알려 준 것 */
  tone: 'paper' | 'violet';
}

export interface Standing {
  id: PlayerId;
  name: string;
  mine?: boolean;
  tips: Tip[];
  picked: boolean;
  /** 고를 수 없는 사람. 까닭은 tips에 적는다 */
  locked?: boolean;
  role?: Role | null;
}

interface PeopleProps {
  people: Standing[];
  /** 고른 사람의 얼굴 */
  reaction?: Emotion;
  label: string;
  onPick?: (id: PlayerId) => void;
  /** 이미 골라서 나머지는 물러난 때 */
  settled?: boolean;
}

export function People({ people, reaction = 'surprised', label, onPick, settled = false }: PeopleProps) {
  return (
    <ul className={`night-people of-${people.length} ${settled ? 'settled' : ''}`} aria-label={label}>
      {people.map(({ id, name, mine, tips, picked, locked, role }) => {
        const inside = (
          <>
            <Card svg={portrait(id, picked ? reaction : 'calm')} band={mine ? '나' : name} mine={mine ?? false} />
            {tips.length > 0 && (
              <span className="night-tips">
                {tips.map((tip) => (
                  <span key={tip.text} className={tip.tone}>
                    {tip.text}
                  </span>
                ))}
              </span>
            )}
          </>
        );
        const state = `night-person ${picked ? 'picked' : ''} ${locked ? 'locked' : ''}`;
        return (
          <li key={id}>
            {onPick ? (
              <button
                type="button"
                className={state}
                aria-pressed={picked}
                aria-label={[mine ? '나' : name, ...tips.map((tip) => tip.text)].join(', ')}
                disabled={locked}
                onClick={() => onPick(id)}
              >
                {inside}
              </button>
            ) : (
              <span className={state}>{inside}</span>
            )}
            {role && <span className={`night-role ${role}`}>{ROLE_NAMES[role]}</span>}
          </li>
        );
      })}
    </ul>
  );
}
