import React, { useCallback, useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { ChevronLeft, ChevronRight, ArrowUpRight } from "lucide-react";
import { carouselPieces, PORTFOLIO_URL } from "../content/siteContent";

// The gallery pieces — images, captions and an optional per-image link — live
// in src/content/siteContent.js so they can be managed from the admin panel and
// synced here. They are Miki's own ArtStation uploads, hotlinked exactly as
// mikibutler.ca serves them, so the two sites stay in step rather than drifting.

// Covers the track's own horizontal padding: the cards bleed to the screen
// edge via -mx-6 px-6, so the resting scrollLeft is 24 rather than 0, and a
// tighter check would light up the back arrow with nothing behind card one.
const EDGE_SLACK = 28;

const WorkCarousel = () => {
  const trackRef = useRef(null);
  const [atStart, setAtStart] = useState(true);
  const [atEnd, setAtEnd] = useState(false);

  const syncEdges = useCallback(() => {
    const el = trackRef.current;
    if (!el) return;
    setAtStart(el.scrollLeft <= EDGE_SLACK);
    setAtEnd(el.scrollLeft + el.clientWidth >= el.scrollWidth - EDGE_SLACK);
  }, []);

  useEffect(() => {
    const el = trackRef.current;
    if (!el) return;
    syncEdges();
    el.addEventListener("scroll", syncEdges, { passive: true });
    window.addEventListener("resize", syncEdges);
    return () => {
      el.removeEventListener("scroll", syncEdges);
      window.removeEventListener("resize", syncEdges);
    };
  }, [syncEdges]);

  const scrollBy = (dir) => {
    const el = trackRef.current;
    if (!el) return;
    el.scrollBy({
      left: dir * Math.round(el.clientWidth * 0.8),
      behavior: "smooth",
    });
  };

  // With only four pieces the row fits on a wide desktop, so the arrows would
  // sit permanently dead there. Hiding them when nothing can scroll keeps the
  // header honest rather than showing two disabled buttons.
  const scrollable = !(atStart && atEnd);

  return (
    <section className="py-20 px-6 text-white">
      <div className="max-w-6xl mx-auto">
        <motion.div
          initial={{ opacity: 0, y: 15 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="flex items-end justify-between gap-6 mb-8"
        >
          <div>
            <h2 className="text-orange-500 uppercase tracking-[0.3em] text-[10px] font-bold mb-2">
              Recent work
            </h2>
            <h3 className="text-3xl font-bold">
              The work behind the{" "}
              <span className="text-orange-500">teaching</span>
            </h3>
            <p className="text-gray-400 text-sm mt-3 max-w-md leading-relaxed">
              Shipped environment art from Starship Troopers: Extermination —
              the same pipeline you&apos;ll be taught.
            </p>
          </div>

          {scrollable && (
            <div className="hidden md:flex gap-2 shrink-0">
              <button
                type="button"
                onClick={() => scrollBy(-1)}
                disabled={atStart}
                aria-label="Previous work"
                className="p-2.5 rounded-full border border-white/10 text-white transition-all hover:border-orange-500/60 hover:text-orange-400 disabled:opacity-30 disabled:hover:border-white/10 disabled:hover:text-white"
              >
                <ChevronLeft size={18} />
              </button>
              <button
                type="button"
                onClick={() => scrollBy(1)}
                disabled={atEnd}
                aria-label="More work"
                className="p-2.5 rounded-full border border-white/10 text-white transition-all hover:border-orange-500/60 hover:text-orange-400 disabled:opacity-30 disabled:hover:border-white/10 disabled:hover:text-white"
              >
                <ChevronRight size={18} />
              </button>
            </div>
          )}
        </motion.div>

        {/* Native scroll snapping: already smooth on touch, keyboard
            accessible, and adds nothing to the bundle. */}
        <div
          ref={trackRef}
          className="flex gap-5 overflow-x-auto snap-x snap-mandatory pb-4 -mx-6 px-6 [&::-webkit-scrollbar]:hidden"
          style={{ scrollbarWidth: "none" }}
        >
          {carouselPieces.map((piece) => {
            // A fixed frame, because these come in mixed shapes and an unset
            // height would make the row jump as each one loads. The dark panel
            // also means a failed fetch reads as an empty card rather than a
            // broken-image icon. When the piece has a link, the frame becomes a
            // clickable anchor (new tab); otherwise it stays a plain div.
            const frameClass =
              "block rounded-xl overflow-hidden border border-white/10 bg-white/[0.04] aspect-[16/9] transition-colors group-hover:border-orange-500/40";
            const media = (
              <img
                src={piece.img}
                alt={piece.alt}
                loading="lazy"
                decoding="async"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover block transition-transform duration-300 group-hover:scale-[1.03]"
              />
            );
            return (
              <figure
                key={piece.img}
                className="snap-start shrink-0 w-[280px] sm:w-[340px] group m-0"
              >
                {piece.link ? (
                  <a
                    href={piece.link}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={piece.title}
                    className={frameClass}
                  >
                    {media}
                  </a>
                ) : (
                  <div className={frameClass}>{media}</div>
                )}
                <figcaption className="mt-3">
                  <h4 className="text-[13px] font-semibold leading-snug">
                    {piece.link ? (
                      <a
                        href={piece.link}
                        target="_blank"
                        rel="noreferrer"
                        className="hover:text-orange-400 transition-colors"
                      >
                        {piece.title}
                      </a>
                    ) : (
                      piece.title
                    )}
                  </h4>
                  <p className="text-[11px] text-gray-500 mt-0.5">{piece.meta}</p>
                </figcaption>
              </figure>
            );
          })}
        </div>

        <div className="mt-6">
          <a
            href={PORTFOLIO_URL}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 text-[13px] font-medium text-orange-500 hover:text-orange-400 transition-colors"
          >
            See the full portfolio
            <ArrowUpRight size={15} />
          </a>
        </div>
      </div>
    </section>
  );
};

export default WorkCarousel;
