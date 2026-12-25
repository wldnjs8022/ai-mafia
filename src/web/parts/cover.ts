import { pictureUrl } from '../art/pictures.ts';
import { picturesReady } from './ready.ts';

/** 처음 화면을 거의 다 채우는 제목과 산장 */
const COVER = ['ui/logo', matchMedia('(max-aspect-ratio: 1/1)').matches ? 'bg/title-tall' : 'bg/title'];

/** 그 둘이 왔는지. 마흔 조각이 넘는 글꼴은 그림보다 먼저 줄을 서서, 함께 받으면 느린 망에서 처음 화면이 몇 초 더 비어 있다 */
export const coverReady = picturesReady(
  COVER.map((name) => Object.assign(new Image(), { src: pictureUrl(name) })),
  9000,
);
