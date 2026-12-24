import { useState } from "react";
import { Plus } from "lucide-react";
import { FAQS } from "../data/workshop";
import { cn } from "../utils/cn";
import Reveal from "./Reveal";
import SectionHeading from "./SectionHeading";

export default function FAQ() {
  const [open, setOpen] = useState<number | null>(0);

  return (
    <section id="faq" className="relative scroll-mt-24 py-20 sm:py-28">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <SectionHeading
          eyebrow="▼ 08 · FAQ"
          title="Still thinking about it?"
          sub="The seven questions every student asks — answered straight."
        />

        <Reveal delay={120}>
          <div className="mx-auto mt-14 max-w-2xl border-t-2 border-t-ink">
            {FAQS.map((f, i) => {
              const isOpen = open === i;
              return (
                <div key={f.q} className="border-b-2 border-b-ink/30">
                  <button
                    onClick={() => setOpen(isOpen ? null : i)}
                    aria-expanded={isOpen}
                    className="flex w-full items-center justify-between gap-4 py-5 text-left"
                  >
                    <span
                      className={cn(
                        "text-[15px] font-extrabold transition-colors sm:text-base",
                        isOpen ? "text-ink" : "text-ink/50"
                      )}
                    >
                      {f.q}
                    </span>
                    <Plus
                      className={cn(
                        "h-4.5 w-4.5 shrink-0 transition-transform duration-300",
                        isOpen ? "text-pink rotate-45" : "text-ink/30"
                      )}
                    />
                  </button>
                  <div
                    className={cn(
                      "grid transition-all duration-300 ease-out",
                      isOpen ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
                    )}
                  >
                    <div className="overflow-hidden">
                      <p className="max-w-xl pb-6 text-sm leading-relaxed text-ink/60 sm:text-[15px]">
                        {f.a}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </Reveal>
      </div>
    </section>
  );
}
