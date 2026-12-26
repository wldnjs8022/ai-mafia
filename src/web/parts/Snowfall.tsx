import { useEffect, useRef } from 'react';

interface SnowfallProps {
  className?: string;
  flakes: number;
  /** 눈송이의 크기 */
  size?: number;
}

const FRAME = 1000 / 12;

/** 종이를 오려 뿌린 눈. 멈춘 그림을 한 장씩 갈아 끼우듯 1초에 열두 번만 움직인다 */
export function Snowfall({ className = '', flakes, size = 1 }: SnowfallProps) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const pen = canvas?.getContext('2d');
    if (!canvas || !pen) return;
    const still = matchMedia('(prefers-reduced-motion: reduce)');
    const snow = Array.from({ length: flakes }, (_, i) => ({
      x: ((i * 397) % 1000) / 1000,
      y: ((i * 613) % 1000) / 1000,
      far: ((i * 7) % 10) / 10,
      turn: i,
    }));
    let last = 0;
    let id = 0;
    const draw = (time: number) => {
      id = requestAnimationFrame(draw);
      if (time - last < FRAME) return;
      last = time;
      const scale = Math.min(2, devicePixelRatio);
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (canvas.width !== Math.round(w * scale) || canvas.height !== Math.round(h * scale)) {
        canvas.width = Math.round(w * scale);
        canvas.height = Math.round(h * scale);
      }
      pen.setTransform(scale, 0, 0, scale, 0, 0);
      pen.clearRect(0, 0, w, h);
      for (const flake of snow) {
        const near = 0.45 + flake.far * 0.9;
        if (!still.matches) {
          flake.y += 0.012 * near;
          flake.x -= 0.004 * near;
          flake.turn += 0.12 * near;
        }
        if (flake.y > 1.03) flake.y = -0.03;
        if (flake.x < -0.03) flake.x = 1.03;
        const long = 5.4 * near * size;
        pen.save();
        pen.translate(flake.x * w, flake.y * h);
        pen.rotate(-0.95 + Math.sin(flake.turn) * 0.35);
        pen.globalAlpha = 0.5 + flake.far * 0.45;
        pen.fillStyle = '#f3efff';
        pen.beginPath();
        pen.ellipse(0, 0, long, long * 0.46, 0, 0, Math.PI * 2);
        pen.fill();
        pen.restore();
      }
    };
    id = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(id);
  }, [flakes, size]);
  return <canvas ref={ref} className={`snowfall ${className}`} aria-hidden="true" />;
}
