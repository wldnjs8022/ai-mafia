// 다 알고 구경하는 밤. 누가 깨어 무엇을 하는지, 속으로 무슨 생각을 하는지까지 보인다.

import { josa, ROLE_NAMES } from '../../content/words.ts';
import { given, nameIn, whomOf, type NameOf } from '../../core/narrate.ts';
import { isLockedNight } from '../../core/rules.ts';
import type { GameView, PlayerId, Role } from '../../core/types.ts';
import { personArt } from '../art/names.ts';
import type { Snapshot } from '../session.ts';
import { AsleepSheet } from './Asleep.tsx';
import type { Room, Tip } from './People.tsx';
import { Scenery } from './Scenery.tsx';
import { Sheet, Talk, Words } from './Sheet.tsx';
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

/** 깨어 있는 사람은 내다보고, 지금 노려진 사람의 창은 열려 자는 모습이 보인다 */
function roomsTonight(view: GameView, current: Errand | null, thinking: readonly PlayerId[]): Room[] {
  const nameOf = nameIn(view);
  const errands = errandsTonight(view);
  return view.players.map(({ id, name, role, alive }) => {
    if (!alive) return { id, name, state: 'empty', tips: [] };
    const against = errands.filter((errand) => errand.targetId === id);
    // 노리기로 정했으면 앞서 나온 제안은 걷는다
    const decided = against.some((errand) => errand.type === 'whisper' && errand.final);
    const tips: Tip[] = against
      .filter((errand) => !(decided && errand.type === 'whisper' && !errand.final))
      .map((errand) => ({ text: tipFor(errand, nameOf(errand.playerId)), tone: 'paper' }));
    if (thinking.includes(id)) tips.push({ text: '고르는 중', tone: 'violet' });
    const awake = thinking.includes(id) || errands.some((errand) => errand.playerId === id);
    const target = current?.targetId === id;
    return {
      id,
      name,
      role,
      state: awake ? 'awake' : target ? 'asleep' : 'shut',
      feeling: current?.playerId === id ? (current.type === 'whisper' ? 'smug' : 'nervous') : 'calm',
      tips,
      picked: target,
    };
  });
}

export function Watching({ snap, onNext }: { snap: Snapshot; onNext: () => void }) {
  const { view, now, thinking, paused } = snap;
  const locked = isLockedNight(view);
  const murmur = useMurmur(view.day, paused);
  const nameOf = nameIn(view);
  const roleOf = (id: PlayerId): Role => view.players.find((player) => player.id === id)?.role ?? 'citizen';
  const current = now?.type === 'whisper' || now?.type === 'moved' ? now : null;
  const wall = {
    rooms: roomsTonight(view, current, thinking),
    label: '산장의 방',
    paused,
    onNext,
  };

  if (!current) {
    if (thinking.length === 0) {
      return (
        <Scenery className="resting" {...wall}>
          <AsleepSheet snap={snap} />
        </Scenery>
      );
    }
    const recap = recapOf(view);
    return (
      <Scenery {...wall}>
        <Sheet className="paired">
          <div className="night-talk">
            <Words of={murmur}>
              <h2>{COUNT_WORDS[thinking.length] ?? thinking.length} 사람이 깨어 있다</h2>
              <p className="night-murmur" key={murmur}>
                {murmur}
              </p>
              {recap && <p className="night-brief">{recap}</p>}
            </Words>
          </div>
          <ul className="night-awake">
            {thinking.map((id) => (
              <li key={id}>
                <span className={`role-chip ${roleOf(id)}`}>{ROLE_NAMES[roleOf(id)]}</span>
                <b>{nameOf(id)}</b>
                <span className="waiting">
                  {PONDERING[roleOf(id)]} 고르는 중
                  <i aria-hidden="true" />
                </span>
              </li>
            ))}
          </ul>
        </Sheet>
      </Scenery>
    );
  }

  const partner = view.players.find((p) => p.alive && p.role === 'mafia' && p.id !== current.playerId);
  const whispering = current.type === 'whisper';
  const note = !whispering
    ? `${ROLE_NAMES[roleOf(current.playerId)]}의 밤`
    : partner
      ? `${partner.name}에게 귓속말`
      : '듣는 사람 없는 혼잣말';
  const text = whispering
    ? current.text || `말없이 ${whomOf(current, nameOf)} 가리킨다.`
    : `아무도 모르게 ${deed(current, nameOf, locked)}.`;
  const pondering = thinking[0];
  // 귓속말이 아니면 무엇을 하는지 위에 이미 적었다
  const foot = pondering
    ? `${josa(nameOf(pondering), '이/가')} ${PONDERING[roleOf(pondering)]} 고르는 중이다`
    : whispering && `${josa(nameOf(current.playerId), '이/가')} ${deed(current, nameOf, locked)}`;
  return (
    <Scenery {...wall}>
      <Sheet className="night-told" speaker={personArt(current.playerId, whispering ? 'smug' : 'nervous')}>
        <Talk key={current.seq} who={nameOf(current.playerId)} note={note} text={text} live={false} />
        {current.inner?.aside && (
          <p className="aside">
            <b>속마음</b>
            {current.inner.aside}
          </p>
        )}
        <div className="night-foot">
          {foot && <h2 className={pondering ? 'waiting' : ''}>{foot}</h2>}
          <button type="button" className="foot-next" onClick={onNext}>
            다음
          </button>
        </div>
      </Sheet>
    </Scenery>
  );
}
