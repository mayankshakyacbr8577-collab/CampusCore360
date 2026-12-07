// CampusCore360 mascot — "Cami", an original SVG companion.
// Pure SVG + CSS animation; no dependencies, no gradients, no filters.
// The face lives inside the visor panel so eyes and mouth never drift.
//
// Palette: ivory body #F4F0E6 / shade #E6DFCE, forest #1F4D3A,
// visor ink #10201A with mint rim #2E5C46, mint eyes #7FE0B0,
// blush #E8B98A, gold accents #D4A85A. Reads on cream AND dark.
//
// States: idle | greeting | listening | curious | thinking | deepThinking |
//         speaking | happy | done | surprised | confused | encouraging |
//         sleepy | error | wave | heartEyes | celebrate | worried
//
// `variant="mark"` renders a head-only brand mark for icons/FAB/sidebar.

const STATE_LABEL = {
  idle: "Ready when you are",
  greeting: "Hello!",
  listening: "Listening…",
  curious: "Hmm, interesting",
  thinking: "Thinking…",
  deepThinking: "Deep in thought",
  speaking: "Answering…",
  happy: "Love that!",
  done: "All done!",
  surprised: "Wow!",
  confused: "I'm not sure…",
  encouraging: "You've got this!",
  sleepy: "Waiting patiently…",
  error: "Hmm, something went wrong",
  wave: "Hi there!",
  heartEyes: "So happy!",
  celebrate: "Yay!",
  worried: "Don't worry",
};

const EYE_X = [88, 132];
const MINT = "#7FE0B0";
const INK = "#071009";

/* ---- Eye variants (one group visible per state via CSS) ---- */

function EyeOpen({ cx }) {
  return (
    <g className="mascot-eye">
      <circle cx={cx} cy={80} r={11.5} fill={MINT} />
      <circle cx={cx} cy={80} r={11.5} fill="none" stroke="#2E5C46" strokeWidth="1" opacity="0.65" />
      <g className="mascot-pupil">
        <circle cx={cx - 3.4} cy={76.5} r={2.4} fill="#ffffff" opacity="0.95" />
        <circle cx={cx + 3.2} cy={83.5} r={1.2} fill="#ffffff" opacity="0.55" />
      </g>
    </g>
  );
}

function EyeArc({ cx }) {
  return (
    <g className="mascot-eye">
      <path
        d={`M${cx - 10} 82 Q${cx} 70 ${(cx + 10).toFixed(1)} 82`}
        stroke={MINT}
        strokeWidth="4.6"
        strokeLinecap="round"
        fill="none"
      />
    </g>
  );
}

function EyeHalf({ cx }) {
  return (
    <g className="mascot-eye">
      <path
        d={`M${cx - 10} 74 Q${cx} 70 ${(cx + 10).toFixed(1)} 74`}
        stroke={MINT}
        strokeWidth="2.4"
        strokeLinecap="round"
        fill="none"
        opacity="0.9"
      />
      <ellipse cx={cx} cy={83} rx={10} ry={6} fill={MINT} opacity="0.85" />
      <g className="mascot-pupil">
        <circle cx={cx - 3} cy={80.5} r={1.8} fill="#ffffff" opacity="0.9" />
      </g>
    </g>
  );
}

function EyeWide({ cx }) {
  return (
    <g className="mascot-eye">
      <circle cx={cx} cy={79} r={13} fill={MINT} />
      <circle cx={cx} cy={79} r={13} fill="none" stroke="#2E5C46" strokeWidth="1" opacity="0.65" />
      <g className="mascot-pupil">
        <circle cx={cx - 3.8} cy={75} r={2.8} fill="#ffffff" opacity="0.95" />
        <circle cx={cx + 3.6} cy={83} r={1.4} fill="#ffffff" opacity="0.55" />
      </g>
    </g>
  );
}

function EyeHeart({ cx }) {
  return (
    <g className="mascot-eye">
      <path
        d={`M${cx} 92 C${cx - 9} 84 ${cx - 8} 74 ${cx} 78 C${cx + 8} 74 ${cx + 9} 84 ${cx} 92 Z`}
        fill={MINT}
        transform={`translate(0,-4)`}
      />
      <circle cx={cx - 3} cy={79} r={1.8} fill="#ffffff" opacity="0.9" />
    </g>
  );
}

