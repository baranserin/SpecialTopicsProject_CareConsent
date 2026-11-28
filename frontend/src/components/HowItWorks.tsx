/** Three plain steps that show where the patient is in the sharing flow. */
const STEPS = [
  { title: "Pick what to share", hint: "Tick the records you are happy to share." },
  { title: "Choose who and how long", hint: "Select a person and an end date." },
  { title: "Confirm with your wallet", hint: "Nothing is shared until you approve." },
];

export function HowItWorks({ current }: { current: 1 | 2 | 3 | 4 }) {
  return (
    <ol className="how" aria-label="How sharing works">
      {STEPS.map((s, i) => {
        const n = i + 1;
        const state = current > n ? "done" : current === n ? "now" : "next";
        return (
          <li key={s.title} className={`how-step how-${state}`} aria-current={state === "now" ? "step" : undefined}>
            <span className="how-num" aria-hidden="true">
              {state === "done" ? "✓" : n}
            </span>
            <span className="how-text">
              <strong>{s.title}</strong>
              <span className="small">{s.hint}</span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}
