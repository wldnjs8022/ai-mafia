// 마피아, 경찰, 의사인 내가 한 사람을 고르는 밤.

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { josa, ROLE_NAMES } from '../../content/words.ts';
import { given, nameIn } from '../../core/narrate.ts';
import { isLockedNight } from '../../core/rules.ts';
import type { Emotion, PlayerId, ViewPlayer } from '../../core/types.ts';
import { portrait, roleArt } from '../art/index.ts';
import { Card } from '../parts/Card.tsx';
import type { Session, Snapshot } from '../session.ts';
import { Asleep } from './Asleep.tsx';
import { People, type Tip } from './People.tsx';
import { MoonTalk, Scenery } from './Scenery.tsx';
import { checkedSoFar, errandsTonight, guardedLastNight, questionFor, useMurmur, type Worker } from './tonight.ts';

const KEYS = '모두 방문을 걸어 잠가 오늘은 아무도 해칠 수 없어요. 대신 주인 방에서 여벌 열쇠를 훔칩니다.';

interface Work {
  /** 고른 사람의 얼굴 */
  reaction: Emotion;
  /** 단추에 적히는 말 */
  act: (whom: string) => string;
  /** 고르기 전의 단추 */
  idle: string;
  done: (whom: string) => string;
}

const WORK: Record<Worker, Work> = {
  mafia: {
    reaction: 'surprised',
    act: (whom) => `${josa(whom, '을/를')} 찾아간다`,
    idle: '찾아갈 사람 고르기',
    done: (whom) => `${whom}의 방으로 간다`,
  },
  police: {
    reaction: 'nervous',
    act: (whom) => `${josa(whom, '을/를')} 조사한다`,
    idle: '조사할 사람 고르기',
    done: (whom) => `${josa(whom, '을/를')} 조사하러 간다`,
  },
  doctor: {
    reaction: 'smug',
    act: (whom) => `${josa(whom, '을/를')} 지킨다`,
    idle: '지킬 사람 고르기',
    done: (whom) => `밤새 ${josa(whom, '을/를')} 지킨다`,
  },
};

