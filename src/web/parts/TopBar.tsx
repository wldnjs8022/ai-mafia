import type { PlayerId } from '../../core/types.ts';
import type { Snapshot } from '../session.ts';
import { headcount } from './headcount.ts';
import { Pic } from './Pic.tsx';
import { useTitle } from './title.ts';

interface TopBarProps {
  snap: Snapshot;
  /** "2일째 낮" */
  when: string;
  /** 밤사이 숨졌지만 아직 막이 걷히지 않아 아무도 모르는 사람 */
  unseenId: PlayerId | null;
  /** 펼친 기록에 가려져 있는지 */
  covered: boolean;
  /** 기록을 펼쳤는지. 기록이 없는 밤에는 null */
  logOpen: boolean | null;
  onLog: (open: boolean) => void;
  onSeeAll: (on: boolean) => void;
  onPause: (on: boolean) => void;
  onNotebook: () => void;
  onMenu: () => void;
}

const BULBS = 14;

/** 투표까지 남은 말을 전구로 센다. 말이 오갈 때마다 하나씩 꺼진다 */
function Garland({ left, limit }: { left: number; limit: number }) {
  // 켜진 전구의 수가 곧 남은 말의 수다. 더 많이 남은 날에는 열네 개가 다 켜져 있다가 그때부터 꺼진다
  const count = Math.min(limit, BULBS);
  const dark = count - Math.min(left, count);
  const width = count * 22;
  const sag = (x: number) => 4 + 13 * (1 - ((x - width / 2) / (width / 2)) ** 2);
  return (
    <span className="garland">
      <svg width={width} height="40" viewBox={`0 0 ${width} 40`} aria-hidden="true">
        <path d={`M0,3 Q${width / 2},31 ${width},3`} fill="none" stroke="#1c0f0a" strokeWidth="2.5" />
        {Array.from({ length: count }, (_, i) => {
          const x = 11 + i * 22;
          return (
            <g key={i} className={i < dark ? 'out' : 'lit'} transform={`translate(${x} ${sag(x)})`}>
              <rect x="-3" y="0" width="6" height="6" rx="1" fill="#1c0f0a" />
              <circle cy="12" r="7" />
            </g>
          );
        })}
      </svg>
      <span>{left > 0 ? `투표까지 ${left}마디` : '다음은 투표예요'}</span>
    </span>
  );
}

export function TopBar({ snap, when, unseenId, covered, logOpen, onLog, onSeeAll, onPause, onNotebook, onMenu }: TopBarProps) {
  const { view } = snap;
  const { alive, mafia } = headcount(view);
  const title = useTitle();
  const executed = snap.now?.type === 'died' && snap.now.cause === 'executed';
  return (
    <header className="top" inert={covered}>
      <div className="top-facts">
        <span className="sign">
          {/* 카드가 뒤집히기 전에 남은 마피아의 수가 답을 말하지 않게 한다 */}
          <span className={executed ? 'just-counted' : undefined}>
            <span className="top-left">남은 </span>
            {unseenId ? alive + 1 : alive}명 중 마피아 {mafia}명
          </span>
        </span>
        {snap.talkLeft !== null && <Garland left={snap.talkLeft} limit={view.talk.limit} />}
        {snap.scripted && (
          <span className="sign practice">
            연습<span className="top-mode"> 모드</span>
          </span>
        )}
      </div>
      <h1 ref={title} tabIndex={-1} className="plaque">
        {when}
      </h1>
      <div className="top-tools">
        {snap.canSeeAll && !(unseenId && unseenId === view.meId) && (
          <button
            type="button"
            className="top-tool switch"
            role="switch"
            aria-checked={snap.seeAll}
            onClick={() => onSeeAll(!snap.seeAll)}
          >
            <Pic name="icon/mind" />
            <span>
              속마음<span className="top-mode"> 보기</span>
            </span>
          </button>
        )}
        <button type="button" className={`top-tool ${snap.paused ? 'on' : ''}`} onClick={() => onPause(!snap.paused)}>
          <Pic name={snap.paused ? 'icon/resume' : 'icon/pause'} />
          <span>{snap.paused ? '계속하기' : '잠깐 멈춤'}</span>
        </button>
        {logOpen !== null && (
          <button
            type="button"
            className={`top-tool ${logOpen ? 'on' : ''}`}
            aria-expanded={logOpen}
            onClick={() => onLog(!logOpen)}
          >
            <Pic name="icon/log" />
            <span>기록</span>
          </button>
        )}
        <button type="button" className="top-tool" onClick={onNotebook}>
          <Pic name="icon/book" />
          <span>수첩</span>
        </button>
        <button type="button" className="top-tool" onClick={onMenu}>
          <Pic name="icon/menu" />
          <span>메뉴</span>
        </button>
      </div>
    </header>
  );
}
