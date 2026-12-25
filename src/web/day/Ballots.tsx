// 표를 여는 장면. 한 장씩 뒤집고, 다 뒤집히면 결과를 적는다.

import { josa } from '../../content/words.ts';
import { nameIn } from '../../core/narrate.ts';
import type { EventOf, GameView, Judgement } from '../../core/types.ts';
import { InnerLines, Named, Who } from './bits.tsx';
import { Face } from './Face.tsx';
import { tallyOf } from './scene.ts';

/** 방금 연 표들. 하나가 지나가는 시간이 짧아서 앞의 두 장을 함께 남겨 둔다. 속마음이 붙으면 한 장만 남긴다 */
export function Counting({ event, revealed, view }: { event: EventOf<'nominated'>; revealed: number; view: GameView }) {
  const nameOf = nameIn(view);
  const told = event.ballots.some((ballot) => ballot.inner);
  const open = event.ballots.slice(Math.max(0, revealed - (told ? 2 : 3)), revealed);
  return (
    <>
      <Who name="개표">
        {event.ballots.length}장 가운데 {revealed}장을 열었다
      </Who>
      {revealed === 0 && <p className="say">표가 다 모였다. 한 장씩 연다.</p>}
      <ol className="ledger">
        {open.map((ballot, at) => (
          <li key={ballot.playerId}>
            <Face id={ballot.playerId} />
            <p>
              <Named name={nameOf(ballot.playerId)} particle="이/가" />{' '}
              {ballot.targetId ? <Named name={nameOf(ballot.targetId)} particle="을/를" /> : <b>아무도</b>}{' '}
              {ballot.targetId ? '지목했다' : '지목하지 않았다'}
              {ballot.line && <q>{ballot.line}</q>}
            </p>
            {at === open.length - 1 && ballot.inner?.aside && <InnerLines inner={{ aside: ballot.inner.aside }} />}
          </li>
        ))}
      </ol>
    </>
  );
}

/** 지목 결과 한 줄 */
export function nominationResult(event: EventOf<'nominated'>, view: GameView): string {
  const nameOf = nameIn(view);
  if (event.nomineeId) return `${josa(nameOf(event.nomineeId), '이/가')} 지목됐다`;
  if (event.tiedIds.length > 0) return `${event.tiedIds.map(nameOf).join(', ')}의 표가 같다`;
  return '표가 모이지 않았다';
}

/** 찬반 결과 한 줄 */
export function verdictResult(event: EventOf<'judged'>, view: GameView): string {
  const name = nameIn(view)(event.nomineeId);
  return event.executed ? `${josa(name, '이/가')} 처형됐다` : `${josa(name, '은/는')} 살아남았다`;
}

export function Nominated({ event, view }: { event: EventOf<'nominated'>; view: GameView }) {
  return (
    <>
      <Who name="지목 투표 결과">{!event.nomineeId && '아무도 지목되지 않았다'}</Who>
      <p className="headline">{nominationResult(event, view)}</p>
      <Tally event={event} view={view} />
    </>
  );
}

/** 누가 누구를 지목했는지, 받은 사람을 기준으로 묶는다 */
function Tally({ event, view }: { event: EventOf<'nominated'>; view: GameView }) {
  const nameOf = nameIn(view);
  return (
    <ul className="tally">
      {tallyOf(event).map(({ targetId, voterIds }) => (
        <li key={targetId ?? 'none'} className={targetId !== null && targetId === event.nomineeId ? 'most' : ''}>
          <b>
            {targetId ? nameOf(targetId) : '기권'} {voterIds.length}표
          </b>
          <span>{voterIds.map(nameOf).join(', ')}</span>
        </li>
      ))}
    </ul>
  );
}

interface JudgingProps {
  event: EventOf<'judged'>;
  revealed: number;
  done: boolean;
  view: GameView;
}

/** 찬성과 반대가 갈려 쌓인다 */
export function Judging({ event, revealed, done, view }: JudgingProps) {
  const nameOf = nameIn(view);
  const open = event.judgements.slice(0, revealed);
  const latest = open.at(-1);
  // 표가 열릴 때마다 종이와 패가 움직이지 않게, 첫 표를 열기 전부터 자리를 잡아 둔다
  const told = event.judgements.some((judgement) => judgement.inner) ? 'told' : '';
  return (
    <>
      <Who name="처형 찬반">
        {done ? '찬성이 더 많아야 처형한다' : `${event.judgements.length}장 가운데 ${revealed}장을 열었다`}
      </Who>
      {done && <p className="headline">{verdictResult(event, view)}</p>}
      <div className="sides">
        <Side title="처형한다" guilty items={open} view={view} />
        <Side title="살려 둔다" guilty={false} items={open} view={view} />
      </div>
      {!done && !latest && <p className={`latest ${told}`}>표가 다 모였다. 한 장씩 연다.</p>}
      {!done && latest && (
        <div className={`latest ${told}`} key={latest.playerId}>
          <p>
            <b>{nameOf(latest.playerId)}</b>
            {latest.line ? <q>{latest.line}</q> : <span>말없이 표를 냈다</span>}
          </p>
          {latest.inner?.aside && <InnerLines inner={{ aside: latest.inner.aside }} />}
        </div>
      )}
    </>
  );
}

function Side({ title, guilty, items, view }: { title: string; guilty: boolean; items: Judgement[]; view: GameView }) {
  const mine = items.filter((item) => item.guilty === guilty);
  const nameOf = nameIn(view);
  return (
    <div className={`side-pile ${guilty ? 'guilty' : ''}`}>
      <p>
        {title} <b>{mine.length}</b>
      </p>
      <ul>
        {mine.map((item) => (
          <li key={item.playerId}>
            <Face id={item.playerId} />
            <span>{nameOf(item.playerId)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