/** 모두 방문을 잠근 밤의 마피아. 열쇠를 훔치고 다음에 찾아갈 사람만 정해 둔다 */
const STEALING: Work = {
  reaction: 'surprised',
  act: (whom) => `${whom}부터 찾아가기로 한다`,
  idle: '먼저 찾아갈 사람 고르기',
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
  const [whisper, setWhisper] = useState('');
  /** 보내기로 한 답. 동료의 말이 아직 끝나지 않았으면 물어볼 때까지 들고 있는다 */
  const [sent, setSent] = useState(false);
  const murmur = useMurmur(view.day, paused);
  const form = useRef<HTMLFormElement>(null);

  // 전화기 자판이 올라와 화면이 줄면 입력창과 단추를 함께 끌어올린다
  useEffect(() => {
    const lift = () => {
      if (form.current?.contains(document.activeElement)) form.current.scrollIntoView({ block: 'end' });
    };
    const area = window.visualViewport ?? window;
    area.addEventListener('resize', lift);
    return () => area.removeEventListener('resize', lift);
  }, []);

  useEffect(() => {
    if (sent && ask && pickedId) session.choose(pickedId, whisper.trim());
  }, [sent, ask, pickedId, whisper, session]);

  const tonight = errandsTonight(view);
  const mine = tonight.find((event) => event.playerId === me.id);
  const targetId = mine?.targetId ?? pickedId;
  const settled = sent || mine !== undefined;

  const partner = view.players.find((player) => player.role === 'mafia' && player.id !== me.id);
  const withPartner = role === 'mafia' && partner?.alive;
  const heard = tonight.find((event) => event.type === 'whisper' && event.playerId !== me.id);
  // 동료 말고도 누가 깨어 있는지는 알 수 없어야 하므로 thinking의 이름은 보지 않는다
  const expecting = withPartner && !heard && snap.thinking.length > 0;
  if (!ask && !settled && !heard && !expecting) return <Asleep snap={snap} onNext={() => session.next()} />;

  const stealing = role === 'mafia' && isLockedNight(view);
  const work = stealing ? STEALING : WORK[role];
  const question = questionFor(role, view);
  const checked = checkedSoFar(view);
  const guardedId = role === 'doctor' ? guardedLastNight(view) : null;
  const people = view.players
    .filter((player) => player.alive && (role === 'doctor' || player.id !== me.id))
    .filter((player) => role !== 'mafia' || player.role !== 'mafia')
    .map(({ id, name }) => {
      const tips: Tip[] = [];
      if (heard?.targetId === id && partner) tips.push({ text: `${given(partner.name)}의 제안`, tone: 'paper' });
      if (role === 'police' && checked.has(id)) {
        tips.push({ text: checked.get(id) ? '마피아다' : '마피아 아님', tone: 'violet' });
      }
      if (guardedId === id) tips.push({ text: '어젯밤 지킴', tone: 'violet' });
      return {
        id,
        name,
        mine: id === me.id,
        tips,
        picked: id === targetId,
        locked: ask ? !ask.options.includes(id) : guardedId === id || (role === 'police' && checked.has(id)),
      };
    });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!pickedId || !(ask || heard)) return;
    setSent(true);
    session.next();
  };

  const roleCard = <Card big svg={roleArt(role)} band={ROLE_NAMES[role]} mine />;
  const moon = () => {
    if (settled) {
      const words = mine?.type === 'whisper' ? mine.text : withPartner ? whisper.trim() : '';
      if (words && partner) {
        return (
          <MoonTalk
            card={<Card big svg={portrait(me.id)} band="나" mine />}
            who="나"
            note={`${partner.name}에게 건넨 귓속말`}
            text={words}
          />
        );
      }
      return (
        <MoonTalk
          card={roleCard}
          who={`${ROLE_NAMES[role]}의 밤`}
          note="아침이 오기를 기다리는 중"
          text={
            <p className="night-murmur" aria-live="off" key={murmur}>
              {murmur}
            </p>
          }
        />
      );
    }
    if (withPartner && partner) {
      const waiting = (
        <p className="night-murmur" aria-live="off" key={murmur}>
          {murmur}
        </p>
      );
      return (
        <MoonTalk
          card={<Card big svg={portrait(partner.id, heard ? 'smug' : 'calm')} band={partner.name} />}
          who={partner.name}
          note={heard ? '나에게만 들리는 귓속말' : '누구를 노릴지 먼저 생각하는 중'}
          text={heard?.type === 'whisper' ? heard.text || '말없이 카드 한 장을 가리킨다.' : waiting}
        />
      );
    }
    return <MoonTalk card={roleCard} who={`${ROLE_NAMES[role]}의 밤`} text={briefing()} />;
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

  const ready = pickedId !== null && (ask !== null || heard !== undefined);
  return (
    <Scenery className="choosing" paused={paused} moon={moon()} {...(!ask && { onNext: () => session.next() })}>
      <h2>{settled && targetId ? work.done(call(targetId)) : question}</h2>
      {stealing && withPartner && !settled && <p className="night-recap">{KEYS}</p>}
      <People
        people={people}
        reaction={work.reaction}
        label={question}
        settled={settled}
        {...(!settled && { onPick: setPickedId })}
      />
      {settled ? (
        <p className="night-wait">남은 밤이 지나가기를 기다리고 있어요.</p>
      ) : (
        <form ref={form} className={`night-decide ${withPartner ? '' : 'alone'}`} onSubmit={submit}>
          {withPartner && partner && (
            <input
              aria-label={`${partner.name}에게 귓속말로 답하기`}
              placeholder="귓속말로 답하기…"
              autoComplete="off"
              enterKeyHint="send"
              maxLength={120}
              value={whisper}
              onChange={(event) => setWhisper(event.target.value)}
            />
          )}
          <button type="submit" className="btn red" disabled={!ready}>
            {pickedId ? work.act(call(pickedId)) : work.idle}
          </button>
        </form>
      )}
    </Scenery>
  );
}
