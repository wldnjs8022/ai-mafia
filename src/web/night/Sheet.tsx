// 아래에 깔리는 크림 종이판. 왼쪽 앞에는 말하는 사람이나 내 역할 카드가 선다.

import type { ReactNode } from 'react';
import { ROLE_NAMES } from '../../content/words.ts';
import type { Role } from '../../core/types.ts';
import { roleArt } from '../art/names.ts';
import { Puppet } from '../day/Puppet.tsx';
import { Card } from '../parts/Card.tsx';
import { useSnug } from './useSnug.ts';
import './sheet.css';

interface SheetProps {
  /** 앞에 나와 말하는 사람. art/names.ts가 돌려준 이름 */
  speaker?: string | undefined;
  /** 혼자 보내는 밤의 내 역할 */
  role?: Role | null | undefined;
  className: string;
  children: ReactNode;
}

export function Sheet({ speaker, role, className, children }: SheetProps) {
  return (
    <section className={`night-sheet ${className}`}>
      {speaker && (
        <span className="night-speaker deep" key={speaker.split('-')[0]}>
          <Puppet name={speaker} />
        </span>
      )}
      <div className="night-paper">{children}</div>
      {role && <Card pic={roleArt(role)} plate={ROLE_NAMES[role]} className="night-role" />}
    </section>
  );
}

interface WordsProps {
  /** 이 글이 바뀔 때마다 자리에 맞는 글자 크기를 다시 찾는다 */
  of: string;
  children: ReactNode;
}

/** 종이판에 적힌 글. 자리에 다 들어갈 때까지 글자를 줄인다 */
export function Words({ of, children }: WordsProps) {
  const words = useSnug(of);
  return (
    <div className="night-words" ref={words}>
      {children}
    </div>
  );
}

interface TalkProps {
  who: string;
  /** 이름 옆 쪽지에 적는 것 */
  note?: string | undefined;
  text: string;
  /** 천천히 바뀌는 밤의 글인지. 바뀔 때마다 읽어 주면 시끄럽다 */
  murmur?: boolean;
  /** 글이 바뀔 때 화면을 읽어 주는 프로그램에 알릴지. 구경하는 밤에는 nightCall이 대신 알린다 */
  live?: boolean;
}

export function Talk({ who, note, text, murmur = false, live = true }: TalkProps) {
  return (
    <div className="night-talk" aria-live={live ? 'polite' : 'off'}>
      <p className="night-who">
        <b className="plaque">{who}</b>
        {note && (
          <span className="how">
            <span className={murmur ? 'waiting' : ''}>
              {note}
              {murmur && <i aria-hidden="true" />}
            </span>
          </span>
        )}
      </p>
      <Words of={text}>
        <p className={murmur ? 'night-murmur' : 'night-say'} aria-live={murmur ? 'off' : undefined} key={text}>
          {text}
        </p>
      </Words>
    </div>
  );
}
