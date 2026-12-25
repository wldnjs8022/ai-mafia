// 패 받기. 함께 하면 내 역할과 비밀 두 장이, 다 알고 구경하면 모두의 패가 차례로 뒤집힌다.

import { useEffect, useState, type MouseEvent, type ReactNode } from 'react';
import { castMember, fillNames, secretCard, secretPlace, secretTitle } from '../../content/index.ts';
import { josa, ROLE_NAMES } from '../../content/words.ts';
import { NO_NAME } from '../../core/game.ts';
import { nameIn } from '../../core/narrate.ts';
import { locksFirstNight } from '../../core/rules.ts';
import type { GameView, Role, ViewPlayer } from '../../core/types.ts';
import { CARD_BACK, placeArt, portrait, roleArt } from '../art/index.ts';
import { Card } from '../parts/Card.tsx';
import { glide, useMore } from '../parts/more.ts';
import { useTitle } from '../parts/title.ts';
import '../styles/deal.css';

interface DealProps {
  /** 함께 하면 내 눈으로 본 시야, 다 알고 구경하면 전지적 시점 */
  view: GameView;
  onDone: () => void;
}

const FIRST_FLIP = 600;

/** 카드 count장이 every밀리초마다 한 장씩 뒤집힌다. 그 뒤로는 누를 때마다 뒤집는다 */
function useFlips(count: number, every: number): [boolean[], (index: number) => void] {
  const [open, setOpen] = useState<boolean[]>(() => {
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    return Array.from({ length: count }, () => still);
  });
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const timers = Array.from({ length: count }, (_, index) =>
      setTimeout(() => setOpen((now) => now.map((one, i) => one || i === index)), FIRST_FLIP + index * every),
    );
    return () => timers.forEach(clearTimeout);
  }, [count, every]);
  return [open, (index) => setOpen((now) => now.map((one, i) => (i === index ? !one : one)))];
}

export function Deal({ view, onDone }: DealProps) {
  const me = view.players.find((player) => player.id === view.meId);
  return me ? <MyHand view={view} me={me} onDone={onDone} /> : <AllHands view={view} onDone={onDone} />;
}

// ── 함께 하기 ─────────────────────────────────────────

const DUTIES: Record<Role, string> = {
  mafia: '밤마다 한 사람을 없애요. 낮에는 시치미를 떼고, 다른 사람이 의심받게 만드세요.',
  police: '밤마다 한 사람이 마피아인지 알아내요. 정체를 밝히면 마피아가 먼저 찾아오기 쉬워요.',
  doctor: '밤마다 한 사람을 골라 마피아에게서 지켜요. 나를 지켜도 되지만, 같은 사람을 이틀 연달아 지킬 수는 없어요.',
  citizen: '밤에 하는 일은 없어요. 낮에 거짓말을 가려내고, 투표로 마피아를 내보내세요.',
};

function MyHand({ view, me, onDone }: DealProps & { me: ViewPlayer }) {
  const title = useTitle();
  const [open, flip] = useFlips(2, 900);
  const { end, more } = useMore();
  const { end: partnerEnd, more: partnerBelow } = useMore();
  const nameOf = nameIn(view);
  const role = me.role ?? 'citizen';
  const secret = me.secret!;
  const card = secretCard(secret.cardId);
  const place = secretPlace(secret);
  const fill = (text: string) => fillNames(text, secret, nameOf);
  const others = view.players.filter((player) => player.id !== me.id);
  const partners = role === 'mafia' ? others.filter((player) => player.role === 'mafia') : [];

  return (
    <main className="deal">
      <ul className="deal-others" aria-label="함께 앉은 사람들">
        {others.map((player) => (
          <li key={player.id}>
            <span className="deal-pair">
              <Card svg={CARD_BACK} />
              <Card svg={portrait(player.id)} />
            </span>
            <span className="deal-name">
              <b>{player.name}</b>
              <small>{castMember(player.id)?.job}</small>
            </span>
          </li>
        ))}
      </ul>

      <div className="deal-spread">
        <section className={`deal-tell first ${open[0] ? '' : 'wait'}`}>
          <h1 ref={title} tabIndex={-1}>
            {me.name === NO_NAME ? '나는' : `${me.name} 님은`} {ROLE_NAMES[role]}입니다
          </h1>
          <p>{DUTIES[role]}</p>
          {locksFirstNight(view.players.length) && (
            <p>첫날 밤에는 모두 방문을 걸어 잠가요. 그 밤에는 아무도 죽지 않아요.</p>
          )}
          {role === 'mafia' && partners.length === 0 && <p>동료는 없어요. 혼자 모두를 속여야 해요.</p>}
          {partners.map((partner) => (
            <div className="deal-partner" key={partner.id}>
              <Card svg={portrait(partner.id, 'smug')} />
              <p>
                <b>동료는 {partner.name}</b>
                서로 정체를 알고, 밤마다 귓속말을 나눠요. 다른 사람은 아무도 몰라요.
              </p>
              <span className="deal-partner-end" ref={partnerEnd} />
            </div>
          ))}
        </section>

        <Flip className="role" open={open[0]!} name={`역할 카드, ${ROLE_NAMES[role]}`} onFlip={() => flip(0)}>
          <Card svg={roleArt(role)} band={ROLE_NAMES[role]} />
        </Flip>
        <Flip
          className="secret"
          open={open[1]!}
          name={`비밀 카드, ${fill(card.title)}. 밤에 가는 곳은 ${place}`}
          onFlip={() => flip(1)}
        >
          <Card svg={placeArt(card.place)} band="비밀">
            <span className="deal-words">
              {fill(card.title)}
              <small>밤에 가는 곳은 {place}</small>
            </span>
          </Card>
        </Flip>

        <section className={`deal-tell ${open[1] ? '' : 'wait'}`}>
          <h2>누구에게나 비밀은 있습니다</h2>
          <div className="deal-note">
            <p>{fill(card.truth)}</p>
            <p>
              <b>숨기고 싶은 까닭</b>
              {fill(card.stake)}
            </p>
          </div>
          <p>
            역할과는 상관없어요. 이 비밀 때문에 밤에 {place}에 다녀오다 누군가의 눈에 띌 수 있어요. 의심받을 때는 카드를
            스스로 뒤집어 보일 수 있어요.
          </p>
        </section>
      </div>

      <div className="deal-go">
        {open[1] && more && <Below>{partnerBelow && '동료와 '}내 비밀 이야기가 아래에 더 있어요</Below>}
        <button type="button" className="btn yellow" onClick={onDone}>
          자리에 앉기
        </button>
      </div>
      <span className="deal-end" ref={end} />
    </main>
  );
}

