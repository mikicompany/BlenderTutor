import React from "react";
import { Check, ArrowRight } from "lucide-react";
import { BOOKING_URL, BOOKING_NOTE } from "../lib/links";

// What the free 15-minute call actually includes, stated next to the booking
// button rather than only inside the collapsed FAQ. The question visitors have
// at the moment of booking is "is this a screen-share review or a sales
// pitch?", so the answer lives where the button is.
//
// One list so the home page, the blog CTA and /start can never drift apart.
// Keep it consistent with the FAQ answer in faq/FAQ.jsx.
const FREE_CALL_ITEMS = [
  "A chat about your Blender experience and goals",
  "An assessment of which skills to build next",
  "A recommendation for the best package for you",
  "A starting roadmap for your first portfolio project",
  "A chance to meet your instructor and ask questions",
];

const NOT_A_PITCH =
  "A relaxed screen-share review of your project — not a sales pitch. No cost, no commitment.";

// variant="card":    full box with its own booking button (stands alone).
// variant="compact": just the list, for sitting above an existing button.
const FreeCallIncludes = ({ variant = "card" }) => {
  if (variant === "compact") {
    return (
      <div className="mt-5 mx-auto max-w-md text-left">
        <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-orange-400 mb-3 text-center">
          Your free 15-minute call includes
        </p>
        <ul className="space-y-2">
          {FREE_CALL_ITEMS.map((item) => (
            <li
              key={item}
              className="flex items-start gap-2 text-[13px] text-gray-300 leading-snug"
            >
              <Check className="text-orange-500 w-3.5 h-3.5 mt-0.5 shrink-0" />
              {item}
            </li>
          ))}
        </ul>
      </div>
    );
  }

  return (
    <section
      aria-label="What the free call includes"
      className="px-6 py-14"
    >
      <div className="max-w-2xl mx-auto rounded-2xl border border-orange-500/30 bg-gradient-to-br from-orange-500/[0.10] to-transparent p-7 sm:p-9">
        <p className="text-orange-400 text-[11px] font-bold tracking-[0.25em] uppercase mb-2 text-center">
          Free · 15 minutes
        </p>
        <h3 className="text-2xl md:text-3xl font-bold text-white text-center leading-tight">
          Your free call includes
        </h3>

        <ul className="mt-6 space-y-3">
          {FREE_CALL_ITEMS.map((item) => (
            <li
              key={item}
              className="flex items-start gap-3 text-[15px] text-gray-200 leading-snug"
            >
              <Check className="text-orange-500 w-4 h-4 mt-0.5 shrink-0" />
              {item}
            </li>
          ))}
        </ul>

        <p className="mt-6 text-center text-gray-400 text-[13px] leading-relaxed">
          {NOT_A_PITCH}
        </p>

        <a
          href={BOOKING_URL}
          target="_blank"
          rel="noreferrer"
          className="cta-sheen mt-6 flex w-full sm:w-auto sm:mx-auto sm:max-w-xs items-center justify-center gap-2 px-8 py-3.5 text-[15px] font-bold text-black rounded-xl transition-all hover:shadow-[0_0_20px_rgba(255,165,0,0.5)]"
          style={{ backgroundColor: "#F37D16" }}
        >
          Book a free 15-minute call <ArrowRight size={18} />
        </a>
        <p className="mt-3 text-center text-gray-300 text-xs leading-relaxed">
          {BOOKING_NOTE}
        </p>
      </div>
    </section>
  );
};

export default FreeCallIncludes;
