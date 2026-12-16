import { useEffect, useState } from "react";
import hero from "../assets/hero-bg-CMX9Xi5b.mp4";
import heroWebm from "../assets/hero-bg.webm";
import heroPoster from "../assets/hero-poster.jpg";

// The home page's looping background, reused behind the blog list and every
// post. Built so it can't cost the page anything that matters for SEO or trust:
//  - The prerendered HTML contains only the ~20KB poster as a CSS background,
//    never the <video>, so crawlers and first paint see a static, instant page
//    (no effect on LCP/CLS: it is fixed-position and out of flow).
//  - The <video> is mounted only after the page has loaded and the browser is
//    idle, and only when it is appropriate: not with reduced-motion, not with
//    Save-Data, not on 2G/3G connections. Those visitors keep the still poster.
//  - A heavy dark overlay keeps article text fully legible (contrast stays high).
//  - aria-hidden and decorative: no content, no captions needed.
const BlogBackdrop = () => {
  const [play, setPlay] = useState(false);

  useEffect(() => {
    const nav = navigator;
    const conn = nav.connection || {};
    const slow = conn.saveData || /^(slow-2g|2g|3g)$/.test(conn.effectiveType || "");
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    // navigator.webdriver: the prerender step (and other automation) keeps the
    // static poster so the saved HTML never contains a <video>.
    if (slow || reduced || nav.webdriver) return;
    let cancelled = false;
    const start = () => { if (!cancelled) setPlay(true); };
    const idle = () => ("requestIdleCallback" in window
      ? window.requestIdleCallback(start, { timeout: 3000 })
      : setTimeout(start, 1500));
    if (document.readyState === "complete") idle();
    else window.addEventListener("load", idle, { once: true });
    return () => { cancelled = true; window.removeEventListener("load", idle); };
  }, []);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 bg-black bg-cover bg-center"
      style={{ backgroundImage: `url(${heroPoster})` }}
    >
      {play && (
        <video
          autoPlay
          muted
          loop
          playsInline
          preload="none"
          poster={heroPoster}
          className="h-full w-full object-cover"
        >
          <source src={heroWebm} type="video/webm" />
          <source src={hero} type="video/mp4" />
        </video>
      )}
      <div className="absolute inset-0 bg-black/80" />
    </div>
  );
};

export default BlogBackdrop;
