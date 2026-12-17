import React, { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { Share2, Check } from "lucide-react";
import {
  shareCurrentPage,
  SHARE_IDLE,
  SHARE_COPIED,
  SHARE_FAILED,
} from "../lib/share";

// Rendered once in App so it reaches every route, with two exceptions. The
// Radar has its own share control in its header styled to match that page,
// and two share buttons on one screen is just clutter. And /pay is sent to
// one person to settle an invoice — inviting them to pass it to a friend
// makes no sense there.
const HIDDEN_ON = ["/radar", "/pay", "/thanks"];

const ShareButton = () => {
  const { pathname } = useLocation();
  const [state, setState] = useState(SHARE_IDLE);

  useEffect(() => {
    if (state === SHARE_IDLE) return;
    const t = setTimeout(() => setState(SHARE_IDLE), 2200);
    return () => clearTimeout(t);
  }, [state]);

  // On the home page the button waits until the visitor has scrolled past the
  // hero: parked mid-right it sits on top of the first-screen headline copy on
  // a phone. Every other page shows it straight away.
  const isHome = pathname === "/";
  const [pastHero, setPastHero] = useState(false);
  useEffect(() => {
    if (!isHome) return;
    const onScroll = () => setPastHero(window.scrollY > window.innerHeight * 0.6);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [isHome]);

  if (HIDDEN_ON.includes(pathname.replace(/\/$/, ""))) return null;
  if (isHome && !pastHero) return null;

  const handleShare = async () => setState(await shareCurrentPage());

  const label =
    state === SHARE_COPIED
      ? "Link copied"
      : state === SHARE_FAILED
        ? "Copy failed"
        : "Share with a friend";

  // Vertically centered on the right edge, and compact. The bottom corners are
  // both taken — the sticky "Book a free call" bar sits along the bottom and the
  // footer's Blog link sits bottom-left — so the middle-right keeps this clear
  // of both.
  return (
    <div className="fixed top-1/2 -translate-y-1/2 right-3 z-40 print:hidden">
      <button
        type="button"
        onClick={handleShare}
        aria-label={label}
        className="group flex items-center gap-1.5 rounded-full border border-white/15 bg-[#0f1011]/90 backdrop-blur-md px-3 py-2 text-white shadow-lg transition-all hover:border-orange-500/60 hover:text-orange-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-500"
      >
        {/* The Blender mark makes the pill read as "pass this Blender site
            on" rather than as a generic share widget bolted to any page.
            Decorative — the button's aria-label already carries the meaning,
            so an alt here would only repeat it to a screen reader. */}
        <img
          src="/blender.svg"
          alt=""
          aria-hidden="true"
          className="w-4 h-4 shrink-0"
        />
        {/* Hidden on small screens so the button stays clear of content. */}
        <span className="hidden sm:inline text-[11px] font-medium whitespace-nowrap">
          {label}
        </span>
        {state === SHARE_COPIED ? (
          <Check size={14} className="text-orange-500 shrink-0" />
        ) : (
          <Share2 size={14} className="shrink-0" />
        )}
      </button>
    </div>
  );
};

export default ShareButton;
