import type { Emotion, PlayerId } from '../../core/types.ts';
import { headArt } from '../art/names.ts';
import { LatePic } from './Late.tsx';
import './badge.css';

interface BadgeProps {
  id: PlayerId;
  emotion?: Emotion | undefined;
  /** 마피아의 얼굴에는 붉은 색종이를 댄다 */
  mafia: boolean;
}

/** 색종이를 댄 얼굴. 그림이 네모로 잘려 있어서 뒤에 종이를 대고, 머리만 그 위로 튀어나오게 한다 */
export function Badge({ id, emotion, mafia }: BadgeProps) {
  return (
    <span className={`face-badge ${mafia ? 'mafia' : ''}`}>
      <LatePic name={headArt(id, emotion)} />
    </span>
  );
}
