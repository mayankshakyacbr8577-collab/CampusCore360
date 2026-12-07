// CampusCore360 mascot — "Cami", an original SVG robot companion.
// Pure SVG + CSS animation; no dependencies, no gradients, no filters.
// Shape/face restored from the original Cami (pre-recolor): rounded head,
// ear pods, dark visor, BIG round white eyes with dark pupils, small smile,
// blush cheeks, chest emblem, antenna + gold tip, round hands/feet.
//
// Palette (flat): head #3F8F6B / shade #2E7656 / highlight #6FBF98,
// torso #3A8260 / shade #2A6A4C, limbs #7FCBA4, visor #10201A + rim #5FB38A,
// white sclera + #14213D pupils, blush #E8B98A, mouths #F6F3EC,
// chest emblem gold #D4A85A / cream / forest check, outline #1F4D3A @40%.
// Reads on cream AND dark.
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

const EYE_X = [90, 130];
const CREAM = "#F6F3EC";
const MINT_LINE = "#B7E4C7";
const INK = "#0B0F0D";

/* ---- Eye variants (one group visible per state via CSS) ---- */

function EyeOpen({ cx }) {
  return (
    <g className="mascot-eye">
      <ellipse cx={cx} cy={79} rx={9.5} ry={11} fill="#FFFFFF" />
      <ellipse cx={cx} cy={79} rx={9.5} ry={11} fill="none" stroke="#2E7656" strokeWidth="0.8" opacity="0.35" />
      <g className="mascot-pupil">
        <ellipse cx={cx} cy={80} rx={5.4} ry={6.6} fill="#14213D" />
        <ellipse cx={cx} cy={81.4} rx={2.6} ry={3.2} fill={INK} />
        <circle cx={cx + 2.8} cy={75.5} r={2.1} fill="#ffffff" opacity="0.95" />
        <circle cx={cx - 2.4} cy={83.5} r={1.1} fill="#ffffff" opacity="0.5" />
      </g>
    </g>
  );
}

function EyeArc({ cx }) {
  return (
    <g className="mascot-eye">
      <path
        d={`M${cx - 9} 81 Q${cx} 70 ${(cx + 9).toFixed(1)} 81`}
        stroke={MINT_LINE}
        strokeWidth="5"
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
        d={`M${cx - 9.5} 75 Q${cx} 71 ${(cx + 9.5).toFixed(1)} 75`}
        stroke={MINT_LINE}
        strokeWidth="2.2"
        strokeLinecap="round"
        fill="none"
        opacity="0.9"
      />
      <ellipse cx={cx} cy={82} rx={9} ry="5.6" fill="#EAF4EE" />
      <ellipse cx={cx} cy={82.4} rx={9} ry={5.6} fill="none" stroke="#B7E4C7" strokeWidth="0.8" opacity="0.8" />
      <g className="mascot-pupil">
        <ellipse cx={cx} cy={83} rx={4.4} ry={3.2} fill="#14213D" />
        <circle cx={cx - 2} cy={80.5} r={1.6} fill="#ffffff" opacity="0.85" />
      </g>
    </g>
  );
}

function EyeWide({ cx }) {
  return (
    <g className="mascot-eye">
      <ellipse cx={cx} cy={78} rx={10.5} ry={12} fill="#FFFFFF" />
      <ellipse cx={cx} cy={78} rx={10.5} ry={12} fill="none" stroke="#2E7656" strokeWidth="0.8" opacity="0.35" />
      <g className="mascot-pupil">
        <ellipse cx={cx} cy={79} rx={6} ry={7.4} fill="#14213D" />
        <ellipse cx={cx} cy={80.4} rx={3} ry={3.8} fill={INK} />
        <circle cx={cx + 3} cy="74" r={2.4} fill="#ffffff" opacity="0.95" />
        <circle cx={cx - 2.6} cy={82.5} r={1.2} fill="#ffffff" opacity="0.5" />
      </g>
    </g>
  );
}

function EyeHeart({ cx }) {
  return (
    <g className="mascot-eye">
      <path
        d={`M${cx} 91 C${cx - 10.5} 80 ${cx - 9.5} 67 ${cx} 73.5 C${cx + 9.5} 67 ${cx + 10.5} 80 ${cx} 91 Z`}
        fill="#E8B98A"
        stroke="#D4A85A"
        strokeWidth="1.2"
      />
      <circle cx={cx - 2.5} cy={76} r="1.7" fill="#ffffff" opacity="0.9" />
    </g>
  );
}

function EyeStar({ cx }) {
  const pts = [];
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? 11.5 : 5;
    const a = (Math.PI / 5) * i - Math.PI / 2;
    pts.push(`${(cx + r * Math.cos(a)).toFixed(1)},${(80 + r * Math.sin(a)).toFixed(1)}`);
  }
  return (
    <g className="mascot-eye">
      <polygon points={pts.join(" ")} fill="#D4A85A" stroke="#B8893B" strokeWidth="1" strokeLinejoin="round" />
      <circle cx={cx - 2.5} cy={76} r="1.6" fill="#ffffff" opacity="0.9" />
    </g>
  );
}

