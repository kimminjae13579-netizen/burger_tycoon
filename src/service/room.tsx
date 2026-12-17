// 매장 바탕과 카운터. 위치 기준은 layout.ts와 같은 1500 × 704.
import { ART } from '../art.tsx';
import { memo } from 'react';

export const Room = memo(function Room() {
  return (
    <svg className="roomArt" viewBox="0 0 1500 704" aria-hidden="true">
      <defs>
        <pattern id="bt-floor" width="152" height="76" patternUnits="userSpaceOnUse">
          <rect width="152" height="76" fill="var(--oak)" />
          <path fill="var(--plank)" d="M0 0H152V38H0Z" />
          <path stroke="#cca16e" opacity=".46" strokeWidth="1.4" d="M0 0H152M0 38H152M76 0V38M0 38V76" />
          <path
            stroke="#d39d65"
            opacity=".32"
            strokeWidth="2.3"
            strokeLinecap="round"
            d="M6 31h26m76-22h18M57 63h19m4 0h5M120 54h20"
          />
        </pattern>
        <pattern id="bt-tile" width="66" height="66" patternUnits="userSpaceOnUse">
          <rect width="66" height="66" fill="#fbf1d8" />
          <path fill="#c2d9ca" d="M0 0h33v33H0zM33 33h33v33H33z" />
        </pattern>
        <pattern id="bt-canopy" width="74" height="40" patternUnits="userSpaceOnUse">
          <path fill="#fff6d3" d="M0 0H37V17Q18 36 0 17Z" />
          <path fill="var(--sign)" d="M37 0H74V17Q55 36 37 17Z" />
          <path d="M0 14q18 17 37 0 19 17 37 0" fill="none" stroke="#834531" strokeWidth="4" opacity=".25" />
        </pattern>
        <pattern id="bt-front" width="19" height="68" patternUnits="userSpaceOnUse">
          <path stroke="#733d2f" opacity=".2" strokeWidth="4" d="M5 0v68" />
        </pattern>
        <linearGradient id="bt-glass" x1="0" x2="0" y1="0" y2="1">
          <stop stopColor="var(--sky)" />
          <stop offset="1" stopColor="var(--horizon)" />
        </linearGradient>
        <g id="bt-pane" stroke="#73432f" strokeWidth="5" strokeLinejoin="round">
          <rect width="213" height="91" rx="6" fill="url(#bt-glass)" />
          <g stroke="none">
            <path fill="var(--city)" d="M3 88V54h27V39h32v29h40V49h32V36h44v21h32v31z" />
            <path fill="var(--trees)" d="M3 88V71q10-30 30-8 15-15 28 7 26-13 31 13h44q0-24 26-21 18-36 48-3v29z" />
            <path fill="#fff" opacity=".43" d="M64 3h15L23 86H8zm24 0h6L38 86h-6zm87 0h27l-56 83h-27z" />
            <path
              fill="#ffdd80"
              opacity="var(--glow)"
              d="M13 59h7v8h-7zm28-13h7v8h-7zm10 0h7v8h-7zm70 9h7v8h-7zm22-12h7v8h-7zm12 0h7v8h-7z"
            />
          </g>
          <path d="M108 1V88" />
          <rect x="-6" y="84" width="225" height="12" rx="5" fill="#ffdc98" />
        </g>
        <g id="bt-light" stroke="#643e30" strokeWidth="4">
          <path d="M0 0V30" />
          <ellipse cy="55" rx="18" ry="11" fill="#ffdf6a" />
          <path d="M-33 51Q-29 25 0 25T33 51Z" fill="#e8674c" />
          <path d="M-21 43l6-7" stroke="#ffc797" strokeLinecap="round" />
        </g>
        <g id="bt-pot" stroke="#694831" strokeWidth="3.5" strokeLinejoin="round">
          <ellipse cy="4" rx="36" ry="10" fill="#885c343b" stroke="none" />
          <path fill="#d87d4b" d="M-23-37H23L17 0Q0 7-17 0Z" />
          <rect x="-26" y="-42" width="52" height="12" fill="#ffb275" rx="5" />
          <path fill="#409273" d="M0-38Q-40-36-38-75Q-10-77 0-38Q6-78 39-71Q40-39 0-38Z" />
          <path fill="#76b75d" d="M0-40Q-26-64-4-94Q22-78 0-40Z" />
          <path d="M-1-71L0-41M-22-61L0-41L24-61" stroke="#426542" fill="none" />
        </g>
      </defs>
      <rect width="1500" height="704" fill="url(#bt-floor)" />
      <path fill="url(#bt-tile)" d="M0 16H504V463H0zM0 463H264V704H0z" />
      <path d="M503 98V463H269V704" fill="none" stroke="#a3734b" strokeWidth="6" />
      <rect width="1500" height="117" fill="var(--wall)" />
      <path d="M0 75H1500V119H0" fill="var(--sign)" />
      <path d="M0 81H1500M0 112H1500" stroke="#66432e" strokeWidth="7" />
      <path d="M0 121H1500" stroke="#b2784e" strokeWidth="8" opacity=".38" />
      <use href="#bt-pane" x="509" y="4" />
      <use href="#bt-pane" x="755" y="4" />
      <use href="#bt-pane" x="1001" y="4" />
      <use href="#bt-pane" x="1247" y="4" />
      <path fill="url(#bt-canopy)" d="M481 0H1500V39H481Z" />
      <use href="#bt-light" x="617" />
      <use href="#bt-light" x="863" />
      <use href="#bt-light" x="1109" />
      <use href="#bt-light" x="1355" />
      <rect x="16" y="11" width="448" height="71" rx="10" fill="#614130" />
      <rect x="22" y="17" width="436" height="58" rx="8" fill="#254c47" stroke="#fac785" strokeWidth="3" />
      <use href="#bt-pot" x="529" y="126" />
      <use href="#bt-pot" x="1462" y="135" />
      <path d="M1462 152V685" stroke="#ba794e" strokeWidth="6" />
      <rect x="1467" y="136" width="33" height="568" fill="#b87848" />
      <path stroke="#f7b879" strokeWidth="5" strokeDasharray="60 8" d="M1475 151V682" />
      <use href="#bt-pot" x="1457" y="688" />
      <rect x="20" y="618" width="217" height="98" rx="14" fill="#408c7d" stroke="#5b4332" strokeWidth="4" />
      <rect
        x="30"
        y="628"
        width="197"
        height="81"
        rx="9"
        fill="none"
        stroke="#94cbb2"
        strokeWidth="3"
        strokeDasharray="7 5"
      />
      <path d="M119 673h21v-10h11l-21-17-21 17h10z" fill="#f6eabe" />

      {[617, 863, 1109, 1355].map((x) => (
        <path
          key={x}
          transform={`translate(${x} 53)`}
          d="M-29 0l-91 150h240L29 0Z"
          fill="#ffea8f"
          opacity="var(--beam)"
        />
      ))}
      <image href={ART + 'kitchen.svg'} x="12" y="85" width="466" height="136" />
      <path
        className="steam"
        fill="none"
        stroke="#fff8e4"
        strokeLinecap="round"
        strokeWidth="5"
        d="M56 128q-10-7-2-16t-1-18M84 126q-8-6-1-14t0-18"
      />
    </svg>
  );
});

