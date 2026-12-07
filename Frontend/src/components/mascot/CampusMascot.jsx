// CampusCore360 mascot — "Cami", an original SVG robot companion.
// Pure SVG + CSS animation; no dependencies. States are driven entirely by
// the `state` prop. The face lives inside the visor panel so eyes and mouth
// can never drift out of alignment.
//
// States: idle | greeting | listening | curious | thinking | deepThinking |
//         speaking | happy | done | surprised | confused | encouraging |
//         sleepy | error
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
};

const EYE_X = [90, 130];

/* ---- Eye variants (exactly one group visible per state via CSS) ---- */

function EyeOpen({ cx }) {
  return (
    <g className="mascot-eye">
      <ellipse cx={cx} cy={79} rx={9} ry={10.5} fill="#f8fafc" />
      <ellipse cx={cx} cy={79} rx={9} ry={10.5} fill="none" stroke="#c7d2fe" strokeWidth="1" opacity="0.7" />
      <g className="mascot-pupil">
        <ellipse cx={cx} cy={80} rx={5.2} ry={6.4} fill="url(#mascot-iris)" />
        <ellipse cx={cx} cy={81.2} rx={2.7} ry={3.3} fill="#0b0826" />
        <circle cx={cx - 2.6} cy={77} r={2} fill="#ffffff" opacity="0.95" />
        <circle cx={cx + 2.4} cy={83} r={1} fill="#ffffff" opacity="0.5" />
      </g>
    </g>
  );
}

function EyeArc({ cx }) {
  return (
    <g className="mascot-eye">
      <path
        d={`M${cx - 8.5} 81 Q${cx} 71 ${(cx + 8.5).toFixed(1)} 81`}
        stroke="#818cf8"
        strokeWidth="7"
        strokeLinecap="round"
        fill="none"
        opacity="0.22"
      />
      <path
        d={`M${cx - 8.5} 81 Q${cx} 71 ${(cx + 8.5).toFixed(1)} 81`}
        stroke="#e0e7ff"
        strokeWidth="3.4"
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
        d={`M${cx - 9} 76 Q${cx} 72.5 ${(cx + 9).toFixed(1)} 76`}
        stroke="var(--muted)"
        strokeWidth="2"
        strokeLinecap="round"
        fill="none"
        opacity="0.85"
      />
      <ellipse cx={cx} cy={81} rx={8.5} ry={5} fill="#e2e8f0" />
      <ellipse cx={cx} cy={81.5} rx={8.5} ry={5} fill="none" stroke="#cbd5e1" strokeWidth="0.8" opacity="0.8" />
      <g className="mascot-pupil">
        <ellipse cx={cx} cy={82} rx={4.2} ry={3} fill="url(#mascot-iris)" />
        <ellipse cx={cx} cy={82.6} rx={2.1} ry={1.5} fill="#0b0826" />
      </g>
    </g>
  );
}

function EyeWide({ cx }) {
  return (
    <g className="mascot-eye">
      <ellipse cx={cx} cy={79} rx={10} ry={11.5} fill="#f8fafc" />
      <ellipse cx={cx} cy={79} rx={10} ry={11.5} fill="none" stroke="#c7d2fe" strokeWidth="1" opacity="0.7" />
      <g className="mascot-pupil">
        <ellipse cx={cx} cy={80} rx={5.8} ry={7.2} fill="url(#mascot-iris)" />
        <ellipse cx={cx} cy={81.4} rx={3} ry={3.7} fill="#0b0826" />
        <circle cx={cx - 2.8} cy={76.5} r={2.3} fill="#ffffff" opacity="0.95" />
        <circle cx={cx + 2.6} cy={83.5} r={1.1} fill="#ffffff" opacity="0.5" />
      </g>
    </g>
  );
}

/* ---- Mouth variants (all centered on cx=110 inside the visor) ---- */