function EyeStar({ cx }) {
  const pts = [];
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? 11 : 4.8;
    const a = (Math.PI / 5) * i - Math.PI / 2;
    pts.push(`${(cx + r * Math.cos(a)).toFixed(1)},${(80 + r * Math.sin(a)).toFixed(1)}`);
  }
  return (
    <g className="mascot-eye">
      <polygon points={pts.join(" ")} fill={MINT} />
      <circle cx={cx - 2.5} cy={76} r={1.6} fill="#ffffff" opacity="0.9" />
    </g>
  );
}

function EyeDroopy({ cx }) {
  return (
    <g className="mascot-eye">
      <path
        d={`M${cx - 10} 72 Q${cx} 68 ${(cx + 10).toFixed(1)} 74`}
        stroke={MINT}
        strokeWidth="2.2"
        strokeLinecap="round"
        fill="none"
        opacity="0.85"
      />
      <ellipse cx={cx} cy={84} rx={9.5} ry={7} fill={MINT} opacity="0.9" />
      <g className="mascot-pupil">
        <circle cx={cx - 2.5} cy={82} r={1.7} fill="#ffffff" opacity="0.85" />
      </g>
    </g>
  );
}

/* ---- Mouth variants (centered inside the visor) ---- */

const MOUTH = {
  smile: <path d="M100 103 Q110 113 120 103" stroke={MINT} strokeWidth="3.6" strokeLinecap="round" fill="none" />,
  bigsmile: (
    <>
      <path d="M95 101 Q110 118 125 101" stroke={MINT} strokeWidth="6" strokeLinecap="round" fill="none" opacity="0.25" />
      <path d="M95 101 Q110 118 125 101" stroke={MINT} strokeWidth="3.8" strokeLinecap="round" fill="none" />
    </>
  ),
  open: (
    <>
      <ellipse cx="110" cy="106" rx="7" ry="5.6" fill={INK} />
      <ellipse cx="110" cy="108" rx="4" ry="2.2" fill="#D4A85A" opacity="0.9" />
    </>
  ),
  oh: <ellipse cx="110" cy="104" rx="4.4" ry="5.4" fill={INK} />,
  ohbig: (
    <>
      <ellipse cx="110" cy="103" rx="6.4" ry="7.6" fill={INK} />
      <ellipse cx="110" cy="105.5" rx="3" ry="3.8" fill={INK} opacity="0.7" />
    </>
  ),
  flat: <path d="M102 105 Q110 103 118 105" stroke={MINT} strokeWidth="3" strokeLinecap="round" fill="none" />,
  frown: <path d="M102 108 Q110 100 118 108" stroke={MINT} strokeWidth="3.4" strokeLinecap="round" fill="none" />,
  wavy: <path d="M100 105 Q105 101 110 105 T120 105" stroke={MINT} strokeWidth="2.8" strokeLinecap="round" fill="none" />,
  tiny: <path d="M106 106 Q110 108.5 114 106" stroke={MINT} strokeWidth="2.6" strokeLinecap="round" fill="none" opacity="0.85" />,
};

/* ---- Emote particles (SVG shapes, no emoji) ---- */

const HEART = (
  <path d="M0 4 C-5 -2 -11 2 0 10 C11 2 5 -2 0 4 Z" fill="#E8B98A" />
);
const SPARKLE = (
  <path d="M0 -7 L1.8 -1.8 L7 0 L1.8 1.8 L0 7 L-1.8 1.8 L-7 0 L-1.8 -1.8 Z" fill="#D4A85A" />
);
const QUESTION = (
  <text x="0" y="4" textAnchor="middle" fontSize="13" fontWeight="700" fill={MINT} fontFamily="var(--font-sans)">?</text>
);
const EXCLAIM = (
  <text x="0" y="4" textAnchor="middle" fontSize="13" fontWeight="700" fill="#D4A85A" fontFamily="var(--font-sans)">!</text>
);
const ZZZ = (
  <text x="0" y="4" textAnchor="middle" fontSize="11" fontWeight="700" fill="#8A958D" fontFamily="var(--font-mono)">z</text>
);
const SWEAT = (
  <path d="M0 -6 C3 -1 5 1 5 3.5 A5 5 0 0 1 -5 3.5 C-5 1 -3 -1 0 -6 Z" fill="#7FB8E8" opacity="0.95" />
);

const EMOTE = {
  heart: { node: HEART, x: 168, y: 26, cls: "heart" },
  sparkle: { node: SPARKLE, x: 168, y: 30, cls: "sparkle" },
  sparkles: { node: SPARKLE, x: 172, y: 24, cls: "sparkle" },
  question: { node: QUESTION, x: 166, y: 30, cls: "question" },
  exclaim: { node: EXCLAIM, x: 166, y: 30, cls: "exclaim" },
  zzz: { node: ZZZ, x: 164, y: 26, cls: "zzz" },
  sweat: { node: SWEAT, x: 164, y: 28, cls: "sweat" },
};

