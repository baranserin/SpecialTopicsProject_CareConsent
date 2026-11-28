/**
 * Small flat illustrations drawn for CareConsent (brand navy, teal and green only: no gradients).
 * They are decorative; the text next to them carries the meaning.
 */

/** Records pass through a consent check to named people, for a limited time. */
export function ConsentIllustration() {
  return (
    <svg className="illustration" viewBox="0 0 480 280" fill="none" role="presentation" aria-hidden="true" focusable="false">
      <circle cx="240" cy="140" r="128" stroke="#ffffff" strokeOpacity="0.1" strokeWidth="2" />
      <circle cx="240" cy="140" r="92" stroke="#ffffff" strokeOpacity="0.07" strokeWidth="2" />

      {/* stacked health records */}
      <rect x="34" y="62" width="128" height="156" rx="14" fill="#1b5176" />
      <rect x="46" y="50" width="128" height="156" rx="14" fill="#256287" />
      <rect x="58" y="38" width="128" height="156" rx="14" fill="#ffffff" />
      <rect x="58" y="38" width="128" height="34" rx="14" fill="#e1eff5" />
      <rect x="58" y="58" width="128" height="14" fill="#e1eff5" />
      <circle cx="80" cy="55" r="9" fill="#0a6285" />
      <path d="M76 55h8M80 51v8" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
      <rect x="96" y="49" width="56" height="7" rx="3.5" fill="#0a6285" fillOpacity="0.55" />
      <rect x="74" y="88" width="96" height="7" rx="3.5" fill="#c4d3d9" />
      <rect x="74" y="106" width="78" height="7" rx="3.5" fill="#c4d3d9" />
      <rect x="74" y="124" width="92" height="7" rx="3.5" fill="#c4d3d9" />
      <rect x="74" y="148" width="40" height="18" rx="9" fill="#dcf5e5" />
      <circle cx="84" cy="157" r="3.5" fill="#17703f" />
      <rect x="92" y="154" width="16" height="6" rx="3" fill="#17703f" fillOpacity="0.55" />

      {/* consent check */}
      <path d="M186 116h38" stroke="#9fe0cf" strokeWidth="3" strokeLinecap="round" strokeDasharray="2 8" />
      <path d="M260 124c0-3.2 2-6 5-7l24-9c1.4-.5 2.9-.5 4.3 0l24 9c3 1.1 5 3.9 5 7v34c0 22-15 38-31 46-16-8-31-24-31-46Z" fill="#5fa898" transform="translate(-22 -18)" />
      <path d="M252 128l11 11 22-24" stroke="#ffffff" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" transform="translate(0 4)" />

      {/* recipients with an end date */}
      <path d="M318 112h40" stroke="#9fe0cf" strokeWidth="3" strokeLinecap="round" strokeDasharray="2 8" />
      <path d="M318 172h40" stroke="#9fe0cf" strokeWidth="3" strokeLinecap="round" strokeDasharray="2 8" />
      <g transform="translate(392 112)">
        <circle r="30" fill="#e1eff5" />
        <circle cy="-7" r="10" fill="#0f3b57" />
        <path d="M-17 21c0-9 7.5-15 17-15s17 6 17 15" fill="#0f3b57" />
        <circle cx="22" cy="-22" r="11" fill="#fdf1dc" stroke="#0f3b57" strokeWidth="3" />
        <path d="M22 -28v6l4 3" stroke="#8a4b08" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      </g>
      <g transform="translate(392 176)">
        <circle r="30" fill="#e1eff5" />
        <circle cy="-7" r="10" fill="#0a6285" />
        <path d="M-17 21c0-9 7.5-15 17-15s17 6 17 15" fill="#0a6285" />
        <circle cx="22" cy="-22" r="11" fill="#dcf5e5" stroke="#0f3b57" strokeWidth="3" />
        <path d="M17 -22l4 4 7-8" stroke="#17703f" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      </g>
    </svg>
  );
}
/** Empty list of shared permissions: a shield and a person, nothing connected yet. */
export function NothingSharedIllustration() {
  return (
    <svg className="illustration-sm" viewBox="0 0 160 110" fill="none" role="presentation" aria-hidden="true" focusable="false">
      <circle cx="80" cy="55" r="46" fill="#e1eff5" />
      <path d="M80 22l24 9v22c0 15-10 26-24 32-14-6-24-17-24-32V31Z" fill="#fff" stroke="#0a6285" strokeWidth="3" strokeLinejoin="round" />
      <path d="M70 53l7 7 14-15" stroke="#5fa898" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="132" cy="38" r="13" fill="#fff" stroke="#c4d3d9" strokeWidth="2.5" strokeDasharray="3 4" />
      <circle cx="132" cy="35" r="4.5" fill="#c4d3d9" />
      <path d="M124 48c1-5 4-7 8-7s7 2 8 7" stroke="#c4d3d9" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M104 44h14" stroke="#c4d3d9" strokeWidth="2.5" strokeLinecap="round" strokeDasharray="2 5" />
    </svg>
  );
}

/** Empty activity list: a clock over a quiet timeline. */
export function NoActivityIllustration() {
  return (
    <svg className="illustration-sm" viewBox="0 0 160 110" fill="none" role="presentation" aria-hidden="true" focusable="false">
      <circle cx="80" cy="55" r="46" fill="#e1eff5" />
      <rect x="40" y="30" width="80" height="50" rx="8" fill="#fff" stroke="#c4d3d9" strokeWidth="2.5" />
      <rect x="50" y="42" width="38" height="6" rx="3" fill="#c4d3d9" />
      <rect x="50" y="56" width="58" height="6" rx="3" fill="#e1eaee" />
      <rect x="50" y="68" width="46" height="6" rx="3" fill="#e1eaee" />
      <circle cx="116" cy="32" r="16" fill="#fff" stroke="#0a6285" strokeWidth="3" />
      <path d="M116 23v10l6 4" stroke="#0a6285" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}