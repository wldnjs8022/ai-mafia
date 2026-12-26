import type { ReactNode } from 'react';
import type { Role } from '../../core/types.ts';

/** 옷 색은 역할의 색이고 모자와 얼굴은 역할 카드의 그림을 따른다. 색을 가리지 못해도 누구인지 알 수 있다 */
const LOOKS: Record<Role, { coat: string; face: string; rest: ReactNode }> = {
  mafia: {
    coat: '#a01f22',
    face: '#3b2527',
    rest: (
      <>
        <path fill="#231a1e" d="m14 33 10 13 10-13c4 1 6 2 7 4L24 62 7 37c1-2 3-3 7-4Z" />
        <path fill="none" stroke="#f3dcc3" strokeWidth="1.3" strokeLinecap="round" d="M20 23.5c2.6 1.7 5.8 1.4 8-.5" />
        <path fill="#231a1e" d="M13.5 15c0-9 2-13 6-11.5 3 1.1 6 1.1 9 0C32.5 2 34.5 6 34.5 15Z" />
        <path fill="#a01f22" d="M13.5 11h21v4h-21Z" />
        <path fill="#231a1e" d="M3 16.5c8-3.5 34-3.5 42 0-6 5-36 5-42 0Z" />
      </>
    ),
  },
  police: {
    coat: '#2f4a72',
    face: '#f0c9a0',
    rest: (
      <>
        <path fill="#fbeedb" d="m17 32 7 9 7-9c-4-1.5-10-1.5-14 0Z" />
        <path fill="#1d2c45" d="m22 36 2-2 2 2-.5 8L24 47l-1.5-3Z" />
        <path fill="#22344f" d="M12 15C10 6 17 3 24 3s14 3 12.5 11l6 3.5c-4 2.5-8 2-12 1C24 17 17 17.5 12 19Z" />
        <circle cx="24" cy="10" r="2.7" fill="#e8b84f" />
      </>
    ),
  },
  doctor: {
    coat: '#3d6348',
    face: '#f0c9a0',
    rest: (
      <>
        <path fill="#fbf3e6" d="M5 64V46c0-8 5-12.5 12-14l4 32ZM43 64V46c0-8-5-12.5-12-14l-4 32Z" />
        <path fill="#fbf3e6" d="M15 22c5-1.5 13-1.5 18 0v4c-3 6-15 6-18 0Z" />
        <path fill="#cfc8c2" d="M12.5 18C11 8 16.5 4.5 24 4.5S37 8 35.5 18c-2-4-4.5-5.5-11.5-5.5S14.5 14 12.5 18Z" />
        <circle cx="24" cy="10" r="4" fill="#f7e7b0" stroke="#8b6a34" strokeWidth="1.4" />
      </>
    ),
  },
  citizen: {
    coat: '#7d5236',
    face: '#f0c9a0',
    rest: (
      <>
        <path fill="#f1dfc4" d="M12 31c7 4 17 4 24 0l1 6c-3 2-6 3-9 3.5l1 13h-6l-1-13c-4 0-8-1.5-11-3.5Z" />
        <path fill="#dc9d30" d="M13 16C13 7.5 17.5 5 24 5s11 2.5 11 11Z" />
        <path fill="#f6e6d3" stroke="#b98a6a" strokeWidth=".8" d="M11.5 13.5h25v5.5h-25Z" />
        <circle cx="24" cy="4" r="3.6" fill="#f6e6d3" stroke="#b98a6a" strokeWidth=".8" />
      </>
    ),
  },
};

/** 종이를 오려 만든 작은 사람 하나 */
function Doll({ role }: { role: Role }) {
  const { coat, face, rest } = LOOKS[role];
  return (
    <svg className="rules-doll" viewBox="0 0 48 64" aria-hidden="true">
      <path fill="#fbeedb" d="M24 9c-8 0-13 5-13 12 0 4 1.5 7 4 9C7 32 3 37 3 45v19h42V45c0-8-4-13-12-15 2.5-2 4-5 4-9 0-7-5-12-13-12Z" />
      <path fill={coat} d="M5 64V46c0-10 7-15 19-15s19 5 19 15v18Z" />
      <circle cx="24" cy="21" r="10.5" fill={face} />
      {role !== 'mafia' && (
        <g fill="#3a211b">
          <circle cx="20" cy="21" r="1.4" />
          <circle cx="28" cy="21" r="1.4" />
        </g>
      )}
      {rest}
    </svg>
  );
}

/** 여럿을 겹쳐 세운다 */
export function Dolls({ roles }: { roles: readonly Role[] }) {
  return (
    <span className="rules-dolls">
      {roles.map((role, i) => (
        <Doll key={i} role={role} />
      ))}
    </span>
  );
}
