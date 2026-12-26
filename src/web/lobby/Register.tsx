import { MAX_NAME, NO_NAME } from '../../core/game.ts';
import type { TalkLength } from '../../core/types.ts';
import type { Mode } from '../setup.ts';
import { MODES } from './ModeKeys.tsx';

const TALKS: { id: TalkLength; name: string }[] = [
  { id: 'short', name: '짧게' },
  { id: 'normal', name: '보통' },
  { id: 'long', name: '길게' },
];

interface RegisterProps {
  mode: Mode;
  name: string;
  talk: TalkLength;
  onName: (name: string) => void;
  onTalk: (talk: TalkLength) => void;
  onRules: () => void;
}

/** 펼쳐 놓은 숙박부. 왼쪽 장에는 고른 방식의 설명, 오른쪽 장에는 이름과 토론 길이를 적는다 */
export function Register({ mode, name, talk, onName, onTalk, onRules }: RegisterProps) {
  return (
    <div className="register">
      <div className="page">
        {/* 읽어 주는 프로그램은 열쇠표에서 이미 들었다 */}
        <p aria-hidden="true">{MODES.find((one) => one.id === mode)!.about}</p>
        <button type="button" className="ink-link" onClick={onRules}>
          규칙 보기
        </button>
      </div>
      <div className="page">
        {mode === 'play' && (
          <input
            name="name"
            value={name}
            maxLength={MAX_NAME}
            placeholder="내 이름"
            aria-label={`내 이름. 비우면 '${NO_NAME}'로 불려요`}
            autoComplete="off"
            onChange={(event) => onName(event.target.value)}
          />
        )}
        <fieldset className="talks">
          <legend className="sr">토론</legend>
          {/* 사파리는 legend를 라디오와 한 줄에 세우지 못한다. 보이는 글은 따로 둔다 */}
          <span className="talks-name" aria-hidden="true">
            토론
          </span>
          {TALKS.map((one) => (
            <label key={one.id} className={talk === one.id ? 'on' : ''}>
              <input type="radio" name="talk" checked={talk === one.id} onChange={() => onTalk(one.id)} />
              {one.name}
            </label>
          ))}
        </fieldset>
      </div>
    </div>
  );
}
