import { pictureUrl } from '../art/pictures.ts';

interface BackdropProps {
  /** 가로로 넓은 화면의 그림 */
  wide: string;
  /** 세로로 긴 화면의 그림. 없으면 넓은 그림을 잘라 쓴다 */
  tall?: string;
  className?: string;
}

/** 화면을 덮는 배경 그림 한 장 */
export function Backdrop({ wide, tall, className = '' }: BackdropProps) {
  return (
    <picture className={`backdrop ${className}`} aria-hidden="true">
      {tall && <source media="(max-aspect-ratio: 1/1)" srcSet={pictureUrl(tall)} />}
      <img src={pictureUrl(wide)} alt="" draggable={false} />
    </picture>
  );
}
