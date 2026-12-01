/**
 * Original decorative art for the sign-in page (drawn for CareConsent, no third-party assets):
 * a translucent shield that joins a care cross with a padlock, and a soft double ribbon behind it.
 * Purely decorative: hidden from assistive technology; the page text carries the meaning.
 */

export function GlassShield() {
  return (
    <svg className="art-shield" viewBox="0 0 320 340" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="gs-body" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.92" />
          <stop offset="0.45" stopColor="#c7efee" stopOpacity="0.62" />
          <stop offset="1" stopColor="#12b5bc" stopOpacity="0.55" />
        </linearGradient>
        <linearGradient id="gs-inner" x1="0" y1="0" x2="0.8" y2="1">
          <stop offset="0" stopColor="#e8f7fa" stopOpacity="0.85" />
          <stop offset="1" stopColor="#45c9cd" stopOpacity="0.45" />
        </linearGradient>
        <linearGradient id="gs-edge" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#45c9cd" />
        </linearGradient>
        <linearGradient id="gs-cross" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.95" />
          <stop offset="1" stopColor="#8bddd9" stopOpacity="0.85" />
        </linearGradient>
        <linearGradient id="gs-lock" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#0f6f78" stopOpacity="0.9" />
          <stop offset="1" stopColor="#0a4f5a" stopOpacity="0.95" />
        </linearGradient>
        <filter id="gs-glow" x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur stdDeviation="18" />
        </filter>
      </defs>

      {/* glow behind the shield */}
      <ellipse cx="160" cy="180" rx="118" ry="128" fill="#12b5bc" opacity="0.35" filter="url(#gs-glow)" />

      {/* circuit traces leaving the shield: data that stays under control */}
      <g stroke="#ffffff" strokeWidth="1.4" fill="none" opacity="0.75" strokeLinecap="round">
        <path d="M52 120 H18 V96" />
        <path d="M50 170 H8" />
        <path d="M62 222 H30 V250" />
        <path d="M268 112 H300 V86" />
        <path d="M270 166 H314" />
        <path d="M258 226 H292 V254" />
      </g>
      <g fill="#ffffff" opacity="0.9">
        <circle cx="18" cy="94" r="3" />
        <circle cx="7" cy="170" r="3" />
        <circle cx="30" cy="252" r="3" />
        <circle cx="300" cy="84" r="3" />
        <circle cx="315" cy="166" r="3" />
        <circle cx="292" cy="256" r="3" />
      </g>

      {/* shield: outer glass rim, inner pane */}
      <path d="M160 16 L272 56 C272 172 236 256 160 318 C84 256 48 172 48 56 Z" fill="url(#gs-body)" stroke="url(#gs-edge)" strokeWidth="3" />
      <path d="M160 40 L250 72 C249 166 220 236 160 288 C100 236 71 166 70 72 Z" fill="url(#gs-inner)" stroke="#ffffff" strokeOpacity="0.8" strokeWidth="1.5" />
      {/* light catching the left rim */}
      <path d="M62 66 L156 32" stroke="#ffffff" strokeWidth="5" strokeLinecap="round" opacity="0.85" />
      <path d="M64 92 C66 160 88 214 128 258" stroke="#ffffff" strokeWidth="3" strokeLinecap="round" fill="none" opacity="0.5" />

      {/* care cross */}
      <g>
        <rect x="104" y="104" width="44" height="120" rx="12" fill="url(#gs-cross)" stroke="#ffffff" strokeWidth="1.5" />
        <rect x="66" y="142" width="120" height="44" rx="12" fill="url(#gs-cross)" stroke="#ffffff" strokeWidth="1.5" />
      </g>

      {/* padlock overlapping the cross */}
      <g>
        <path d="M178 154 V136 C178 116 214 116 214 136 V154" fill="none" stroke="#ffffff" strokeWidth="9" strokeLinecap="round" opacity="0.95" />
        <path d="M178 154 V136 C178 116 214 116 214 136 V154" fill="none" stroke="#0f6f78" strokeWidth="3" strokeLinecap="round" opacity="0.5" />
        <rect x="160" y="150" width="72" height="62" rx="14" fill="url(#gs-lock)" stroke="#ffffff" strokeWidth="2" />
        <rect x="166" y="156" width="60" height="18" rx="8" fill="#ffffff" opacity="0.16" />
        <circle cx="196" cy="178" r="8" fill="#e8f7fa" />
        <rect x="192.5" y="182" width="7" height="16" rx="3.5" fill="#e8f7fa" />
      </g>
    </svg>
  );
}

/** A soft, out-of-focus double ribbon with rungs, behind the shield (two strands, one consent). */
export function ConsentRibbon() {
  const top: string[] = [];
  const bottom: string[] = [];
  const rungs: { x: number; y1: number; y2: number }[] = [];
  for (let x = 0; x <= 900; x += 10) {
    const a = (x / 900) * Math.PI * 3;
    const y1 = 150 + Math.sin(a) * 70;
    const y2 = 150 - Math.sin(a) * 70;
    top.push(`${x === 0 ? "M" : "L"}${x} ${y1.toFixed(1)}`);
    bottom.push(`${x === 0 ? "M" : "L"}${x} ${y2.toFixed(1)}`);
    if (x % 40 === 20) rungs.push({ x, y1, y2 });
  }
  return (
    <svg className="art-ribbon" viewBox="0 0 900 300" preserveAspectRatio="none" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="cr-strand" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0" />
          <stop offset="0.25" stopColor="#ffffff" stopOpacity="0.85" />
          <stop offset="0.75" stopColor="#e8f7fa" stopOpacity="0.85" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>
        <filter id="cr-soft"><feGaussianBlur stdDeviation="3.5" /></filter>
      </defs>
      <g filter="url(#cr-soft)">
        {rungs.map((r) => (
          <line key={r.x} x1={r.x} y1={r.y1} x2={r.x} y2={r.y2} stroke="#ffffff" strokeOpacity="0.45" strokeWidth="9" strokeLinecap="round" />
        ))}
        <path d={top.join(" ")} fill="none" stroke="url(#cr-strand)" strokeWidth="22" strokeLinecap="round" />
        <path d={bottom.join(" ")} fill="none" stroke="url(#cr-strand)" strokeWidth="22" strokeLinecap="round" opacity="0.7" />
      </g>
    </svg>
  );
}