/**
 * 창이 작아 아래 붙은 줄 뒤로 넘어간 것이 있다고 알리고, 누르면 한 화면 내려간다.
 * 글을 차례대로 읽어 주는 프로그램에는 필요 없는 말이다
 */
function Below({ children }: { children: ReactNode }) {
  const goDown = (event: MouseEvent) => {
    const seen = event.currentTarget.getBoundingClientRect().top;
    // 여기 걸려 반만 보이던 줄은 다음 화면에서 다시 보인다
    window.scrollBy({ top: seen - 30, behavior: glide() });
  };
  return (
    <button type="button" className="deal-below" tabIndex={-1} aria-hidden="true" onClick={goDown}>
      {children}
    </button>
  );
}

interface FlipProps {
  className: string;
  open: boolean;
  /** 앞면에 적힌 것. 화면을 읽어 주는 사람에게는 뒤집힌 뒤에만 알린다 */
  name: string;
  onFlip: () => void;
  children: ReactNode;
}

function Flip({ className, open, name, onFlip, children }: FlipProps) {
  return (
    <div className={`deal-card ${className}`}>
      <button
        type="button"
        className={`flip ${open ? '' : 'down'}`}
        aria-label={open ? name : '뒤집힌 카드. 눌러서 보기'}
        onClick={onFlip}
      >
        <span className="flip-in">
          {children}
          <Card svg={CARD_BACK} className="rear" />
        </span>
      </button>
    </div>
  );
}

// ── 다 알고 구경하기 ─────────────────────────────────────

function AllHands({ view, onDone }: DealProps) {
  const { players } = view;
  const title = useTitle();
  const [open, flip] = useFlips(players.length, 420);
  const { end, more } = useMore();
  const nameOf = nameIn(view);
  const mafia = players.filter((player) => player.role === 'mafia').map((player) => player.name);
  return (
    <main className="deal all">
      <header className="deal-head">
        <h1 ref={title} tabIndex={-1}>
          모두의 패를 먼저 봅니다
        </h1>
        <p>
          {mafia.length > 1 ? `마피아는 ${josa(mafia[0]!, '과/와')} ${mafia[1]}` : `마피아는 ${mafia[0]} 혼자`}. 남들은 아직
          모릅니다.
        </p>
      </header>
      <ul className="deal-hands">
        {players.map((player, index) => {
          const role = player.role ?? 'citizen';
          const secret = player.secret ? secretTitle(player.secret, nameOf) : '';
          return (
            <li key={player.id} className={`${role} ${open[index] ? '' : 'wait'}`}>
              <button
                type="button"
                className={`flip ${open[index] ? '' : 'down'}`}
                aria-label={open[index] ? `${player.name}의 패, ${ROLE_NAMES[role]}` : `${player.name}의 뒤집힌 패. 눌러서 보기`}
                onClick={() => flip(index)}
              >
                <span className="flip-in deal-role">
                  <Card svg={roleArt(role)} />
                  <Card svg={CARD_BACK} className="rear" />
                </span>
                <span className="flip-in deal-face">
                  <Card svg={portrait(player.id, role === 'mafia' ? 'smug' : 'calm')} band={player.name} />
                  <Card svg={CARD_BACK} className="rear" />
                </span>
              </button>
              <div className="deal-facts">
                <h2>
                  <span className="deal-plain-name">{player.name}</span>
                  <b>{ROLE_NAMES[role]}</b>
                </h2>
                <p className="deal-secret">{secret}</p>
              </div>
            </li>
          );
        })}
      </ul>
      <div className="deal-go">
        {more && <Below>아래에 패가 더 있어요</Below>}
        <button type="button" className="btn yellow" onClick={onDone}>
          구경 시작하기
        </button>
      </div>
      <span className="deal-end" ref={end} />
    </main>
  );
}
