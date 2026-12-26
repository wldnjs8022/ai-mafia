// 벽에 난 방 창들. 이 판에 앉은 사람마다 하나씩, 언제나 같은 자리에 있다.

import { ROLE_NAMES } from '../../content/words.ts';
import type { Emotion, PlayerId, Role } from '../../core/types.ts';
import { Window, type RoomState } from './Window.tsx';

export interface Tip {
  text: string;
  /** 보라는 혼자 아는 것, 흰색은 남이 알려 준 것 */
  tone: 'paper' | 'violet';
}

export interface Room {
  id: PlayerId;
  name: string;
  state: RoomState;
  /** 내다보는 얼굴 */
  feeling?: Emotion;
  tips: Tip[];
  picked?: boolean;
  /** 고를 수 있는 방이면 단추가 된다. 고를 수 없으면 까닭을 tips에 적는다 */
  choice?: 'free' | 'barred' | undefined;
  role?: Role | null;
}

interface PeopleProps {
  rooms: Room[];
  label: string;
  onPick?: ((id: PlayerId) => void) | undefined;
}

export function People({ rooms, label, onPick }: PeopleProps) {
  return (
    <ul className={`night-people of-${rooms.length}`} aria-label={label} tabIndex={-1}>
      {rooms.map((room) => (
        <li key={room.id} className={`${room.picked ? 'picked' : ''} ${room.choice === 'barred' ? 'barred' : ''}`}>
          {onPick && room.choice ? (
            <button
              type="button"
              className="night-room"
              aria-pressed={room.picked ?? false}
              aria-label={[room.name, ...room.tips.map((tip) => tip.text)].join(', ')}
              disabled={room.choice === 'barred'}
              onClick={() => onPick(room.id)}
            >
              <Front {...room} />
            </button>
          ) : (
            <span className="night-room">
              <Front {...room} />
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}

function Front({ id, name, state, feeling, tips, role }: Room) {
  const empty = state === 'empty';
  return (
    <>
      <Window id={id} state={state} {...(feeling && { feeling })} />
      <span className="room-plate">
        {role && !empty && <span className={`role-chip ${role}`}>{ROLE_NAMES[role]}</span>}
        {name}
        {empty && <span className="sr">, 빈방</span>}
      </span>
      {tips.length > 0 && (
        <span className="room-tips">
          {tips.map((tip) => (
            <span key={tip.text} className={tip.tone}>
              {tip.text}
            </span>
          ))}
        </span>
      )}
    </>
  );
}
