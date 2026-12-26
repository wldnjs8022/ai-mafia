// 마피아, 경찰, 의사인 내가 한 사람을 고르는 밤.

import { useEffect, useState, type FormEvent } from 'react';
import { josa } from '../../content/words.ts';
import { given, nameIn } from '../../core/narrate.ts';
import { isLockedNight } from '../../core/rules.ts';
import type { PlayerId, ViewPlayer } from '../../core/types.ts';
import { personArt } from '../art/names.ts';
import type { Session, Snapshot } from '../session.ts';
import { AsleepSheet, shutRooms } from './Asleep.tsx';
import type { Room, Tip } from './People.tsx';
import { Scenery } from './Scenery.tsx';
import { Sheet, Talk, Words } from './Sheet.tsx';
import { checkedSoFar, errandsTonight, guardedLastNight, questionFor, useMurmur, type Worker } from './tonight.ts';
// 귓속말을 적는 칸은 낮에 말하는 칸과 같은 쟁반이다
import '../day/hand.css';

const KEYS = '모두 방문을 걸어 잠가 오늘은 아무도 해칠 수 없어요. 대신 주인 방에서 여벌 열쇠를 훔쳐요.';

interface Work {
  /** 단추에 적히는 말 */
  act: (whom: string) => string;
  done: (whom: string) => string;
}

const WORK: Record<Worker, Work> = {
  mafia: {
    act: (whom) => `${josa(whom, '을/를')} 찾아간다`,
    done: (whom) => `${whom}의 방으로 간다`,
  },
  police: {
    act: (whom) => `${josa(whom, '을/를')} 조사한다`,
    done: (whom) => `${josa(whom, '을/를')} 조사하러 간다`,
  },
  doctor: {
    act: (whom) => `${josa(whom, '을/를')} 지킨다`,
    done: (whom) => `밤새 ${josa(whom, '을/를')} 지킨다`,
  },
};

/** 모두 방문을 잠근 밤의 마피아. 열쇠를 훔치고 다음에 찾아갈 사람만 정해 둔다 */
const STEALING: Work = {
  act: (whom) => `${whom}부터 찾아가기로 한다`,
  done: (whom) => `다음은 ${whom}`,
};

interface MyErrandProps {
  session: Session;
  snap: Snapshot;
  me: ViewPlayer;
  role: Worker;
}

