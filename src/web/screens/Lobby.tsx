import { useState } from 'react';
import { josa } from '../../content/words.ts';
import { MAX_NAME, NO_NAME } from '../../core/game.ts';
import { rolesFor } from '../../core/rules.ts';
import type { TalkLength } from '../../core/types.ts';
import type { Connection } from '../../llm/connections.ts';
import { ridgeArt, snowArt } from '../art/index.ts';
import { EndedSlip } from '../lobby/EndedSlip.tsx';
import { EnginePicker } from '../lobby/EnginePicker.tsx';
import { engineToResume, settleEngine } from '../lobby/engine.ts';
import { GuestPicker } from '../lobby/GuestPicker.tsx';
import { SavedSlip } from '../lobby/SavedSlip.tsx';
import { Art } from '../parts/Card.tsx';
import { Dialog } from '../parts/Dialog.tsx';
import { Rules } from '../parts/Rules.tsx';
import { CAST_SIZES, randomCast, type Engine, type Mode, type Setup } from '../setup.ts';
import type { SavedGame } from '../storage.ts';
import '../styles/lobby.css';

interface LobbyProps {
  /** 쓸 수 있는 AI 연결. 아직 찾는 중이면 null */
  connections: Connection[] | null;
  /** 연결을 다시 찾는다 */
  onSearchAgain: () => void;
  /** 지난번에 고른 것. 처음이면 비어 있다 */
  initial: Partial<Setup>;
  /** 하던 판. 없으면 null */
  saved: SavedGame | null;
  /** 방금 끝난 판. 하던 판이 없을 때만 보여 준다 */
  ended: SavedGame | null;
  onStart: (setup: Setup) => void;
  onResume: (saved: SavedGame) => void;
}

const MODES: { id: Mode; name: string; about: string }[] = [
  { id: 'play', name: '함께 하기', about: '자리에 앉아 속고 속여요.' },
  { id: 'director', name: '다 알고 구경하기', about: '정체와 속마음을 다 보면서 구경해요.' },
  { id: 'audience', name: '추리하며 구경하기', about: '아무것도 모른 채 마피아를 맞혀 봐요.' },
];

const TALKS: { id: TalkLength; name: string }[] = [
  { id: 'short', name: '짧게' },
  { id: 'normal', name: '보통' },
  { id: 'long', name: '길게' },
];

/** 몇이 앉고 그 가운데 마피아가 몇인지. 함께 하면 나도 센다 */
function tableOf(mode: Mode, guests: number): string {
  const playing = mode === 'play';
  const seats = playing ? guests + 1 : guests;
  const mafia = rolesFor(seats).filter((role) => role === 'mafia').length;
  return `${playing ? '나까지' : '손님'} ${seats}명, 마피아는 ${mafia}명.`;
}

export function Lobby({ connections, onSearchAgain, initial, saved, ended, onStart, onResume }: LobbyProps) {
  const [mode, setMode] = useState<Mode>(initial.mode ?? 'play');
  const [name, setName] = useState(initial.name === NO_NAME ? '' : (initial.name ?? ''));
  const [cast, setCast] = useState(() => initial.cast ?? randomCast());
  const [talk, setTalk] = useState<TalkLength>(initial.talk ?? 'normal');
  /** 아직 아무것도 고른 적이 없으면 undefined */
  const [wanted, setWanted] = useState<Engine | undefined>(saved?.engine ?? initial.engine);
  const [rules, setRules] = useState(false);

  const engine = settleEngine(wanted, connections ?? []);
  // 연습 모드를 고른 사람은 연결을 다 찾을 때까지 기다릴 까닭이 없다
  const settled = connections !== null || wanted === null;
  const missing = CAST_SIZES.min - cast.length;
  const actor = connections?.find((one) => one.id === engine?.connection);
  const note = saved
    ? '새로 시작하면 하던 판은 사라져요.'
    : actor
      ? `${josa(actor.name, '이/가')} 연기해요.`
      : '연습 모드로 해요.';
  const status =
    missing > 0
      ? `${missing}명을 더 앉히면 시작할 수 있어요.`
      : settled
        ? `${tableOf(mode, cast.length)} ${note}`
        : 'AI 연결을 찾는 중이에요. 연습 모드는 바로 시작할 수 있어요.';

  const start = () => onStart({ mode, name: name.trim() || NO_NAME, cast, talk, engine });

  return (
    <main className="lobby">
      <div className="poster">
        <div className="poster-sky">
          <span className="poster-moon" />
          <Art svg={snowArt()} />
          <h1>설야장</h1>
          <div className="poster-tale">
            {saved ? (
              <SavedSlip
                saved={saved}
                connections={connections}
                onResume={() => onResume({ ...saved, engine: wanted === null ? null : engineToResume(saved.engine, engine) })}
              />
            ) : ended ? (
              <EndedSlip ended={ended} onReopen={() => onResume(ended)} />
            ) : (
              <p>
                폭설로 길이 끊긴 산장에서 주인이 죽었다. 남은 손님은 모두 비밀이 있고, 그중 몇은 마피아다.
              </p>
            )}
          </div>
        </div>
        <div className="poster-hill">
          <Art svg={ridgeArt()} />
          <fieldset className="modes">
            <legend className="sr">어떻게 할까요?</legend>
            {MODES.map((one) => (
              <div key={one.id} className={`mode ${mode === one.id ? 'on' : ''}`}>
                <label>
                  <input type="radio" name="mode" checked={mode === one.id} onChange={() => setMode(one.id)} />
                  <b>{one.name}</b>
                  <span>{one.about}</span>
                </label>
                {one.id === 'play' && mode === 'play' && (
                  <input
                    name="name"
                    value={name}
                    maxLength={MAX_NAME}
                    placeholder="내 이름"
                    aria-label={`내 이름. 비우면 '${NO_NAME}'로 불려요`}
                    autoComplete="off"
                    onChange={(event) => setName(event.target.value)}
                  />
                )}
              </div>
            ))}
          </fieldset>
          <fieldset className="talks">
            <legend>토론</legend>
            {TALKS.map((one) => (
              <label key={one.id} className={talk === one.id ? 'on' : ''}>
                <input type="radio" name="talk" checked={talk === one.id} onChange={() => setTalk(one.id)} />
                {one.name}
              </label>
            ))}
          </fieldset>
          <div className="lobby-go">
            <p aria-live="polite">{status}</p>
            <button type="button" className="btn red" disabled={missing > 0 || !settled} onClick={start}>
              산장에 들어가기
            </button>
            <button type="button" className="btn" onClick={() => setRules(true)}>
              규칙 보기
            </button>
          </div>
        </div>
      </div>
      <GuestPicker cast={cast} onChange={setCast} />
      <EnginePicker
        connections={connections}
        engine={engine}
        settled={settled}
        onPick={setWanted}
        onSearchAgain={onSearchAgain}
      />
      {rules && (
        <Dialog title="규칙" onClose={() => setRules(false)} wide>
          <Rules />
        </Dialog>
      )}
    </main>
  );
}