export const Counter = memo(function Counter({ waiting }: { waiting: number }) {
  return (
    <svg className="roomArt frontDesk" viewBox="0 0 1500 704" aria-hidden="true">
      <defs>
        <g id="bt-tray" stroke="#643c2b" strokeWidth="3">
          <rect x="-39" y="-19" width="78" height="43" rx="9" fill="#fef7e5" />
          <rect x="-32" y="-13" width="64" height="30" rx="6" fill="#f2ddba" />
        </g>
      </defs>
      <g transform="translate(0 150)">
        <g stroke="#60392c" strokeWidth="4">
          <rect x="13" y="237" width="483" height="85" rx="13" fill="#cd6448" />
          <rect x="248" y="237" width="248" height="85" rx="13" fill="#349389" />
          <rect x="15" y="249" width="478" height="70" fill="url(#bt-front)" stroke="none" />
          <rect x="10" y="224" width="490" height="55" rx="12" fill="#ffe0a5" />
          <path d="M18 268h474" stroke="#d7955c" />
          <path d="M23 234h211" stroke="#fff2ce" strokeLinecap="round" strokeWidth="6" />
          <rect x="26" y="186" width="108" height="70" rx="8" fill="#f6d9ac" />
          <rect x="34" y="194" width="92" height="54" rx="5" fill="#244e47" />
          <path d="M64 256v8h37v-8" fill="#cdad81" />
        </g>
        <text x="80" y="228" fontSize="19" fontWeight="700" fill="#cef4d6" textAnchor="middle">
          대기 {waiting}명
        </text>
        <g textAnchor="middle" fontSize="22" fill="#fffbe2">
          <text x="127" y="308">
            주문 · 포장
          </text>
          <text x="373" y="308">
            픽업
          </text>
        </g>

        <use href="#bt-tray" x="310" y="243" />
        <use href="#bt-tray" x="433" y="243" />
      </g>
    </svg>
  );
});
