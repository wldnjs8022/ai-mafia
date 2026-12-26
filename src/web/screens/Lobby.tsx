import { useEffect, useRef, useState, type MouseEvent } from 'react';
import { josa } from '../../content/words.ts';
import { NO_NAME } from '../../core/game.ts';
import { rolesFor } from '../../core/rules.ts';
import type { TalkLength } from '../../core/types.ts';
import type { Connection } from '../../llm/connections.ts';
import { pictureUrl } from '../art/pictures.ts';
import { EndedSlip } from '../lobby/EndedSlip.tsx';
import { EnginePicker } from '../lobby/EnginePicker.tsx';
import { engineToResume, settleEngine } from '../lobby/engine.ts';
import { GuestPicker } from '../lobby/GuestPicker.tsx';
import { ModeKeys } from '../lobby/ModeKeys.tsx';
import { Flake } from '../lobby/ornaments.tsx';
import { Register } from '../lobby/Register.tsx';
import { SavedSlip } from '../lobby/SavedSlip.tsx';
import { Scene } from '../lobby/Scene.tsx';
import { Dialog } from '../parts/Dialog.tsx';
import { glide, useMore } from '../parts/more.ts';
import { Rules } from '../parts/Rules.tsx';
import { useSecondPress } from '../parts/second.ts';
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
  /** keep은 다음에 왔을 때 먼저 찾을 AI. 찾기 전에 들어갔거나 쓰던 AI가 막혔으면 이 판의 setup.engine과 다르다 */
  onStart: (setup: Setup, keep: Engine | undefined) => void;
  onResume: (saved: SavedGame) => void;
}

/** 이 창에서 처음 화면을 이미 보았는지 */
let beenHere = false;

/** 판을 하다 돌아온 것인지. 그때만 제목에 초점을 준다. 막 연 창은 브라우저가 처음부터 읽어 준다 */
function useReturn() {
  const title = useRef<HTMLHeadingElement>(null);
  const [returned] = useState(() => beenHere);
  useEffect(() => {
    beenHere = true;
    if (returned) title.current?.focus({ preventScroll: true });
  }, []);
  return { title, returned };
}

/** 바뀐 글을 알아볼 틈 */
const NOTICE_MS = 700;

/** 몇이 앉고 그 가운데 마피아가 몇인지. 함께 하면 나도 센다 */
function tableOf(mode: Mode, guests: number): string {
  const playing = mode === 'play';
  const seats = playing ? guests + 1 : guests;
  const mafia = rolesFor(seats).filter((role) => role === 'mafia').length;
  return `${playing ? '나까지' : '손님'} ${seats}명, 마피아는 ${mafia}명.`;
}

const STARTS_OVER = '새로 시작하면 하던 판은 사라져요.';

/** AI를 찾는 동안 들어가기를 누르면 어떻게 되는지. 들보에 한 줄로 들어가는 길이로 적는다 */
function earlyEntry(chosen: boolean, waiting: boolean, saved: boolean): string[] {
  const searching = 'AI 연결을 찾는 중이에요.';
  if (waiting) return [searching, '찾는 대로 들어가요.'];
  if (chosen) return [searching, saved ? STARTS_OVER : '눌러 두면 찾는 대로 들어가요.'];
  if (saved) return ['AI를 찾기 전이라 지금은 연습 모드로 해요.', '하던 판은 사라져요.'];
  return [searching, '지금 들어가면 연습 모드로 해요.'];
}