const MOUTH = {
  smile: (
    <path d="M99 101 Q110 110 121 101" stroke="#f8fafc" strokeWidth="3.4" strokeLinecap="round" fill="none" />
  ),
  bigsmile: (
    <>
      <path d="M95 99 Q110 115 125 99" stroke="#818cf8" strokeWidth="7" strokeLinecap="round" fill="none" opacity="0.2" />
      <path d="M95 99 Q110 115 125 99" stroke="#f8fafc" strokeWidth="4" strokeLinecap="round" fill="none" />
    </>
  ),
  open: (
    <>
      <ellipse cx="110" cy="104" rx="7.5" ry="6" fill="#1e1b4b" />
      <ellipse cx="110" cy="106.5" rx="4.2" ry="2.4" fill="#f472b6" opacity="0.9" />
    </>
  ),
  oh: <ellipse cx="110" cy="102" rx="4.5" ry="5.5" fill="#1e1b4b" />,
  ohbig: (
    <>
      <ellipse cx="110" cy="101" rx="6.5" ry="8" fill="#1e1b4b" />
      <ellipse cx="110" cy="103.5" rx="3.2" ry="4" fill="#4338ca" opacity="0.7" />
    </>
  ),
  flat: <path d="M101 103 Q110 101 119 103" stroke="#f8fafc" strokeWidth="3" strokeLinecap="round" fill="none" />,
  frown: <path d="M101 106 Q110 98 119 106" stroke="#f8fafc" strokeWidth="3.4" strokeLinecap="round" fill="none" />,
  wavy: <path d="M99 103 Q104 99 109 103 T119 103" stroke="#f8fafc" strokeWidth="2.8" strokeLinecap="round" fill="none" />,
  tiny: <path d="M105 104 Q110 106.5 115 104" stroke="#f8fafc" strokeWidth="2.6" strokeLinecap="round" fill="none" opacity="0.85" />,
};