export function MyErrand({ session, snap, me, role }: MyErrandProps) {
  const { view, paused } = snap;
  const nameOf = nameIn(view);
  const call = (id: PlayerId) => (id === me.id ? '나' : nameOf(id));
  const ask = snap.ask && 'options' in snap.ask && snap.ask.kind !== 'nominate' ? snap.ask : null;

  const [pickedId, setPickedId] = useState<PlayerId | null>(null);
  /** 고르지 않고 단추부터 눌렀는지. 고를 수 있는 창마다 불을 켜 둔다 */
  const [lost, setLost] = useState(false);
  const [whisper, setWhisper] = useState('');
  /** 보내기로 한 답. 동료의 말이 아직 끝나지 않았으면 물어볼 때까지 들고 있는다 */
  const [sent, setSent] = useState(false);
  const murmur = useMurmur(view.day, paused);
  const next = () => session.next();

  useEffect(() => {
    if (sent && ask && pickedId) session.choose(pickedId, whisper.trim());
  }, [sent, ask, pickedId, whisper, session]);

  const tonight = errandsTonight(view);
  const mine = tonight.find((event) => event.playerId === me.id);
  const targetId = mine?.targetId ?? pickedId;
  const settled = sent || mine !== undefined;

  const partner = view.players.find((player) => player.role === 'mafia' && player.id !== me.id);
  const withPartner = role === 'mafia' && partner?.alive ? partner : null;
  const heard = tonight.find((event) => event.type === 'whisper' && event.playerId !== me.id);
  // 동료 말고도 누가 깨어 있는지는 알 수 없어야 하므로 thinking의 이름은 보지 않는다
  const expecting = withPartner && !heard && snap.thinking.length > 0;
  const stealing = role === 'mafia' && isLockedNight(view);
  // 훔치는 밤에는 종이판이 더 높다. 처음부터 그만큼 비워 두어야 창들이 움직이지 않는다
  const night = stealing ? 'stealing' : '';
  if (!ask && !settled && !heard && !expecting) {
    return (
      <Scenery className={`resting ${night}`} rooms={shutRooms(view)} label="산장의 방" paused={paused} onNext={next}>
        <AsleepSheet snap={snap} />
      </Scenery>
    );
  }

  const work = stealing ? STEALING : WORK[role];
  const question = questionFor(role, view);
  const checked = checkedSoFar(view);
  const guardedId = role === 'doctor' ? guardedLastNight(view) : null;

  const rooms = view.players.map(({ id, name, alive, role: known }): Room => {
    if (!alive) return { id, name, state: 'empty', tips: [] };
    const self = id === me.id;
    const picked = id === targetId;
    const tips: Tip[] = [];
    if (heard?.targetId === id && partner) tips.push({ text: `${given(partner.name)}의 제안`, tone: 'paper' });
    if (role === 'police' && checked.has(id)) {
      tips.push({ text: checked.get(id) ? '마피아다' : '마피아 아님', tone: 'violet' });
    }
    if (guardedId === id) tips.push({ text: '어젯밤 지킴', tone: 'violet' });
    const barred = ask ? !ask.options.includes(id) : guardedId === id || (role === 'police' && checked.has(id));
    const choosable = role === 'doctor' || (!self && !(role === 'mafia' && known === 'mafia'));
    return {
      id,
      name: call(id),
      state: self || id === withPartner?.id ? 'awake' : picked ? 'asleep' : 'shut',
      tips,
      picked,
      choice: choosable ? (barred ? 'barred' : 'free') : undefined,
    };
  });

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!pickedId) {
      setLost(true);
      // 전화기에서 귓속말부터 적으면 자판이 창을 다 가린다. 칸에서 초점을 거두어야 자판이 내려간다
      (document.activeElement as HTMLElement | null)?.blur();
      event.currentTarget.closest('main')?.querySelector<HTMLElement>('.night-people')?.focus();
      return;
    }
    if (!(ask || heard)) return;
    setSent(true);
    next();
  };

  const briefing = (): string => {
    if (role === 'mafia') {
      const alone = partner ? `${josa(partner.name, '이/가')} 죽고 혼자 남았어요. ` : '';
      if (stealing) return `${alone}${KEYS}`;
      return `${alone}고른 사람은 의사가 지키지 않는 한 아침을 맞지 못해요.`;
    }
    if (role === 'police') {
      const known = [...checked].map(([id, mafia]) => `${josa(nameOf(id), '은/는')} 마피아${mafia ? '예요' : '가 아니에요'}.`);
      return ['고른 사람이 마피아인지 아침에 알게 돼요.', ...known].join(' ');
    }
    return guardedId
      ? `고른 사람은 오늘 밤 죽지 않아요. 어젯밤 지킨 ${josa(guardedId === me.id ? '나 자신' : nameOf(guardedId), '은/는')} 연달아 지킬 수 없어요.`
      : '고른 사람은 오늘 밤 죽지 않아요. 나를 지켜도 돼요. 같은 사람을 이틀 연달아 지킬 수는 없어요.';
  };

  if (settled && targetId) {
    const words = mine?.type === 'whisper' ? mine.text : withPartner ? whisper.trim() : '';
    const deed = <h2>{work.done(call(targetId))}</h2>;
    const waiting = (
      <p className="night-brief waiting">
        아침이 오기를 기다리는 중
        <i aria-hidden="true" />
      </p>
    );
    return (
      <Scenery className={`settled ${night}`} rooms={rooms} label={question} paused={paused} {...(!ask && { onNext: next })}>
        {words && partner ? (
          <Sheet className="paired" speaker={personArt(me.id)}>
            <Talk who="나" note={`${partner.name}에게 건넨 귓속말`} text={words} />
            <div className="night-task">
              {deed}
              {waiting}
            </div>
          </Sheet>
        ) : (
          <Sheet className="alone" role={role}>
            <div className="night-talk" aria-live="polite">
              <Words of={murmur}>
                {deed}
                <p className="night-murmur" aria-live="off" key={murmur}>
                  {murmur}
                </p>
                {waiting}
              </Words>
            </div>
          </Sheet>
        )}
      </Scenery>
    );
  }

  const brief = briefing();
  // 아무도 고르지 않았을 때 막아 두면 Enter가 아무 일도 하지 않는다
  const act = (
    <button type="submit" className={`btn red ${pickedId ? '' : 'unlit'}`} disabled={pickedId !== null && !(ask || heard)}>
      {pickedId ? work.act(call(pickedId)) : '창을 눌러 고르세요'}
    </button>
  );
  return (
    <Scenery
      className={`${lost ? 'lost' : ''} ${night}`}
      rooms={rooms}
      label={question}
      onPick={setPickedId}
      paused={paused}
      {...(!ask && { onNext: next })}
    >
      {withPartner ? (
        <Sheet className="paired" speaker={personArt(withPartner.id, heard ? 'smug' : 'calm')}>
          <Talk
            who={withPartner.name}
            note={heard ? '나에게만 들리는 귓속말' : '누구를 노릴지 먼저 생각하는 중'}
            text={heard?.type === 'whisper' ? heard.text || `말없이 ${josa(nameOf(heard.targetId), '을/를')} 가리킨다.` : murmur}
            murmur={!heard}
          />
          <div className="night-task">
            <h2>{question}</h2>
            {stealing && <p className="night-brief">{KEYS}</p>}
            <form className="night-decide speak" onSubmit={submit}>
              <input
                aria-label={`${withPartner.name}에게 귓속말로 답하기`}
                placeholder="귓속말로 답하기…"
                autoComplete="off"
                enterKeyHint="send"
                maxLength={120}
                value={whisper}
                onChange={(event) => setWhisper(event.target.value)}
              />
              {act}
            </form>
          </div>
        </Sheet>
      ) : (
        <Sheet className="alone" role={role}>
          <div className="night-talk" aria-live="polite">
            <Words of={question + brief}>
              <h2>{question}</h2>
              <p className="night-brief">{brief}</p>
            </Words>
          </div>
          <form className="night-decide" onSubmit={submit}>
            {act}
          </form>
        </Sheet>
      )}
    </Scenery>
  );
}