const STATE_EMOTE = {
  greeting: null,
  happy: "sparkle",
  done: "sparkles",
  heartEyes: "heart",
  celebrate: "sparkles",
  curious: "question",
  confused: "question",
  worried: "sweat",
  sleepy: "zzz",
  surprised: "exclaim",
  error: "exclaim",
};

function CampusMascot({
  state = "idle",
  size = 180,
  showCaption = true,
  animated = true,
  variant = "full",
}) {
  const mark = variant === "mark";
  const emote = STATE_EMOTE[state];
  const emoteNode = emote ? EMOTE[emote] : null;

  // Eyes subtly follow the cursor on precise pointers (reduced-motion safe).
  const onPointerMove = (e) => {
    if (!animated) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const r = e.currentTarget.getBoundingClientRect();
    const dx = ((e.clientX - r.left) / r.width - 0.5) * 5;
    const dy = ((e.clientY - r.top) / r.height - 0.5) * 4;
    e.currentTarget.style.setProperty("--ex", `${dx.toFixed(2)}px`);
    e.currentTarget.style.setProperty("--ey", `${dy.toFixed(2)}px`);
  };
  const onPointerLeave = (e) => {
    e.currentTarget.style.setProperty("--ex", "0px");
    e.currentTarget.style.setProperty("--ey", "0px");
  };

  return (
    <div
      className={`mascot mascot-${state} ${animated ? "" : "mascot-static"}`}
      role="img"
      aria-label={`Campus AI mascot — ${STATE_LABEL[state] || state}`}
    >
      <svg
        width={size}
        height={mark ? size * 1.05 : size * 1.14}
        viewBox={mark ? "34 -14 152 160" : "0 0 220 252"}
        fill="none"
        aria-hidden="true"
        onPointerMove={animated ? onPointerMove : undefined}
        onPointerLeave={animated ? onPointerLeave : undefined}
      >

        {!mark && (
          <>
            {/* ground shadow */}
            <ellipse className="mascot-shadow" cx="110" cy="243" rx="50" ry="7" fill="#14213D" opacity="0.14" />

            {/* legs + feet — ivory with green soles */}
            <rect x="92" y="212" width="13" height="20" rx="6.5" fill="#E6DFCE" />
            <rect x="115" y="212" width="13" height="20" rx="6.5" fill="#E6DFCE" />
            <rect x="82" y="228" width="32" height="15" rx="7.5" fill="#F4F0E6" stroke="#CFC8B8" strokeWidth="1" />
            <rect x="106" y="228" width="32" height="15" rx="7.5" fill="#F4F0E6" stroke="#CFC8B8" strokeWidth="1" />
            <rect x="86" y="238" width="24" height="4" rx="2" fill="#1F4D3A" opacity="0.85" />
            <rect x="110" y="238" width="24" height="4" rx="2" fill="#1F4D3A" opacity="0.85" />

            {/* arms — ivory sleeves, forest hands */}
            <g className="mascot-arm mascot-arm-l">
              <rect x="48" y="150" width="13" height="30" rx="6.5" fill="#F4F0E6" stroke="#CFC8B8" strokeWidth="1" transform="rotate(16 54 165)" />
              <circle cx="45" cy="181" r="8" fill="#1F4D3A" />
            </g>
            <g className="mascot-arm mascot-arm-r">
              <rect x="159" y="150" width="13" height="30" rx="6.5" fill="#F4F0E6" stroke="#CFC8B8" strokeWidth="1" transform="rotate(-16 166 165)" />
              <circle cx="175" cy="181" r="8" fill="#1F4D3A" />
            </g>

            {/* torso — small, rounded, ivory with gold chest core */}
            <g className="mascot-bodyg">
              <rect x="66" y="132" width="88" height="80" rx="24" fill="#F4F0E6" stroke="#CFC8B8" strokeWidth="1.2" />
              <path d="M66 148 Q66 132 82 132 L138 132 Q154 132 154 148 L154 160 Q110 172 66 160 Z" fill="#E6DFCE" opacity="0.7" />
              <rect x="100" y="118" width="20" height="16" rx="7" fill="#E6DFCE" />
              <g className="mascot-core">
                <circle cx="110" cy="166" r="15" fill="#E6DFCE" />
                <circle cx="110" cy="166" r="11" fill="#D4A85A" />
                <circle cx="110" cy="166" r="11" fill="none" stroke="#F4F0E6" strokeWidth="1.2" opacity="0.8" />
                <path d="M105 163 L109.5 167.5 L116 157" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" opacity="0.9" />
              </g>
            </g>
          </>
        )}

        {/* head — big, round, ivory shell + thin outline */}
        <g className="mascot-head">
          {/* ear pods — forest green with gold dots */}
          <rect x="42" y="74" width="13" height="30" rx="6.5" fill="#1F4D3A" />
          <rect x="165" y="74" width="13" height="30" rx="6.5" fill="#1F4D3A" />
          <circle cx="48.5" cy="88" r="2.8" fill="#D4A85A" />
          <circle cx="171.5" cy="88" r="2.8" fill="#D4A85A" />

          {/* head shell */}
          <rect x="50" y="16" width="120" height="124" rx="52" fill="#F4F0E6" stroke="#CFC8B8" strokeWidth="1.4" />
          <path d="M72 30 Q110 16 148 30" stroke="#ffffff" strokeWidth="3" strokeLinecap="round" opacity="0.5" fill="none" />
          <path d="M76 132 Q110 140 144 132" stroke="#E6DFCE" strokeWidth="3" strokeLinecap="round" opacity="0.8" fill="none" />

          {/* visor — deep ink face screen with mint rim */}
          <rect x="64" y="50" width="92" height="66" rx="26" fill="#10201A" />
          <rect x="64" y="50" width="92" height="66" rx="26" fill="none" stroke="#2E5C46" strokeWidth="1.6" opacity="0.9" />
          <rect x="70" y="56" width="80" height="10" rx="5" fill="#ffffff" opacity="0.07" />
          <rect x="70" y="98" width="80" height="12" rx="6" fill="#000000" opacity="0.18" />

          {/* blush cheeks inside the visor */}
          <circle cx="76" cy="103" r="5" fill="#E8B98A" opacity="0.45" />
          <circle cx="144" cy="103" r="5" fill="#E8B98A" opacity="0.45" />

          {/* eyes — one variant visible per state */}
          <g className="mascot-eyes mascot-eyes-open">
            {EYE_X.map((cx) => <EyeOpen key={cx} cx={cx} />)}
          </g>
          <g className="mascot-eyes mascot-eyes-arc">
            {EYE_X.map((cx) => <EyeArc key={cx} cx={cx} />)}
          </g>
          <g className="mascot-eyes mascot-eyes-half">
            {EYE_X.map((cx) => <EyeHalf key={cx} cx={cx} />)}
          </g>
          <g className="mascot-eyes mascot-eyes-wide">
            {EYE_X.map((cx) => <EyeWide key={cx} cx={cx} />)}
          </g>
          <g className="mascot-eyes mascot-eyes-heart">
            {EYE_X.map((cx) => <EyeHeart key={cx} cx={cx} />)}
          </g>
          <g className="mascot-eyes mascot-eyes-star">
            {EYE_X.map((cx) => <EyeStar key={cx} cx={cx} />)}
          </g>
          <g className="mascot-eyes mascot-eyes-droopy">
            {EYE_X.map((cx) => <EyeDroopy key={cx} cx={cx} />)}
          </g>

          {/* mouths — one variant visible per state */}
          {Object.entries(MOUTH).map(([name, node]) => (
            <g key={name} className={`mascot-mouth mascot-mouth-${name}`}>
              {node}
            </g>
          ))}

          {/* antenna — spring + gold tip */}
          <g className="mascot-antenna">
            <rect x="105" y="2" width="10" height="16" rx="5" fill="#E6DFCE" stroke="#CFC8B8" strokeWidth="0.8" />
            <path d="M106 6 h8 M106 10 h8" stroke="#1F4D3A" strokeWidth="1.3" opacity="0.6" />
            <circle cx="110" cy="-2" r="8.5" fill="#D4A85A" />
            <circle cx="110" cy="-2" r="8.5" fill="none" stroke="#B8893B" strokeWidth="1" opacity="0.6" />
            <circle cx="107.5" cy="-4.5" r="2" fill="#ffffff" opacity="0.85" />
          </g>

          {/* emote particle — floats up and fades */}
          {emoteNode && (
            <g
              key={state}
              className={`mascot-emote mascot-emote-${emoteNode.cls}`}
              transform={`translate(${emoteNode.x} ${emoteNode.y})`}
            >
              {emoteNode.node}
            </g>
          )}
        </g>
      </svg>
      {showCaption && <p className="mascot-caption">{STATE_LABEL[state] || state}</p>}
    </div>
  );
}

export default CampusMascot;
