interface LoadingBlockProps {
  title: string;
  subtitle?: string;
  steps?: string[];
  activeStepIndex?: number;
}

export function LoadingBlock({ title, subtitle, steps, activeStepIndex = 0 }: LoadingBlockProps) {
  return (
    <div className="border-2 border-[#171613] bg-white p-8 md:p-10 brutal-shadow">
      <div className="flex items-center gap-3 mb-4">
        <div className="flex gap-1.5">
          <span className="h-3.5 w-3.5 bg-[#F04B2B] border border-[#171613] animate-bounce [animation-delay:-0.3s]" />
          <span className="h-3.5 w-3.5 bg-[#F3C744] border border-[#171613] animate-bounce [animation-delay:-0.15s]" />
          <span className="h-3.5 w-3.5 bg-[#171613] animate-bounce" />
        </div>
        <span className="text-xs font-bold uppercase tracking-widest text-[#F04B2B]">
          Gemini Working
        </span>
      </div>
      <h3 className="font-display text-3xl md:text-4xl uppercase leading-none text-[#171613]">
        {title}
      </h3>
      {subtitle && (
        <p className="mt-3 text-sm md:text-base text-[#171613]/75 max-w-2xl">{subtitle}</p>
      )}
      {steps && steps.length > 0 && (
        <div className="mt-6 space-y-2 border-t-2 border-[#171613]/15 pt-5">
          {steps.map((step, idx) => (
            <div
              key={step}
              className={`flex items-center gap-3 text-sm ${
                idx <= activeStepIndex ? 'text-[#171613] font-semibold' : 'text-[#171613]/40'
              }`}
            >
              <span
                className={`h-2.5 w-2.5 border border-[#171613] shrink-0 ${
                  idx < activeStepIndex
                    ? 'bg-[#171613]'
                    : idx === activeStepIndex
                      ? 'bg-[#F04B2B] animate-pulse'
                      : 'bg-transparent'
                }`}
              />
              <span>{step}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

