/**
 * Colourful, flat illustration of Indian landmarks for the landing page
 * background: Qutub Minar, India Gate, Charminar, Hawa Mahal, Taj Mahal,
 * a gopuram and the Gateway of India, a back row of temple towers, the
 * Indian flag, with bunting, an elephant and an
 * auto-rickshaw. Original artwork drawn in SVG; no image files.
 *
 * Shapes overlap with "multiply" blending, so where two monuments cross
 * the colours mix, like layered paper or watercolour.
 */

const GROUND = 500;

// Onion dome sitting on a base line `b`, centred on `cx`.
function dome(cx: number, b: number, w: number, h: number) {
  const r = w / 2;
  return `M${cx - r} ${b} C${cx - r} ${b - h * 0.6} ${cx - w * 0.08} ${b - h * 0.72} ${cx} ${b - h} C${cx + w * 0.08} ${b - h * 0.72} ${cx + r} ${b - h * 0.6} ${cx + r} ${b} Z`;
}

// Arched opening (a hole when combined with evenodd fill): bottom at `y`.
function arch(x: number, y: number, w: number, h: number) {
  const r = w / 2;
  return `M${x} ${y} V${y - h + r} A${r} ${r} 0 0 1 ${x + w} ${y - h + r} V${y} Z`;
}

// North Indian (nagara) temple tower: a curved spire on a base line `b`,
// with the round amalaka stone and a small saffron pennant on top.
function shikhara(cx: number, b: number, w: number, h: number) {
  const r = w / 2;
  const top = b - h;
  return `M${cx - r} ${b} V${b - h * 0.3} C${cx - r} ${b - h * 0.75} ${cx - w * 0.18} ${top + h * 0.08} ${cx} ${top} C${cx + w * 0.18} ${top + h * 0.08} ${cx + r} ${b - h * 0.75} ${cx + r} ${b - h * 0.3} V${b} Z`;
}

// Back row of temples, peeking out between and above the monuments.
const BACK_TEMPLES = [
  { cx: 262, w: 80, h: 360, colour: "#e9a23b" },
  { cx: 465, w: 90, h: 310, colour: "#c76b98" },
  { cx: 690, w: 100, h: 340, colour: "#e07b5a" },
  { cx: 1075, w: 60, h: 250, colour: "#9a7fd1" },
  { cx: 1548, w: 90, h: 220, colour: "#d9824b" },
];

function rect(x: number, y: number, w: number, h: number) {
  return `M${x} ${y} h${w} v${h} h${-w} Z`;
}

// Bunting: triangles hanging from a gently sagging string (its own SVG,
// shown across the top of the page).
const BUNTING_COLOURS = ["#e8553e", "#f4c430", "#2bb3a3", "#d63384", "#7b5cd6", "#f39c32"];
const bunting = Array.from({ length: 33 }, (_, i) => {
  const x = 10 + i * 50;
  const t = x / 1600;
  const y = 10 + 70 * 4 * t * (1 - t); // parabola: lowest in the middle
  return { x, y, colour: BUNTING_COLOURS[i % BUNTING_COLOURS.length] };
});