export function Lobby({ connections, onSearchAgain, initial, saved, ended, onStart, onResume }: LobbyProps) {
  const [mode, setMode] = useState<Mode>(initial.mode ?? 'play');
  const [name, setName] = useState(initial.name === NO_NAME ? '' : (initial.name ?? ''));
  const [cast, setCast] = useState(() => initial.cast ?? randomCast());
  const [talk, setTalk] = useState<TalkLength>(initial.talk ?? 'normal');
  /** 여기서 직접 고른 AI. 아직 고르지 않았으면 undefined */
  const [picked, setPicked] = useState<Engine>();
  /** 전에 고른 AI를 찾기 전에 들어가기를 눌러 두었는지 */
  const [waiting, setWaiting] = useState(false);
  const [rules, setRules] = useState(false);
  const inside = useRef<HTMLDivElement>(null);
  const { title, returned } = useReturn();
  const { end, more } = useMore();

  /** 한 번도 고른 적이 없으면 undefined */
  const wanted = picked === undefined ? (saved?.engine ?? initial.engine) : picked;
  // 아직 찾는 중이면 연습 모드(null)로 떨어진다. 기다리지 않고 들어가도 돈이 드는 쪽으로는 가지 않는다
  const engine = settleEngine(wanted, connections ?? []);
  const settled = connections !== null || wanted === null;
  /** 찾는 동안 말해 둔 대로 되었는지. 고른 적이 없으면 연습 모드로 한다고 말해 둔다 */
  const asTold = engine?.connection === wanted?.connection;
  const missing = CAST_SIZES.min - cast.length;
  const actor = connections?.find((one) => one.id === engine?.connection);
  const table = tableOf(mode, cast.length);
  const cue = actor ? `${josa(actor.name, '이/가')} 연기해요.` : '연습 모드로 해요.';
  // 하던 판이 있으면 쓰던 AI가 막혔다는 말은 쪽지에 있다. 여기에는 그래서 누가 연기하는지만 적는다
  const ready = saved
    ? [asTold ? table : cue, STARTS_OVER]
    : [wanted && !asTold ? '쓰던 AI가 준비되지 않았어요.' : table, cue];
  // 좁은 화면에서는 문장이 끝나는 데서 줄을 바꾼다
  const status = (
    missing > 0
      ? [`${missing}명을 더 앉히면 시작할 수 있어요.`]
      : settled
        ? ready
        : earlyEntry(!!wanted, waiting, saved !== null)
  ).map((sentence, i) => <span key={i}>{sentence} </span>);

  const foundAt = useRef(-Infinity);
  useEffect(() => {
    if (connections) return;
    return () => {
      foundAt.current = performance.now();
    };
  }, [connections]);
  const start = () => {
    // 전에 고른 AI가 있으면 찾을 때까지 기다린다. 바로 들어가면 서둘러 누른 사람이 뜻하지 않게 연습 모드로 하게 된다
    if (!settled && wanted) {
      setWaiting(true);
      return;
    }
    // 누르는 참에 다 찾아서 말해 둔 것과 달라졌으면, 바뀐 글을 보고 다시 누르게 한다
    if (!asTold && performance.now() - foundAt.current < NOTICE_MS) return;
    const keep = wanted === undefined ? (engine ?? undefined) : wanted;
    onStart({ mode, name: name.trim() || NO_NAME, cast, talk, engine }, keep);
  };
  useEffect(() => {
    if (!waiting || !connections) return;
    setWaiting(false);
    if (asTold && missing <= 0) start();
  }, [waiting, connections]);
  const resumed = saved && engineToResume(saved.engine, engine, engine === picked);
  // 전화기에서는 결과 화면의 '한 판 더 하기'가 들어가기 단추 자리에 있었다. 두 번 누른 사람이 고를 틈도 없이 새 판에 앉지 않게 한다
  const isSecond = useSecondPress(null);
  const dropSecondPress = (event: MouseEvent) => {
    if (!returned || event.detail === 0 || !isSecond(event)) return;
    event.preventDefault();
    event.stopPropagation();
  };
  // 내려간 장의 제목으로 초점도 옮긴다. 그래야 키보드로도 이어서 고를 수 있다
  const goInside = () => {
    inside.current?.scrollIntoView({ behavior: glide(), block: 'start' });
    inside.current?.querySelector('h2')?.focus({ preventScroll: true });
  };
  const enter = (
    <button type="button" className={`btn red enter ${waiting ? 'waiting' : ''}`} disabled={missing > 0} onClick={start}>
      <Flake />
      산장에 들어가기
      <Flake />
    </button>
  );

  return (
    <main className="lobby framed" onClickCapture={dropSecondPress}>
      <div className="cover">
        <Scene />
        <div className="cover-desk">
          <h1 className="logo" ref={title} tabIndex={-1}>
            <img src={pictureUrl('ui/logo')} alt="설야장" draggable={false} fetchPriority="high" />
          </h1>
          {saved ? (
            <SavedSlip
              saved={saved}
              engine={resumed}
              stamped={engine}
              connections={connections}
              onResume={() => onResume({ ...saved, engine: resumed })}
            />
          ) : ended ? (
            <EndedSlip ended={ended} onReopen={() => onResume(ended)} />
          ) : (
            <p className="tale">폭설로 길이 끊긴 산장에서 주인이 죽었다</p>
          )}
          <ModeKeys mode={mode} onPick={setMode} />
          <Register
            mode={mode}
            name={name}
            talk={talk}
            onName={setName}
            onTalk={setTalk}
            onRules={() => setRules(true)}
          />
          <div className="go">
            <span className="beam" aria-hidden="true" />
            {enter}
            <div className="sill">
              <p aria-live="polite">{status}</p>
              <button type="button" className={`sill-link ${more ? '' : 'seen'}`} onClick={goInside}>
                손님과 AI 고르기
              </button>
            </div>
          </div>
        </div>
      </div>
      <div className="hall" ref={inside}>
        <span className="hall-seen" ref={end} />
        <GuestPicker cast={cast} onChange={setCast} />
        <div className="hall-side">
          <EnginePicker
            connections={connections}
            engine={engine}
            settled={settled}
            onPick={(one) => {
              setPicked(one);
              setWaiting(false);
            }}
            onSearchAgain={onSearchAgain}
          />
          <div className="hall-go">
            <div>
              {enter}
              <p>{status}</p>
            </div>
          </div>
        </div>
      </div>
      {rules && (
        <Dialog title="규칙" onClose={() => setRules(false)} wide>
          <Rules />
        </Dialog>
      )}
    </main>
  );
}