function EyeDroopy({ cx }) {
  return (
    <g className="mascot-eye">
      <path
        d={`M${cx - 10} 71 Q${cx} 67 ${(cx + 10).toFixed(1)} 74`}
        stroke={MINT_LINE}
        strokeWidth="2.2"
        strokeLinecap="round"
        fill="none"
        opacity="0.85"
      />
      <ellipse cx={cx} cy={84} rx={9} ry={6.5} fill="#EAF4EE" opacity="0.9" />
      <g className="mascot-pupil">
        <ellipse cx={cx} cy={85} rx={4.2} ry={3.4} fill="#14213D" />
        <circle cx={cx - 1.8} cy={82.5} r={1.5} fill="#ffffff" opacity="0.8" />
      </g>
    </g>
  );
}

/* ---- Mouth variants (centered inside the visor) ---- */

const MOUTH = {
  smile: <path d="M99 101 Q110 110 121 101" stroke={CREAM} strokeWidth="3.4" strokeLinecap="round" fill="none" />,
  bigsmile: (
    <>
      <path d="M95 99 Q110 115 125 99" stroke="#7FCBA4" strokeWidth="6" strokeLinecap="round" fill="none" opacity="0.3" />
      <path d="M95 99 Q110 115 125 99" stroke={CREAM} strokeWidth="3.8" strokeLinecap="round" fill="none" />
    </>
  ),
  open: (
    <>
      <ellipse cx="110" cy="104" rx="7" ry="5.6" fill={INK} />
      <ellipse cx="110" cy="106" rx="4" ry="2.2" fill="#D4A85A" opacity="0.9" />
    </>
  ),
  oh: <ellipse cx="110" cy="102" rx="4.4" ry="5.4" fill={INK} />,
  ohbig: (
    <>
      <ellipse cx="110" cy="101" rx="6.4" ry="7.6" fill={INK} />
      <ellipse cx="110" cy="103.5" rx="3" ry="3.8" fill={INK} opacity="0.7" />
    </>
  ),
  flat: <path d="M102 104 Q110 102 118 104" stroke={CREAM} strokeWidth="3" strokeLinecap="round" fill="none" />,
  frown: <path d="M102 107 Q110 99 118 107" stroke={CREAM} strokeWidth="3.4" strokeLinecap="round" fill="none" />,
  wavy: <path d="M100 104 Q105 100 110 104 T120 104" stroke={CREAM} strokeWidth="2.8" strokeLinecap="round" fill="none" />,
  tiny: <path d="M106 105 Q110 107.5 114 105" stroke={CREAM} strokeWidth="2.6" strokeLinecap="round" fill="none" opacity="0.85" />,
};

/* ---- Emote particles (SVG shapes, no emoji) ---- */

