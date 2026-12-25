import type { Emotion, PlayerId } from '../../core/types.ts';
import { headArt } from '../art/names.ts';
import { Pic } from '../parts/Pic.tsx';

/** 기록, 개표, 수첩에 나오는 작은 얼굴 */
export function Face({ id, emotion = 'calm' }: { id: PlayerId; emotion?: Emotion }) {
  return <Pic className="face-img" name={headArt(id, emotion)} />;
}
