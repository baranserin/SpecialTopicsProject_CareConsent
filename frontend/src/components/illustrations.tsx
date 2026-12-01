/**
 * Small flat illustrations drawn for CareConsent (brand navy, teal and green only: no gradients).
 * They are decorative; the text next to them carries the meaning.
 */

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