const HEART = (
  <path d="M0 4 C-5 -2 -11 2 0 10 C11 2 5 -2 0 4 Z" fill="#E8B98A" />
);
const SPARKLE = (
  <path d="M0 -7 L1.8 -1.8 L7 0 L1.8 1.8 L0 7 L-1.8 1.8 L-7 0 L-1.8 -1.8 Z" fill="#D4A85A" />
);
const QUESTION = (
  <text x="0" y="4" textAnchor="middle" fontSize="13" fontWeight="700" fill="#B7E4C7" fontFamily="var(--font-sans)">?</text>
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
  heart: { node: HEART, x: 172, y: 30, cls: "heart" },
  sparkle: { node: SPARKLE, x: 172, y: 34, cls: "sparkle" },
  sparkles: { node: SPARKLE, x: 176, y: 28, cls: "sparkle" },
  question: { node: QUESTION, x: 170, y: 34, cls: "question" },
  exclaim: { node: EXCLAIM, x: 170, y: 34, cls: "exclaim" },
  zzz: { node: ZZZ, x: 168, y: 30, cls: "zzz" },
  sweat: { node: SWEAT, x: 168, y: 32, cls: "sweat" },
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
        height={mark ? size * 0.97 : size * 1.14}
        viewBox={mark ? "38 -8 144 136" : "0 0 220 252"}
        fill="none"
        aria-hidden="true"
        onPointerMove={animated ? onPointerMove : undefined}
        onPointerLeave={animated ? onPointerLeave : undefined}
      >

        {!mark && (
          <>
            {/* ground shadow */}
            <ellipse className="mascot-shadow" cx="110" cy="241" rx="52" ry="7.5" fill="#14213D" opacity="0.16" />

            {/* legs + feet — mint-green rounded feet */}
            <rect x="90" y="195" width="15" height="28" rx="7.5" fill="#2A6A4C" />
            <rect x="115" y="195" width="15" height="28" rx="7.5" fill="#2A6A4C" />
            <rect x="82" y="218" width="31" height="15" rx="7.5" fill="#7FCBA4" stroke="#1F4D3A" strokeWidth="0.8" strokeOpacity="0.4" />
            <rect x="107" y="218" width="31" height="15" rx="7.5" fill="#7FCBA4" stroke="#1F4D3A" strokeWidth="0.8" strokeOpacity="0.4" />
            <rect x="88" y="221" width="5" height="3" rx="1.5" fill="#3F8F6B" opacity="0.8" />
            <rect x="127" y="221" width="5" height="3" rx="1.5" fill="#3F8F6B" opacity="0.8" />

            {/* arms — forest sleeves, mint round hands (behind torso) */}
            <g className="mascot-arm mascot-arm-l">
              <rect x="46" y="146" width="14" height="34" rx="7" fill="#3A8260" transform="rotate(18 53 163)" />
              <circle cx="45" cy="181" r="8.5" fill="#7FCBA4" stroke="#1F4D3A" strokeWidth="1" strokeOpacity="0.4" />
            </g>
            <g className="mascot-arm mascot-arm-r">
              <rect x="160" y="146" width="14" height="34" rx="7" fill="#3A8260" transform="rotate(-18 167 163)" />
              <circle cx="175" cy="181" r="8.5" fill="#7FCBA4" stroke="#1F4D3A" strokeWidth="1" strokeOpacity="0.4" />
            </g>

            {/* torso + neck (breathing group) */}
            <g className="mascot-bodyg">
              <rect x="63" y="126" width="94" height="84" rx="26" fill="#3A8260" stroke="#1F4D3A" strokeWidth="1" strokeOpacity="0.4" />
              <path d="M63 152 Q63 168 77 168 L143 168 Q157 168 157 152 L157 178 Q157 210 126 210 L94 210 Q63 210 63 178 Z" fill="#2A6A4C" opacity="0.55" />
              <rect x="101" y="110" width="18" height="18" rx="7" fill="#2E7656" />
              <rect x="105" y="112" width="10" height="3" rx="1.5" fill="#7FCBA4" opacity="0.8" />
              {/* chest emblem — gold ring, cream disc, forest check */}
              <g className="mascot-core">
                <circle cx="110" cy="165" r="16" fill="#2A6A4C" opacity="0.5" />
                <circle cx="110" cy="165" r="13" fill={CREAM} stroke="#D4A85A" strokeWidth="2.4" />
                <path d="M104 162 L109.5 167.5 L117 156.5" stroke="#1F4D3A" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
              </g>
            </g>
          </>
        )}

        {/* head — ear pods, shell, visor, face, antenna (tilts as one unit) */}
        <g className="mascot-head">
          {/* ear pods — forest green with gold dots */}
          <rect x="44" y="82" width="12" height="26" rx="6" fill="#2E7656" stroke="#1F4D3A" strokeWidth="0.8" strokeOpacity="0.4" />
          <rect x="164" y="82" width="12" height="26" rx="6" fill="#2E7656" stroke="#1F4D3A" strokeWidth="0.8" strokeOpacity="0.4" />
          <circle cx="50" cy="95" r="2.6" fill="#D4A85A" />
          <circle cx="170" cy="95" r="2.6" fill="#D4A85A" />

          {/* head shell — green with underside shade + top highlight stripe */}
          <rect x="56" y="28" width="108" height="94" rx="34" fill="#3F8F6B" stroke="#1F4D3A" strokeWidth="1" strokeOpacity="0.4" />
          <path d="M70 33 Q110 20 150 33 L150 38 Q110 26 70 38 Z" fill="#6FBF98" opacity="0.6" />
          <path d="M60 112 Q110 126 160 112 L160 122 Q110 136 60 122 Z" fill="#2E7656" opacity="0.65" />
          <path d="M84 117 Q110 123 136 117" stroke="#1F4D3A" strokeWidth="1.6" strokeLinecap="round" opacity="0.3" fill="none" />

          {/* visor — the face screen; eyes + mouth live inside it */}
          <rect x="68" y="58" width="84" height="56" rx="22" fill="#10201A" />
          <rect x="68" y="58" width="84" height="56" rx="22" fill="none" stroke="#5FB38A" strokeWidth="1.5" opacity="0.5" />
          <rect x="73" y="63" width="74" height="14" rx="7" fill="#ffffff" opacity="0.07" />
          <rect x="73" y="94" width="74" height="14" rx="7" fill="#000000" opacity="0.18" />

          {/* blush cheeks inside the visor (pulse on happy states) */}
          <circle className="mascot-cheek" cx="81" cy="104" r="4.6" fill="#E8B98A" opacity="0.55" />
          <circle className="mascot-cheek" cx="139" cy="104" r="4.6" fill="#E8B98A" opacity="0.55" />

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

          {/* antenna — forest stem + gold tip with lighter dot */}
          <g className="mascot-antenna">
            <rect x="105" y="10" width="10" height="20" rx="5" fill="#2E7656" stroke="#1F4D3A" strokeWidth="0.8" strokeOpacity="0.4" />
            <path d="M106 14 h8 M106 18 h8" stroke="#7FCBA4" strokeWidth="1.4" opacity="0.7" />
            <circle cx="110" cy="8" r="9.5" fill="#D4A85A" stroke="#B8893B" strokeWidth="1" opacity="0.9" />
            <circle cx="107" cy="5" r="2.2" fill="#F1E3C2" opacity="0.9" />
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