function CampusMascot({
  state = "idle",
  size = 180,
  showCaption = true,
  animated = true,
  variant = "full",
}) {
  const mark = variant === "mark";
  return (
    <div
      className={`mascot mascot-${state} ${animated ? "" : "mascot-static"}`}
      role="img"
      aria-label={`Campus AI mascot — ${STATE_LABEL[state] || state}`}
    >
      <svg
        width={size}
        height={mark ? size * 1.03 : size * 1.14}
        viewBox={mark ? "36 -10 148 152" : "0 0 220 252"}
        fill="none"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="mascot-body" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#8b96f8" />
            <stop offset="35%" stopColor="#6366f1" />
            <stop offset="100%" stopColor="#3730a3" />
          </linearGradient>
          <linearGradient id="mascot-head" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#a5b4fc" />
            <stop offset="45%" stopColor="#818cf8" />
            <stop offset="100%" stopColor="#4f46e5" />
          </linearGradient>
          <linearGradient id="mascot-visor" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#2e2a63" />
            <stop offset="55%" stopColor="#1a1747" />
            <stop offset="100%" stopColor="#0b0826" />
          </linearGradient>
          <linearGradient id="mascot-limb" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#6d78f0" />
            <stop offset="100%" stopColor="#4338ca" />
          </linearGradient>
          <radialGradient id="mascot-iris" cx="0.5" cy="0.4" r="0.75">
            <stop offset="0%" stopColor="#a5b4fc" />
            <stop offset="55%" stopColor="#6366f1" />
            <stop offset="100%" stopColor="#3730a3" />
          </radialGradient>
          <radialGradient id="mascot-core" cx="0.5" cy="0.38" r="0.75">
            <stop offset="0%" stopColor="#cffafe" />
            <stop offset="55%" stopColor="#22d3ee" />
            <stop offset="100%" stopColor="#0e7490" />
          </radialGradient>
          <radialGradient id="mascot-tip" cx="0.5" cy="0.35" r="0.8">
            <stop offset="0%" stopColor="#fef3c7" />
            <stop offset="55%" stopColor="#fbbf24" />
            <stop offset="100%" stopColor="#d97706" />
          </radialGradient>
          <linearGradient id="mascot-glare" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.5" />
            <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
          </linearGradient>
        </defs>

        {!mark && (
          <>
            {/* ground shadow */}
            <ellipse className="mascot-shadow" cx="110" cy="241" rx="52" ry="7.5" fill="#0f172a" opacity="0.16" />

            {/* legs + feet */}
            <rect x="90" y="195" width="15" height="28" rx="7.5" fill="url(#mascot-limb)" />
            <rect x="115" y="195" width="15" height="28" rx="7.5" fill="url(#mascot-limb)" />
            <rect x="82" y="218" width="31" height="15" rx="7.5" fill="#2f2a72" />
            <rect x="107" y="218" width="31" height="15" rx="7.5" fill="#2f2a72" />
            <rect x="88" y="221" width="5" height="3" rx="1.5" fill="#818cf8" opacity="0.7" />
            <rect x="127" y="221" width="5" height="3" rx="1.5" fill="#818cf8" opacity="0.7" />

            {/* arms — drawn before the torso so shoulders sit behind it */}
            <g className="mascot-arm mascot-arm-l">
              <rect x="46" y="146" width="14" height="34" rx="7" fill="url(#mascot-limb)" transform="rotate(18 53 163)" />
              <circle cx="45" cy="181" r="8.5" fill="#818cf8" />
              <circle cx="45" cy="181" r="8.5" fill="none" stroke="#4f46e5" strokeWidth="1.4" opacity="0.6" />
            </g>
            <g className="mascot-arm mascot-arm-r">
              <rect x="160" y="146" width="14" height="34" rx="7" fill="url(#mascot-limb)" transform="rotate(-18 167 163)" />
              <circle cx="175" cy="181" r="8.5" fill="#818cf8" />
              <circle cx="175" cy="181" r="8.5" fill="none" stroke="#4f46e5" strokeWidth="1.4" opacity="0.6" />
            </g>

            {/* torso + neck (breathing group) */}
            <g className="mascot-bodyg">
              <rect x="63" y="126" width="94" height="84" rx="26" fill="url(#mascot-body)" />
              <rect x="63" y="126" width="94" height="84" rx="26" fill="#312e81" opacity="0.16" />
              <path d="M63 140 Q63 126 77 126 L143 126 Q157 126 157 140" stroke="#ffffff" strokeWidth="2.5" strokeLinecap="round" opacity="0.18" fill="none" />
              <path d="M76 152 H144 M76 178 H144" stroke="#312e81" strokeWidth="2" opacity="0.3" strokeLinecap="round" />
              <g className="mascot-core">
                <circle cx="110" cy="165" r="17" fill="#1e1b4b" opacity="0.55" />
                <circle cx="110" cy="165" r="12.5" fill="url(#mascot-core)" />
                <circle cx="110" cy="165" r="12.5" fill="none" stroke="#a5f3fc" strokeWidth="1.4" opacity="0.75" />
                <path d="M104 162 L109.5 167.5 L117 156.5" stroke="#ffffff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" opacity="0.9" />
              </g>
              <rect x="101" y="110" width="18" height="18" rx="7" fill="#4338ca" />
              <rect x="105" y="112" width="10" height="3" rx="1.5" fill="#818cf8" opacity="0.8" />
            </g>
          </>
        )}

        {/* head — ears, shell, visor, face, antenna (tilts as one unit) */}
        <g className="mascot-head">
          {/* ear pods */}
          <rect x="44" y="82" width="12" height="26" rx="6" fill="url(#mascot-limb)" />
          <rect x="164" y="82" width="12" height="26" rx="6" fill="url(#mascot-limb)" />
          <circle cx="50" cy="95" r="2.6" fill="#22d3ee" opacity="0.9" />
          <circle cx="170" cy="95" r="2.6" fill="#22d3ee" opacity="0.9" />

          {/* head shell */}
          <rect x="56" y="28" width="108" height="94" rx="34" fill="url(#mascot-head)" />
          <path d="M72 37 Q110 21 148 37" stroke="#ffffff" strokeWidth="3" strokeLinecap="round" opacity="0.38" fill="none" />
          <rect x="56" y="28" width="108" height="94" rx="34" fill="#ffffff" opacity="0.05" />
          <path d="M84 117 Q110 123 136 117" stroke="#312e81" strokeWidth="2" strokeLinecap="round" opacity="0.28" fill="none" />

          {/* visor — the face screen; eyes + mouth live inside it */}
          <rect x="68" y="58" width="84" height="56" rx="22" fill="url(#mascot-visor)" />
          <rect x="72" y="62" width="76" height="24" rx="14" fill="url(#mascot-glare)" opacity="0.5" />
          <rect x="72" y="94" width="76" height="18" rx="11" fill="#000000" opacity="0.1" />
          <rect x="68" y="58" width="84" height="56" rx="22" fill="none" stroke="#6366f1" strokeWidth="1.5" opacity="0.55" />

          {/* subtle cheek warmth inside the visor */}
          <circle cx="81" cy="108" r="3.4" fill="#f9a8d4" opacity="0.35" />
          <circle cx="139" cy="108" r="3.4" fill="#f9a8d4" opacity="0.35" />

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

          {/* mouths — one variant visible per state */}
          {Object.entries(MOUTH).map(([name, node]) => (
            <g key={name} className={`mascot-mouth mascot-mouth-${name}`}>
              {node}
            </g>
          ))}

          {/* antenna — spring + glowing tip */}
          <g className="mascot-antenna">
            <rect x="105" y="10" width="10" height="20" rx="5" fill="url(#mascot-limb)" />
            <path d="M106 14 h8 M106 18 h8" stroke="#818cf8" strokeWidth="1.4" opacity="0.7" />
            <circle cx="110" cy="8" r="9.5" fill="url(#mascot-tip)" />
            <circle className="mascot-tip-glow" cx="110" cy="8" r="13" fill="#fbbf24" opacity="0.25" />
            <circle cx="107" cy="5" r="2.2" fill="#ffffff" opacity="0.8" />
          </g>
        </g>
      </svg>
      {showCaption && <p className="mascot-caption">{STATE_LABEL[state] || state}</p>}
    </div>
  );
}

export default CampusMascot;
