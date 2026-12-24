/** Original, lightweight SVG flourish for the first seconds at each estimated stop. */
export default function SantaArrivalDelivery({ x, y, scale }: { x: number; y: number; scale: number }) {
  return (
    <g className="tj-arrival-delivery" data-arrival-delivery="" transform={`translate(${x} ${y}) scale(${scale})`} aria-hidden="true" pointerEvents="none">
      <g transform="translate(27 -12)">
        <path d="M-22 3 L0 -14 L22 3 Z" fill="#9B111E" stroke="#eac66c" strokeWidth="2" strokeLinejoin="round"/>
        <path d="M-17 3 H17 V32 H-17 Z" fill="#ac5946" stroke="#eac66c" strokeWidth="1.5"/>
        <path d="M-14 10 H14 M-14 20 H14 M0 10 V20 M-7 20 V32 M8 20 V32" stroke="#713f38" strokeWidth="1.4" opacity=".7"/>
        <rect x="-9" y="-2" width="18" height="8" rx="1" fill="#392e31"/>
        <rect x="-8" y="-18" width="12" height="5" rx="1" fill="#bd6049"/>
        <rect x="-10" y="-20" width="16" height="3" rx="1" fill="#ffe4af"/>
        <g className="tj-arrival-gift tj-arrival-gift-one">
          <rect x="-7" y="-35" width="14" height="13" rx="2" fill="#cb263c" stroke="#fff0bf" strokeWidth=".6"/>
          <path d="M0 -35 V-22 M-7 -29 H7" stroke="#f2c95a" strokeWidth="2"/>
        </g>
        <g className="tj-arrival-gift tj-arrival-gift-two">
          <rect x="-6" y="-35" width="12" height="12" rx="2" fill="#217d64" stroke="#fff0bf" strokeWidth=".6"/>
          <path d="M0 -35 V-23 M-6 -29 H6" stroke="#f2c95a" strokeWidth="2"/>
        </g>
        <g className="tj-arrival-sparkle" fill="#ffe8a2">
          <path d="M-27 -16 l2 6 6 2 -6 2 -2 6 -2 -6 -6 -2 6 -2z"/>
          <path d="M29 -26 l1.5 4.5 4.5 1.5 -4.5 1.5 -1.5 4.5 -1.5 -4.5 -4.5 -1.5 4.5 -1.5z"/>
        </g>
      </g>
    </g>
  );
}
