// 다 알고 구경하는 밤. 누가 깨어 무엇을 하는지, 속으로 무슨 생각을 하는지까지 보인다.

import { josa, ROLE_NAMES } from '../../content/words.ts';
import { given, nameIn, whomOf, type NameOf } from '../../core/narrate.ts';
import { isLockedNight } from '../../core/rules.ts';
import type { GameView, PlayerId, Role } from '../../core/types.ts';
import { portrait } from '../art/index.ts';
import { Card } from '../parts/Card.tsx';
import type { Snapshot } from '../session.ts';
import { Asleep } from './Asleep.tsx';
import { People, type Tip } from './People.tsx';
import { MoonTalk, Scenery } from './Scenery.tsx';
import { errandsTonight, recapOf, useMurmur, type Errand } from './tonight.ts';

const PONDERING: Record<Role, string> = {
  mafia: '누구를 노릴지',
  police: '누구를 조사할지',
  doctor: '누구를 지킬지',
  citizen: '무엇을 할지',
};

const COUNT_WORDS = ['', '한', '두', '세', '네'];

/** "윤세라를 찾아간다". 방문을 잠근 밤에는 다음에 찾아갈 사람을 정해 두기만 한다 */
function deed(errand: Errand, nameOf: NameOf, locked: boolean): string {
  const whom = whomOf(errand, nameOf);
  if (errand.type === 'whisper') {
    if (!errand.final) return `${whom} 노리자고 한다`;
    return locked ? `다음에는 ${whom} 찾아가기로 한다` : `${whom} 찾아간다`;
  }
  return `${whom} ${errand.action === 'check' ? '조사한다' : '지킨다'}`;
}

function tipFor(errand: Errand, name: string): string {
  const who = given(name);
  if (errand.type === 'whisper') return errand.final ? `${josa(who, '이/가')} 노린다` : `${who}의 제안`;
  return `${josa(who, '이/가')} ${errand.action === 'check' ? '조사한다' : '지킨다'}`;
}

function peopleTonight(view: GameView, currentId: PlayerId, thinking: readonly PlayerId[]) {
  const nameOf = nameIn(view);
  const errands = errandsTonight(view);
  return view.players
    .filter((player) => player.alive)
    .map(({ id, name, role }) => {
      const tips: Tip[] = errands
        .filter((errand) => errand.targetId === id)
        .map((errand) => ({ text: tipFor(errand, nameOf(errand.playerId)), tone: 'paper' }));
      if (thinking.includes(id)) tips.push({ text: '고르는 중', tone: 'violet' });
      return { id, name, role, tips, picked: id === currentId };
    });
}

export function Watching({ snap, onNext }: { snap: Snapshot; onNext: () => void }) {
  const { view, now, thinking, paused } = snap;
  const locked = isLockedNight(view);
  const murmur = useMurmur(view.day, paused);
  const nameOf = nameIn(view);
  const roleOf = (id: PlayerId): Role => view.players.find((player) => player.id === id)?.role ?? 'citizen';
  const current = now?.type === 'whisper' || now?.type === 'moved' ? now : null;

  if (!current) {
    if (thinking.length === 0) return <Asleep snap={snap} onNext={onNext} />;
    const recap = recapOf(view);
    return (
      <Scenery
        className="awake"
        paused={paused}
        onNext={onNext}
        moon={
          <ul className="night-awake">
            {thinking.map((id) => (
              <li key={id}>
                <Card svg={portrait(id)} band={nameOf(id)} />
                <b className={`night-role ${roleOf(id)}`}>{ROLE_NAMES[roleOf(id)]}</b>
                <span>{PONDERING[roleOf(id)]} 고르는 중</span>
              </li>
            ))}
          </ul>
        }
      >
        <h2>{COUNT_WORDS[thinking.length] ?? thinking.length} 사람이 깨어 있다</h2>
        <p className="night-murmur" key={murmur}>
          {murmur}
        </p>
        {recap && <p className="night-recap">{recap}</p>}
      </Scenery>
    );
  }

  const partner = view.players.find((p) => p.alive && p.role === 'mafia' && p.id !== current.playerId);
  const note =
    current.type === 'moved'
      ? `${ROLE_NAMES[roleOf(current.playerId)]}의 밤`
      : partner
        ? `${partner.name}에게 귓속말`
        : '듣는 사람 없는 혼잣말';
  const text =
    current.type === 'whisper'
      ? current.text || '말없이 카드 한 장을 가리킨다.'
      : `아무도 모르게 ${deed(current, nameOf, locked)}.`;
  const pondering = thinking[0];
  return (
    <Scenery
      className="watching"
      paused={paused}
      onNext={onNext}
      moon={
        <MoonTalk
          key={current.seq}
          card={
            <Card
              big
              svg={portrait(current.playerId, current.type === 'whisper' ? 'smug' : 'nervous')}
              band={nameOf(current.playerId)}
            />
          }
          who={nameOf(current.playerId)}
          note={note}
          text={text}
          aside={current.inner?.aside}
          live={false}
        />
      }
    >
      <h2>
        {pondering
          ? `${josa(nameOf(pondering), '이/가')} ${PONDERING[roleOf(pondering)]} 고르는 중이다`
          : `${josa(nameOf(current.playerId), '이/가')} ${deed(current, nameOf, locked)}`}
      </h2>
      <People people={peopleTonight(view, current.targetId, thinking)} label="살아 있는 사람들" />
    </Scenery>
  );
}
