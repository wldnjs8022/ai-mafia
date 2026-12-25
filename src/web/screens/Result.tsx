import { useRef } from 'react';
import { josa, ROLE_NAMES, TEAM_NAMES } from '../../content/words.ts';
import { awardsOf, liesIn } from '../../core/awards.ts';
import { nameIn } from '../../core/narrate.ts';
import { teamOf } from '../../core/rules.ts';
import type { EventOf, GameEvent, Team } from '../../core/types.ts';
import { portrait, ridgeArt, snowArt } from '../art/index.ts';
import { Art } from '../parts/Card.tsx';
import { glide } from '../parts/more.ts';
import { useTitle } from '../parts/title.ts';
import { TroubleDialog } from '../parts/TroubleDialog.tsx';
import { AwardList } from '../result/AwardList.tsx';
import { CopyScript } from '../result/CopyScript.tsx';
import { eyesight, whyEnded } from '../result/finale.ts';
import { Fireside } from '../result/Fireside.tsx';
import { LieList } from '../result/LieList.tsx';
import { NightList } from '../result/NightList.tsx';
import { OpenHands } from '../result/OpenHands.tsx';
import type { Session, Snapshot } from '../session.ts';
import '../styles/result.css';

interface ResultProps {
  session: Session;
  snap: Snapshot;
  /** 처음 화면으로 돌아간다 */
  onLeave: () => void;
}

const isTale = (event: GameEvent): event is EventOf<'said'> => event.type === 'said' && event.kind === 'epilogue';

export function Result({ session, snap, onLeave }: ResultProps) {
  const { view, over, marks } = snap;
  const nameOf = nameIn(view);
  const winner: Team = view.winner ?? 'town';
  const me = view.players.find((player) => player.human);
  const won = me?.role ? teamOf(me.role) === winner : null;
  const eyes = eyesight(view, marks);
  const lies = liesIn(view.log);
  const tales = view.log.filter(isTale);

  const below = useRef<HTMLDivElement>(null);
  const title = useTitle();
  const goDown = () => {
    below.current?.scrollIntoView({ behavior: glide() });
    // 다음 Tab이 첫 화면으로 되돌아가지 않게 한다
    below.current?.focus({ preventScroll: true });
  };

  return (
    <main className={`result ${winner}`}>
      <div className="finale">
        <div className="finale-sky">
          <span className="finale-orb" />
          {winner === 'mafia' && <Art svg={snowArt()} />}
          <header>
            <h1 ref={title} tabIndex={-1}>
              {won === null ? `${TEAM_NAMES[winner]} 편이 이겼다` : won ? '이겼다' : '졌다'}
            </h1>
            <p className="finale-why">
              {won !== null && `${TEAM_NAMES[winner]} 편이 이겼다. `}
              {whyEnded(view)}
            </p>
            {me?.role && <p>내 역할은 {josa(ROLE_NAMES[me.role], '이었다/였다')}.</p>}
            {eyes.length > 0 && (
              <div className="finale-eyes">
                {eyes.map((line) => (
                  <p key={line}>{line}</p>
                ))}
              </div>
            )}
            <button type="button" className="finale-more" onClick={goDown}>
              아래에 상, 밤마다&nbsp;있었던&nbsp;일{lies.length > 0 && `, 거짓말 ${lies.length}번`}이 더 있어요
            </button>
          </header>
          <Fireside
            view={view}
            tales={tales}
            thinking={snap.thinking}
            over={over}
            onNext={() => session.next()}
            onSkip={() => session.skipEpilogue()}
          />
        </div>
        <div className="finale-hill">
          <Art svg={ridgeArt()} />
          <OpenHands view={view} marks={marks} />
        </div>
      </div>
      <div className="result-blanket" ref={below} tabIndex={-1}>
        <AwardList awards={awardsOf(session.state)} nameOf={nameOf} />
        <NightList view={view} />
        <LieList view={view} lies={lies} />
      </div>
      {tales.length > 0 && (
        <div className="result-paper">
          <section className="result-part" aria-labelledby="tales-title">
            <h2 id="tales-title">난롯가 뒷이야기</h2>
            <ul className="tales">
              {tales.map((tale) => (
                <li key={tale.seq}>
                  <span className="lie-face">
                    <Art svg={portrait(tale.playerId, tale.emotion, 'head')} />
                  </span>
                  <div>
                    <p className="lie-who">
                      <b>{nameOf(tale.playerId)}</b>
                      {tale.gesture}
                    </p>
                    <p>{tale.text}</p>
                    {tale.inner?.aside && (
                      <p className="aside">
                        <b>속마음</b>
                        {tale.inner.aside}
                      </p>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </section>
        </div>
      )}
      <div className="result-acts">
        <CopyScript view={view} />
        <button type="button" className="btn red" onClick={onLeave}>
          한 판 더 하기
        </button>
      </div>
      {snap.trouble && (
        <TroubleDialog trouble={snap.trouble} onChoose={(choice) => session.answerTrouble(choice)} onLeave={onLeave} />
      )}
    </main>
  );
}
