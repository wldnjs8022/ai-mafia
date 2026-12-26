import { useRef } from 'react';
import { josa, ROLE_NAMES, TEAM_NAMES } from '../../content/words.ts';
import { awardsOf, liesIn } from '../../core/awards.ts';
import { nameIn } from '../../core/narrate.ts';
import { teamOf } from '../../core/rules.ts';
import type { EventOf, GameEvent, Team } from '../../core/types.ts';
import { roleArt } from '../art/names.ts';
import { pictureUrl } from '../art/pictures.ts';
import { Backdrop } from '../parts/Backdrop.tsx';
import { Card } from '../parts/Card.tsx';
import { watchDepth } from '../parts/depth.ts';
import { glide } from '../parts/more.ts';
import { useSecondPress } from '../parts/second.ts';
import { Snowfall } from '../parts/Snowfall.tsx';
import { useTitle } from '../parts/title.ts';
import { TroubleDialog } from '../parts/TroubleDialog.tsx';
import { AwardList } from '../result/AwardList.tsx';
import { CopyScript } from '../result/CopyScript.tsx';
import { eyesight, whyEnded } from '../result/finale.ts';
import { Fireside } from '../result/Fireside.tsx';
import { LatePic } from '../result/Late.tsx';
import { LieList } from '../result/LieList.tsx';
import { Lineup } from '../result/Lineup.tsx';
import { NightList } from '../result/NightList.tsx';
import { OpenHands } from '../result/OpenHands.tsx';
import { Tales } from '../result/Tales.tsx';
import type { Session, Snapshot } from '../session.ts';
import '../styles/result.css';
import '../result/finale.css';
import '../result/finale-small.css';

interface ResultProps {
  session: Session;
  snap: Snapshot;
  /** 처음 화면으로 돌아간다 */
  onLeave: () => void;
}

const isTale = (event: GameEvent): event is EventOf<'said'> => event.type === 'said' && event.kind === 'epilogue';

/** 시민이 이기면 해가 뜨고, 마피아가 이기면 눈이 그치지 않는다 */
const SKY = { town: 'bg/dawn', mafia: 'bg/dusk' } as const;

/** 제목 그림(ui/)의 폭 1100에 대한 키. 그림이 오기 전에도 자리를 비워 두어 아래가 밀리지 않는다 */
const TITLE = { win: 508, lose: 538, town: 615, mafia: 620 } as const;

export function Result({ session, snap, onLeave }: ResultProps) {
  const { view, over, marks } = snap;
  const nameOf = nameIn(view);
  const winner: Team = view.winner ?? 'town';
  const me = view.players.find((player) => player.human);
  const won = me?.role ? teamOf(me.role) === winner : null;
  const eyes = eyesight(view, marks);
  const lies = liesIn(view.log);
  const tales = view.log.filter(isTale);
  const outcome = `${TEAM_NAMES[winner]} 편이 이겼다`;
  const big = won === null ? winner : won ? 'win' : 'lose';

  const below = useRef<HTMLDivElement>(null);
  const title = useTitle();
  const isSecond = useSecondPress(over);
  const goDown = () => {
    below.current?.scrollIntoView({ behavior: glide() });
    // 다음 Tab이 첫 화면으로 되돌아가지 않게 한다
    below.current?.focus({ preventScroll: true });
  };

  return (
    <main className={`result framed ${winner}`}>
      <div ref={watchDepth} className={`finale ${over ? 'finale-over' : ''}`}>
        <Backdrop wide={SKY[winner]} tall={`${SKY[winner]}-tall`} className="deep" />
        {winner === 'mafia' && <Snowfall flakes={80} size={1.2} className="finale-snow" />}
        <header className="finale-head">
          <div className="finale-title">
            <h1 ref={title} tabIndex={-1}>
              {/* 이 장에서 가장 먼저 눈에 들어와야 하는 그림이라 다른 그림처럼 천천히 풀지 않는다 */}
              <img
                className="pic"
                src={pictureUrl(`ui/${big}`)}
                width={1100}
                height={TITLE[big]}
                alt=""
                draggable={false}
                decoding="sync"
              />
              <span className="sr">{won === null ? outcome : won ? '이겼다' : '졌다'}</span>
            </h1>
            {won !== null && (
              <p className="finale-ribbon">
                <span>{outcome}</span>
              </p>
            )}
          </div>
          <div className="finale-note">
            <p className="finale-why">{whyEnded(view)}</p>
            {(me?.role || eyes.length > 0) && (
              <div className="finale-mine">
                {me?.role && <Card pic={roleArt(me.role)} />}
                <div>
                  {me?.role && (
                    <p>
                      <b>내 역할은 {josa(ROLE_NAMES[me.role], '이었다/였다')}.</b>
                    </p>
                  )}
                  {eyes.map((line) => (
                    <p key={line}>{line}</p>
                  ))}
                </div>
              </div>
            )}
          </div>
        </header>
        <Lineup
          players={view.players}
          winner={winner}
          tale={over ? null : (tales.at(-1) ?? null)}
          thinking={over ? [] : snap.thinking}
        />
        <span className="finale-bush left deep" aria-hidden="true" />
        <span className="finale-bush right deep" aria-hidden="true" />
        {/* 종이의 높이(--panel)를 day/useFit.ts가 바로 위 칸에 적는다. 그만큼 커튼과 명판이 올라온다 */}
        <Fireside
          view={view}
          tales={tales}
          thinking={snap.thinking}
          over={over}
          onNext={() => session.next()}
          onSkip={() => session.skipEpilogue()}
        />
        <div
          className="finale-desk"
          // 앞 장면의 '다음'이나 '뒷이야기 건너뛰기'를 빠르게 두 번 누르면 둘째 누름은 그 자리에 놓인 이 단추들에 떨어진다
          onClickCapture={(event) => event.detail > 0 && isSecond(event) && event.stopPropagation()}
        >
          <button type="button" className="finale-more" onClick={goDown}>
            <b>아래에 더 있어요.</b>{' '}
            <span>모두의 카드와 상, 밤마다&nbsp;있었던&nbsp;일{lies.length > 0 && `, 거짓말\u00a0${lies.length}번`}</span>
          </button>
          <button type="button" className="btn red finale-again" onClick={onLeave}>
            한 판 더 하기
          </button>
        </div>
      </div>
      <div ref={below} tabIndex={-1} className="records">
        <OpenHands view={view} marks={marks} />
        <AwardList awards={awardsOf(session.state)} nameOf={nameOf} />
        <NightList view={view} />
        <LieList view={view} lies={lies} />
        <Tales view={view} tales={tales} />
      </div>
      <div className="closing">
        <LatePic name="ui/logo" className="closing-logo" />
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
