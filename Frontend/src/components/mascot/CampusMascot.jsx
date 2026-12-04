// CampusCore360 mascot — "Cami", an original SVG robot companion.
// Pure SVG + CSS animation; no dependencies. States are driven entirely by
// the `state` prop (idle | listening | thinking | speaking | done | error).

const STATE_LABEL = {
  idle: "Ready when you are",
  listening: "Listening…",
  thinking: "Thinking…",
  speaking: "Answering…",
  done: "All done!",
  error: "Hmm, something went wrong",
};

function Eye({ cx }) {
  return (
    <g className="mascot-eye">
      {/* sclera */}
      <ellipse cx={cx} cy={96} rx={10.5} ry={12.5} fill="#ffffff" />
      {/* iris ring for depth */}
      <ellipse className="mascot-pupil" cx={cx} cy={98} rx={6} ry={7.2} fill="#1e293b" />
      <ellipse cx={cx} cy={98} rx={3} ry={3.6} fill="#4f46e5" opacity="0.85" />
      <circle cx={cx - 2} cy={95} r={2} fill="#ffffff" opacity="0.95" />
      <circle cx={cx + 2.4} cy={101} r={1} fill="#ffffff" opacity="0.5" />
    </g>
  );
}

function CampusMascot({ state = "idle", size = 180, showCaption = true, animated = true }) {
  return (
    <div
      className={`mascot mascot-${state} ${animated ? "" : "mascot-static"}`}
      role="img"
      aria-label={`Campus AI mascot — ${STATE_LABEL[state] || state}`}
    >
      <svg
        width={size}
        height={size * 1.14}
        viewBox="0 0 220 250"
        fill="none"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="mascot-body" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#818cf8" />
            <stop offset="35%" stopColor="#6366f1" />
            <stop offset="100%" stopColor="#3730a3" />
          </linearGradient>
          <linearGradient id="mascot-head" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#a5b4fc" />
            <stop offset="45%" stopColor="#818cf8" />
            <stop offset="100%" stopColor="#4f46e5" />
          </linearGradient>
          <linearGradient id="mascot-visor" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#312e81" />
            <stop offset="55%" stopColor="#1e1b4b" />
            <stop offset="100%" stopColor="#0b0826" />
          </linearGradient>
          <linearGradient id="mascot-limb" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#6366f1" />
            <stop offset="100%" stopColor="#4338ca" />
          </linearGradient>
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
          <linearGradient id="mascot-glare" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.5" />
            <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* ground shadow */}
        <ellipse className="mascot-shadow" cx="110" cy="238" rx="56" ry="9" fill="#0f172a" opacity="0.16" />

        {/* legs + feet */}
        <rect x="86" y="192" width="17" height="30" rx="8.5" fill="url(#mascot-limb)" />
        <rect x="117" y="192" width="17" height="30" rx="8.5" fill="url(#mascot-limb)" />
        <rect x="78" y="216" width="32" height="15" rx="7.5" fill="#312e81" />
        <rect x="110" y="216" width="32" height="15" rx="7.5" fill="#312e81" />
        <rect x="84" y="219" width="5" height="3" rx="1.5" fill="#818cf8" opacity="0.7" />
        <rect x="131" y="219" width="5" height="3" rx="1.5" fill="#818cf8" opacity="0.7" />

        {/* arms */}
        <g className="mascot-arm mascot-arm-l">
          <rect x="50" y="142" width="15" height="36" rx="7.5" fill="url(#mascot-limb)" transform="rotate(20 57 159)" />
          <circle cx="47" cy="180" r="9" fill="#818cf8" />
          <circle cx="47" cy="180" r="9" fill="none" stroke="#4f46e5" strokeWidth="1.5" opacity="0.6" />
        </g>
        <g className="mascot-arm mascot-arm-r">
          <rect x="155" y="142" width="15" height="36" rx="7.5" fill="url(#mascot-limb)" transform="rotate(-20 162 159)" />
          <circle cx="173" cy="180" r="9" fill="#818cf8" />
          <circle cx="173" cy="180" r="9" fill="none" stroke="#4f46e5" strokeWidth="1.5" opacity="0.6" />
        </g>

        {/* body */}
        <rect x="60" y="116" width="100" height="86" rx="28" fill="url(#mascot-body)" />
        {/* side shading */}
        <rect x="60" y="116" width="100" height="86" rx="28" fill="#312e81" opacity="0.18" />
        {/* chest panel lines */}
        <path d="M72 138 H148 M72 168 H148" stroke="#312e81" strokeWidth="2" opacity="0.35" strokeLinecap="round" />
        {/* chest core */}
        <g className="mascot-core">
          <circle cx="110" cy="153" r="19" fill="#1e1b4b" opacity="0.6" />
          <circle cx="110" cy="153" r="14.5" fill="url(#mascot-core)" />
          <circle cx="110" cy="153" r="14.5" fill="none" stroke="#a5f3fc" strokeWidth="1.5" opacity="0.75" />
          <path d="M103 150 L109 156 L118 145" stroke="#ffffff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" opacity="0.9" />
        </g>

        {/* neck */}
        <rect x="101" y="102" width="18" height="16" rx="7" fill="#4338ca" />
        <rect x="105" y="104" width="10" height="3" rx="1.5" fill="#818cf8" opacity="0.8" />

        {/* ear pods */}
        <rect x="44" y="78" width="12" height="24" rx="6" fill="url(#mascot-limb)" />
        <rect x="164" y="78" width="12" height="24" rx="6" fill="url(#mascot-limb)" />
        <circle cx="50" cy="90" r="3" fill="#22d3ee" opacity="0.85" />
        <circle cx="170" cy="90" r="3" fill="#22d3ee" opacity="0.85" />

        {/* head */}
        <rect x="53" y="22" width="114" height="96" rx="32" fill="url(#mascot-head)" />
        {/* rim light on top edge */}
        <path d="M70 30 Q110 14 150 30" stroke="#ffffff" strokeWidth="3" strokeLinecap="round" opacity="0.35" fill="none" />
        <rect x="53" y="22" width="114" height="96" rx="32" fill="#ffffff" opacity="0.05" />

        {/* visor */}
        <rect x="68" y="54" width="84" height="50" rx="25" fill="url(#mascot-visor)" />
        <rect x="72" y="58" width="76" height="42" rx="21" fill="url(#mascot-glare)" opacity="0.5" />
        <rect x="68" y="54" width="84" height="50" rx="25" fill="none" stroke="#6366f1" strokeWidth="1.6" opacity="0.5" />

        {/* eyes */}
        <Eye cx={94} />
        <Eye cx={126} />

        {/* cheeks */}
        <circle className="mascot-cheek" cx="74" cy="118" r="6.5" fill="#f9a8d4" opacity="0.5" />
        <circle className="mascot-cheek" cx="146" cy="118" r="6.5" fill="#f9a8d4" opacity="0.5" />

        {/* mouth variants — exactly one visible per state */}
        <g className="mascot-mouth mascot-mouth-smile">
          <path d="M97 117 Q110 129 123 117" stroke="#f8fafc" strokeWidth="3.6" strokeLinecap="round" fill="none" />
        </g>
        <g className="mascot-mouth mascot-mouth-open">
          <ellipse cx="110" cy="120" rx="8.5" ry="6.5" fill="#1e1b4b" />
          <ellipse cx="110" cy="122.5" rx="4.8" ry="2.8" fill="#f472b6" />
        </g>
        <g className="mascot-mouth mascot-mouth-flat">
          <path d="M99 122 Q110 117 121 122" stroke="#f8fafc" strokeWidth="3.4" strokeLinecap="round" fill="none" />
        </g>
        <g className="mascot-mouth mascot-mouth-frown">
          <path d="M99 124 Q110 115 121 124" stroke="#f8fafc" strokeWidth="3.4" strokeLinecap="round" fill="none" />
        </g>
        <g className="mascot-mouth mascot-mouth-oh">
          <ellipse cx="110" cy="121" rx="5" ry="6" fill="#1e1b4b" />
        </g>

        {/* antenna — spring + glowing tip */}
        <g className="mascot-antenna">
          <rect x="105" y="8" width="10" height="18" rx="5" fill="#4338ca" />
          <path d="M106 10 h8 M106 14 h8" stroke="#818cf8" strokeWidth="1.4" opacity="0.7" />
          <circle cx="110" cy="6" r="10" fill="url(#mascot-tip)" />
          <circle className="mascot-tip-glow" cx="110" cy="6" r="14" fill="#fbbf24" opacity="0.25" />
          <circle cx="107" cy="3.5" r="2.2" fill="#ffffff" opacity="0.8" />
        </g>
      </svg>
      {showCaption && <p className="mascot-caption">{STATE_LABEL[state] || state}</p>}
    </div>
  );
}

export default CampusMascot;
