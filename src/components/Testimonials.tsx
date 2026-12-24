import { BadgeCheck, Star } from "lucide-react";
import { motion } from "framer-motion";
import SectionHeading from "./SectionHeading";
import { cardMotionProps } from "../lib/motionHelpers";

const QUOTES = [
  {
    quote:
      "I had never touched a soldering iron before Day 1. By Day 3, our team was driving an RC car we designed ourselves. The mentors made everything feel doable.",
    name: "Ayesha Khan",
    meta: "ECE • 3rd Year",
  },
  {
    quote:
      "The Onshape session alone was worth it — I now design parts for my final-year project. And yes, the car is sitting on my desk at home.",
    name: "Rohan Mehta",
    meta: "Mechanical • 2nd Year",
  },
  {
    quote:
      "We registered as a team of 2 and invited two friends through the link. Winning the Mystery Box was the best weekend of our semester.",
    name: "Sneha Patil",
    meta: "Computer Science • 3rd Year",
  },
];

export default function Testimonials() {
  return (
    <section className="relative py-20 sm:py-28">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <SectionHeading
          eyebrow="▼ 07 · Student Stories"
          title="Builders who started exactly where you are"
          sub="No prior experience. No expensive gear. Just a team, a kit, and three days of building."
        />

        <div className="mt-14 grid gap-x-12 gap-y-10 md:grid-cols-3">
          {QUOTES.map((q) => (
            <motion.div key={q.name} {...cardMotionProps()}>
              <figure className="group border-t-2 border-t-ink pt-7">
                <div className="flex gap-1">
                  {Array.from({ length: 5 }).map((_, s) => (
                    <Star key={s} className="h-4 w-4 fill-sun stroke-ink stroke-[1.5px]" />
                  ))}
                </div>
                <blockquote className="mt-4 text-[15px] leading-relaxed text-ink/60">
                  “{q.quote}”
                </blockquote>
                <figcaption className="mt-5 flex items-center gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-pink/15 ring-1 ring-pink/40 font-display text-sm font-bold text-ink">
                    {q.name.charAt(0)}
                  </span>
                  <span>
                    <span className="block text-sm font-extrabold text-ink">{q.name}</span>
                    <span className="block text-xs text-ink/50">{q.meta}</span>
                  </span>
                  <BadgeCheck className="ml-auto h-4 w-4 shrink-0 text-leaf" />
                </figcaption>
              </figure>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