export function IndiaSkyline({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 110 1600 410"
      preserveAspectRatio="xMidYMax slice"
      className={className}
      aria-hidden="true"
    >
      {/* Sun */}
      <circle cx="1240" cy="200" r="60" fill="#f6b73c" opacity="0.35" />

      {/* Back row of temples, softer so the front monuments stand out */}
      <g opacity="0.55">
        {BACK_TEMPLES.map(({ cx, w, h, colour }) => (
          <g key={cx}>
            <path d={shikhara(cx, GROUND, w, h)} fill={colour} />
            <ellipse cx={cx} cy={GROUND - h} rx={w * 0.16} ry="5" fill={colour} />
            <path d={`M${cx} ${GROUND - h - 4} V${GROUND - h - 30}`} stroke="#5b4636" strokeWidth="2" />
            <path d={`M${cx} ${GROUND - h - 30} L${cx + 18} ${GROUND - h - 24} L${cx} ${GROUND - h - 18} Z`} fill="#ff9933" />
          </g>
        ))}
      </g>

      <g style={{ mixBlendMode: "multiply" }} opacity="0.9">
        {/* Qutub Minar */}
        <path d={`M60 ${GROUND} L74 150 L96 150 L110 ${GROUND} Z`} fill="#e8553e" />
        {[230, 310, 390].map((y) => (
          <rect key={y} x={60 + (y - 150) * 0.03} y={y} width={50 - (y - 150) * 0.06 + 6} height="8" fill="#b83a26" />
        ))}

        {/* India Gate */}
        <path
          fillRule="evenodd"
          d={`${rect(150, 262, 170, GROUND - 262)} ${arch(205, GROUND, 60, 150)}`}
          fill="#f39c32"
        />
        <path d={`${rect(140, 236, 190, 28)} ${rect(200, 214, 70, 24)}`} fill="#e07b1a" />
        <path d={dome(235, 214, 46, 30)} fill="#e07b1a" />

        {/* Charminar */}
        <path
          fillRule="evenodd"
          d={`${rect(390, 300, 150, GROUND - 300)} ${arch(430, GROUND, 70, 130)}`}
          fill="#d63384"
        />
        <path d={`${rect(372, 170, 22, GROUND - 170)} ${rect(536, 170, 22, GROUND - 170)} ${rect(386, 280, 158, 22)}`} fill="#b5236c" />
        <path d={`${dome(383, 170, 30, 36)} ${dome(547, 170, 30, 36)}`} fill="#b5236c" />

        {/* Hawa Mahal: stepped facade full of small windows */}
        <path
          fillRule="evenodd"
          d={[
            `M585 ${GROUND} V330 H610 V290 H635 V250 H660 V215 H705 V250 H730 V290 H755 V330 H780 V${GROUND} Z`,
            ...[340, 380, 420, 460].flatMap((y) =>
              [600, 630, 660, 690, 720, 750].map((x) => arch(x, y + 22, 14, 24)),
            ),
            ...[262, 300].flatMap((y) => [645, 675, 705].map((x) => arch(x, y + 22, 14, 24))),
          ].join(" ")}
          fill="#ff6fa3"
        />
        {[622, 647, 672, 697, 722, 747].map((x, i) => (
          <path key={x} d={dome(x, [330, 290, 250, 250, 290, 330][i], 22, 18)} fill="#e0457f" />
        ))}

        {/* Taj Mahal (centre, largest) */}
        <path d={rect(790, 470, 340, 30)} fill="#5d43b8" />
        <path
          fillRule="evenodd"
          d={`${rect(870, 330, 180, 140)} ${arch(925, 470, 70, 120)}`}
          fill="#7b5cd6"
        />
        <path d={rect(915, 300, 90, 32)} fill="#7b5cd6" />
        <path d={dome(960, 302, 120, 150)} fill="#7b5cd6" />
        <path d="M960 152 V128" stroke="#5d43b8" strokeWidth="4" />
        <path d={`${dome(890, 332, 36, 34)} ${dome(1030, 332, 36, 34)}`} fill="#5d43b8" />
        <path d={`${rect(806, 250, 14, 220)} ${rect(1100, 250, 14, 220)}`} fill="#9b82e8" />
        <path d={`${dome(813, 250, 24, 26)} ${dome(1107, 250, 24, 26)}`} fill="#5d43b8" />

        {/* Gopuram (South Indian temple tower) */}
        <path
          d={`M1150 ${GROUND} L1160 400 L1166 400 L1172 330 L1178 330 L1184 265 L1190 265 L1196 205 H1254 L1260 265 L1266 265 L1272 330 L1278 330 L1284 400 L1290 400 L1300 ${GROUND} Z`}
          fill="#f4c430"
        />
        <path d={`M1190 205 Q1225 165 1260 205 Z`} fill="#e0a800" />
        <path d={arch(1205, GROUND, 40, 70)} fill="#b8860b" />

        {/* Gateway of India */}
        <path
          fillRule="evenodd"
          d={`${rect(1320, 330, 170, GROUND - 330)} ${arch(1380, GROUND, 50, 110)} ${arch(1336, 470, 26, 60)} ${arch(1448, 470, 26, 60)}`}
          fill="#2bb3a3"
        />
        <path d={`${rect(1318, 270, 26, 62)} ${rect(1466, 270, 26, 62)} ${rect(1376, 300, 58, 32)}`} fill="#1d8f82" />
        <path d={`${dome(1331, 270, 26, 26)} ${dome(1479, 270, 26, 26)} ${dome(1405, 300, 44, 36)}`} fill="#1d8f82" />
      </g>

      {/* Indian flag on a flagpole, above the Gateway of India */}
      <g>
        <path d={`M1306 ${GROUND} V160`} stroke="#5b4636" strokeWidth="5" />
        <circle cx="1306" cy="157" r="5" fill="#b8860b" />
        <path d={rect(1308, 165, 96, 21)} fill="#ff9933" />
        <path d={rect(1308, 186, 96, 22)} fill="#ffffff" />
        <path d={rect(1308, 208, 96, 21)} fill="#138808" />
        <circle cx="1356" cy="197" r="8.5" fill="none" stroke="#000080" strokeWidth="1.5" />
        {Array.from({ length: 12 }, (_, i) => (
          <path
            key={i}
            d="M1356 188.5 V205.5"
            stroke="#000080"
            strokeWidth="0.8"
            transform={`rotate(${i * 15} 1356 197)`}
          />
        ))}
        <circle cx="1356" cy="197" r="1.6" fill="#000080" />
      </g>

      {/* Palm trees at the edges */}
      {[
        { x: 20, h: 230, flip: 1 },
        { x: 1560, h: 260, flip: -1 },
        { x: 1515, h: 190, flip: -1 },
      ].map(({ x, h, flip }) => (
        <g key={x}>
          <path
            d={`M${x} ${GROUND} Q${x + 18 * flip} ${GROUND - h / 2} ${x + 6 * flip} ${GROUND - h}`}
            stroke="#8b5e3c"
            strokeWidth="8"
            fill="none"
          />
          {[-60, -20, 20, 60, 100, 140].map((angle) => (
            <ellipse
              key={angle}
              cx={x + 6 * flip}
              cy={GROUND - h}
              rx="46"
              ry="10"
              fill="#3a9d4f"
              opacity="0.85"
              transform={`rotate(${angle} ${x + 6 * flip} ${GROUND - h}) translate(34 0)`}
            />
          ))}
        </g>
      ))}

      {/* Ground */}
      <path d={rect(0, GROUND, 1600, 20)} fill="#c9a97a" />

      {/* Elephant with a festive blanket */}
      <g transform="translate(250 420)">
        <ellipse cx="40" cy="30" rx="48" ry="32" fill="#8d8f9e" />
        <circle cx="88" cy="18" r="24" fill="#8d8f9e" />
        <path d="M104 26 Q116 60 100 78" stroke="#8d8f9e" strokeWidth="12" fill="none" strokeLinecap="round" />
        <ellipse cx="76" cy="20" rx="14" ry="20" fill="#7a7c8b" />
        <circle cx="94" cy="12" r="3" fill="#2d2d2d" />
        {[8, 30, 54, 72].map((x) => (
          <rect key={x} x={x} y="48" width="14" height="32" rx="4" fill="#8d8f9e" />
        ))}
        <path d="M18 4 H62 L58 38 H22 Z" fill="#e8553e" />
        <path d="M22 38 H58" stroke="#f4c430" strokeWidth="4" />
      </g>

      {/* Auto-rickshaw */}
      <g transform="translate(1180 440)">
        <path d="M10 46 V20 Q12 2 40 2 H78 Q94 2 96 20 V46 Z" fill="#2f8f3a" />
        <path d="M10 46 V30 H96 V46 Z" fill="#f4c430" />
        <path d="M60 10 H88 V28 H60 Z" fill="#cfe8f3" opacity="0.8" />
        <circle cx="24" cy="50" r="10" fill="#2d2d2d" />
        <circle cx="84" cy="50" r="10" fill="#2d2d2d" />
        <circle cx="24" cy="50" r="4" fill="#bbb" />
        <circle cx="84" cy="50" r="4" fill="#bbb" />
      </g>
    </svg>
  );
}

export function IndiaBunting({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 1600 120"
      preserveAspectRatio="xMidYMin slice"
      className={className}
      aria-hidden="true"
    >
      <path d="M0 10 Q800 150 1600 10" fill="none" stroke="#5b4636" strokeWidth="2" opacity="0.6" />
      {bunting.map(({ x, y, colour }) => (
        <path key={x} d={`M${x - 14} ${y} L${x + 14} ${y} L${x} ${y + 30} Z`} fill={colour} opacity="0.85" />
      ))}
    </svg>
  );
}
