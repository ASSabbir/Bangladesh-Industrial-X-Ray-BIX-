// Vertical step list: numbered markers joined by a line, one card per step.
// Works for any number of steps.
export default function WorkingProcessRoadmap({ steps }) {
  return (
    <ol className="relative">
      {steps.map((step, i) => {
        const last = i === steps.length - 1;
        return (
          <li key={i} className="relative flex gap-4 sm:gap-6 pb-6 last:pb-0">
            {!last && <span aria-hidden="true" className="absolute left-[19px] sm:left-[23px] top-12 bottom-0 w-px bg-primary/15" />}

            <span className="relative z-10 flex h-10 w-10 sm:h-12 sm:w-12 shrink-0 items-center justify-center rounded-full bg-primary text-white text-sm sm:text-base font-bold ring-4 ring-background">
              {String(i + 1).padStart(2, "0")}
            </span>

            <div className="flex-1 min-w-0 rounded-2xl border border-black/5 bg-white p-5 sm:p-6 shadow-sm">
              <p className="text-xs font-semibold uppercase tracking-wider text-textmuted/60">Step {i + 1}</p>
              <h3 className="mt-1 text-lg font-bold text-primary leading-snug">{step.title}</h3>
              {step.description && <p className="mt-2 text-textmuted leading-relaxed">{step.description}</p>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}