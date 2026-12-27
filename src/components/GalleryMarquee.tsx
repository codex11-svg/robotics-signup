import { IMG } from "../assets/images";

const IMAGES = [
  { src: IMG.hero, label: "RC Car Build" },
  { src: IMG.multimeter, label: "Multimeter" },
  { src: IMG.robotArm, label: "Robot Arm" },
  { src: IMG.arena, label: "Arena" },
  { src: IMG.mentor, label: "Mentors" },
  { src: IMG.trophy, label: "Trophies" },
  { src: IMG.esp, label: "ESP32 Kit" },
  { src: IMG.cad, label: "3D CAD" },
];

/* Infinite photo marquee — workshop preview. */
export default function GalleryMarquee() {
  const row = [...IMAGES, ...IMAGES];
  return (
    <section className="relative py-14" aria-label="Workshop gallery">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <p className="micro-label text-leaf">▼ Inside the workshop</p>
        <h2 className="balance mt-3 font-display text-3xl font-black tracking-tight text-ink sm:text-4xl">
          What you&apos;ll build &amp; <span className="serif-accent text-leaf">master.</span>
        </h2>
      </div>
      <div className="mt-8 overflow-hidden">
        <div className="flex w-max animate-marquee hover:[animation-play-state:paused]">
          {row.map((img, i) => (
            <figure key={i} className="relative mr-5 w-64 shrink-0 sm:w-80">
              <img
                src={img.src}
                alt={img.label}
                className="aspect-[4/3] w-full rounded-[1.5rem] border-2 border-ink object-cover shadow-[6px_6px_0_#050811]"
                loading="lazy"
                decoding="async"
              />
              <figcaption className="absolute bottom-3 left-3 -rotate-2 rounded-full border-2 border-ink bg-pink px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider text-[#0B1020]">
                {img.label}
              </figcaption>
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}
