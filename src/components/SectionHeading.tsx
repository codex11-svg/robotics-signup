import type { ReactNode } from "react";
import Reveal from "./Reveal";

interface Props {
  eyebrow: string;
  title: ReactNode;
  sub?: string;
  align?: "left" | "center";
}

export default function SectionHeading({ eyebrow, title, sub, align = "center" }: Props) {
  const centered = align === "center";
  return (
    <Reveal className={centered ? "text-center" : "text-left"}>
      <p className="micro-label text-accent">{eyebrow}</p>
      <h2 className="mt-4 font-display text-3xl font-bold leading-tight tracking-tight text-white sm:text-4xl lg:text-[2.6rem]">
        {title}
      </h2>
      {sub && (
        <p className={`mt-4 max-w-xl text-[15px] leading-relaxed text-slate-400 ${centered ? "mx-auto" : ""}`}>
          {sub}
        </p>
      )}
    </Reveal>
  );
}
