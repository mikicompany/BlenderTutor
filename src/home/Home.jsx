import React, { useRef, useState, useEffect } from "react";
import { Helmet } from "react-helmet-async";
import { motion } from "framer-motion";
import { ArrowRight } from "lucide-react";
import hero from "../assets/hero-bg-CMX9Xi5b.mp4";
import heroWebm from "../assets/hero-bg.webm";
import heroPoster from "../assets/hero-poster.jpg";
import Navbar from "../navbar/Navbar";
import Packages from "../packages/Packages";
import About from "../about/About";
import MeetYourTutor from "../tutors/MeetYourTutor";
import WorkCarousel from "../work/WorkCarousel";
import Testimonials from "../testimonials/Testimonials";
import FAQ from "../faq/FAQ";
import Footer from "../footer/Footer";
import FreeCallIncludes from "../booking/FreeCallIncludes";
import { BOOKING_URL, BOOKING_NOTE } from "../lib/links";

// Shared by the hero buttons so the fixed navbar does not cover the heading
// of whichever section is scrolled to.
const scrollToSection = (selector) => {
  const element = document.querySelector(selector);
  if (!element) return;
  const top = element.getBoundingClientRect().top + window.scrollY - 70;
  window.scrollTo({ top, behavior: "smooth" });
};

// Portrait shown beside the tutor's name in the hero. Left null on purpose:
// /tutors/miki-butler.jpg is only a 160px logo mark, not a photo, and a logo
// in the face slot reads as a placeholder. To switch it on, add a square
// portrait (at least 200x200) to public/tutors/ and set, for example:
//   const TUTOR_PORTRAIT = "/tutors/miki-butler-portrait.jpg";
const TUTOR_PORTRAIT = null;

// A number that counts up once, the first time it scrolls into view. Honours
// prefers-reduced-motion by showing the final figure immediately.
const StatCounter = ({ to, suffix = "", label, duration = 1400 }) => {
  const ref = useRef(null);
  // Starts at the REAL value, so the prerendered HTML, no-JS visitors, slow
  // connections and crawlers all see "18+" rather than "0+". The count-up is a
  // progressive enhancement layered on top once JS runs.
  const [val, setVal] = useState(to);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const reduce =
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce || typeof IntersectionObserver === "undefined") {
      setVal(to);
      return;
    }
    let raf;
    let started = false;
    const obs = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting || started) return;
          started = true;
          setVal(0); // rewind just before animating up to the real value
          const start = performance.now();
          const step = (now) => {
            const p = Math.min(1, (now - start) / duration);
            const eased = 1 - Math.pow(1 - p, 3); // ease-out cubic
            setVal(Math.round(eased * to));
            if (p < 1) raf = requestAnimationFrame(step);
          };
          raf = requestAnimationFrame(step);
        });
      },
      { threshold: 0.5 }
    );
    obs.observe(el);
    return () => {
      obs.disconnect();
      if (raf) cancelAnimationFrame(raf);
    };
  }, [to, duration]);

  return (
    <div ref={ref} className="flex flex-col items-center min-w-[72px]">
      <span className="text-2xl md:text-3xl font-bold text-orange-500 tabular-nums leading-none">
        {val}
        {suffix}
      </span>
      <span className="text-[10px] sm:text-[11px] uppercase tracking-wider text-gray-400 mt-1.5 text-center">
        {label}
      </span>
    </div>
  );
};

const Home = () => {
  const fadeInUp = {
    hidden: { opacity: 0, y: 30 },
    visible: {
      opacity: 1,
      y: 0,
      transition: { duration: 0.8, ease: "easeOut" },
    },
  };

  const container = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: { staggerChildren: 0.2 },
    },
  };

  // Deep links to a section — someone shares https://www.blendertutoring.com/#packages
  // — must land there on a cold load, not just when the link is clicked from
  // inside the site. The home sections mount after this component does, so a
  // hash present at load has no target yet; poll briefly for it, then smooth-
  // scroll with the same 70px navbar offset the in-page nav uses. Also handle
  // later hash changes (e.g. back/forward to a #section).
  useEffect(() => {
    const jumpToHash = () => {
      const hash = window.location.hash;
      if (!hash || hash.length < 2) return;
      let tries = 0;
      const tryScroll = () => {
        let el = null;
        try {
          el = document.querySelector(hash);
        } catch {
          return; // malformed hash, nothing to do
        }
        if (el) {
          const top = el.getBoundingClientRect().top + window.scrollY - 70;
          window.scrollTo({ top, behavior: "smooth" });
        } else if (tries++ < 25) {
          setTimeout(tryScroll, 100);
        }
      };
      setTimeout(tryScroll, 120);
    };
    jumpToHash();
    window.addEventListener("hashchange", jumpToHash);
    return () => window.removeEventListener("hashchange", jumpToHash);
  }, []);

  return (
    <div className="relative w-full">
      {/* Every route sets its own head tags through Helmet, so index.html can
          stay free of static copies that would otherwise duplicate them. */}
      <Helmet>
        <title>Blender Tutoring — 1:1 Online Blender Lessons</title>
        <meta
          name="description"
          content="Get Blender online tutoring. Learn modeling, sculpting, animation, shading, and rendering with beginner-friendly lessons and personalized teaching."
        />
        <link rel="canonical" href="https://www.blendertutoring.com/" />
        <meta property="og:title" content="Blender Tutoring — 1:1 Online Blender Lessons" />
        {/* Names the brand on its own, which is what Google reads as the
            site's entity name. Absent until now, while the domain said
            "blendertutoring" and the title said "BlenderTutor". */}
        <meta property="og:site_name" content="Blender Tutoring" />
        <meta
          property="og:description"
          content="Blender tutorials and personalized online tutoring. Learn 3D modeling, sculpting, animation and more — beginner friendly."
        />
        <meta property="og:url" content="https://www.blendertutoring.com/" />
        <meta property="og:type" content="website" />
        <meta property="og:image" content="https://www.blendertutoring.com/og-image.jpg" />
        <meta property="og:image:width" content="1200" />
        <meta property="og:image:height" content="630" />
        <meta property="og:image:alt" content="Blender Tutoring — master the complete Blender game art pipeline" />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content="Blender Tutoring – Blender 3D Tutorials & Online Tutoring" />
        <meta
          name="twitter:description"
          content="Blender tutorials and personalized online tutoring. Learn 3D modeling, sculpting, animation and more — beginner friendly."
        />
        <meta name="twitter:image" content="https://www.blendertutoring.com/og-image.jpg" />
      </Helmet>

      {/* --- FIXED BACKGROUND VIDEO --- */}
      <div className="fixed inset-0 w-full h-screen z-0">
        <video
          autoPlay
          muted
          loop
          playsInline
          // "auto" pulled the whole file down on every visit before the
          // visitor had done anything. The webm is small, but Safari and iOS
          // fall back to the 2MB mp4, and this is the page that has to load
          // fastest. "metadata" lets the browser decide.
          preload="metadata"
          // Shown instantly while the video loads (and if it never plays, e.g.
          // reduced-data mode) so the hero is never a blank black box on first
          // paint. The poster is the video's own first frame, ~20KB.
          poster={heroPoster}
          aria-hidden="true"
          className="h-full w-full object-cover"
        >
          <source src={heroWebm} type="video/webm" />
          <source src={hero} type="video/mp4" />
        </video>
        {/* Universal Overlay to keep text readable everywhere */}
        <div className="absolute inset-0 bg-black/75 z-10" />
      </div>

      {/* --- MAIN CONTENT LAYER --- */}
      <main className="relative z-20 w-full">
        <Navbar />

        {/* HERO SECTION — the id also gives the navbar logo's #hero link a
            real target, and lets click tracking name this section. */}
        {/* min-height rather than a fixed h-screen: with the tutor line added,
            a short phone would otherwise clip the buttons off the first
            screen. The top padding clears the fixed navbar. */}
        <section id="hero" className="min-h-[100svh] w-full flex flex-col items-center justify-center text-center px-6 pt-28 pb-16">
          <motion.div
            variants={container}
            initial="hidden"
            animate="visible"
            className="flex flex-col items-center"
          >
            <motion.h2
              variants={fadeInUp}
              className="uppercase tracking-[0.2em] text-[11px] md:text-[12px] mb-4 font-bold"
              style={{color: '#F37D16'}}
            >
              1-on-1 Blender Tutoring for 3D Modeling &amp; Game Art
            </motion.h2>

            {/* The promise leads. The brand is already in the navbar, the tab
                title and the logo, so the biggest text on the page is better
                spent on what a visitor actually gets. "Blender" stays in the
                h1 so the page keeps its main keyword. */}
            <motion.h1
              variants={fadeInUp}
              className="text-white text-4xl md:text-6xl font-bold leading-[1.1] mb-6 max-w-3xl"
            >
              Master the complete{" "}
              <span className="text-orange-500">Blender game art pipeline</span>
            </motion.h1>

            {/* States the offer outright on the first screen: what it is
                (1-on-1 3D art mentorship for games) and who it is from. */}
            <motion.p
              variants={fadeInUp}
              className="max-w-xl text-gray-100 text-base md:text-lg leading-relaxed mb-6"
            >
              One-on-one 3D art mentorship for video games — personal guidance
              from a working industry professional, from low-poly modeling to
              engine-ready exports. Taught live, one student at a time.
            </motion.p>

            {/* The person behind the offer. People hire a specific tutor, so
                the name and credentials sit in the first screen instead of
                four sections down. Everything here is already published in the
                Meet Your Tutor section and the credentials strip below. */}
            <motion.div
              variants={fadeInUp}
              className={`flex items-center gap-3 mb-9 ${
                TUTOR_PORTRAIT ? "text-left" : "text-center"
              }`}
            >
              {TUTOR_PORTRAIT && (
                <img
                  src={TUTOR_PORTRAIT}
                  alt="Miki Butler"
                  width="48"
                  height="48"
                  className="w-12 h-12 rounded-full object-cover border border-orange-500/60 shrink-0"
                />
              )}
              <p className="leading-snug">
                <span className="block text-white font-semibold text-[15px]">
                  Taught by Miki Butler
                </span>
                <span className="block text-gray-200 text-[13px]">
                  Senior Environment Artist · 18 years · Capcom, EA &amp; Ubisoft
                </span>
              </p>
            </motion.div>

            <motion.div
              variants={fadeInUp}
              className="flex flex-col md:flex-row gap-3 w-full md:w-auto items-center"
            >
              {/* The free call is the only conversion on the site, so it is the
                  primary action here rather than the pricing table. */}
              <a
                href={BOOKING_URL}
                target="_blank"
                rel="noreferrer"
                className="cta-sheen w-full md:w-auto inline-flex items-center justify-center gap-2 px-8 py-3.5 text-[15px] font-bold text-black rounded-xl transition-all hover:shadow-[0_0_20px_rgba(255,165,0,0.5)]"
                style={{ backgroundColor: "#F37D16" }}
              >
                Book a free 15-minute call <ArrowRight size={18} />
              </a>

              {/* Border and text lifted from gray-700 so the secondary button
                  is still readable over the video on a phone in daylight. */}
              <button
                onClick={() => scrollToSection("#about")}
                className="w-full md:w-auto px-7 py-3.5 text-[15px] bg-black/30 border border-gray-400 text-white rounded-xl transition-all hover:border-orange-500/60 hover:text-orange-400"
              >
                How it works
              </button>
            </motion.div>

            <motion.p
              variants={fadeInUp}
              className="text-gray-300 text-xs mt-5"
            >
              15 minutes · No cost · No commitment
            </motion.p>
            <motion.p
              variants={fadeInUp}
              className="text-gray-300 text-xs mt-2 mx-auto max-w-md leading-relaxed"
            >
              {BOOKING_NOTE}
            </motion.p>
          </motion.div>
        </section>

        {/* Credibility strip — the tutor's real production proof sat four
            sections below the hero, where a visitor decides. This surfaces it
            at the decision point, right under the first CTA. */}
        <section
          aria-label="Credentials"
          className="border-y border-white/10 bg-white/[0.02] py-7 px-6"
        >
          <div className="max-w-5xl mx-auto flex items-center justify-center gap-10 sm:gap-20 mb-6">
            <StatCounter to={18} suffix="+" label="Years in games" />
            <StatCounter to={5} label="AAA studios" />
            <StatCounter to={100} suffix="%" label="1-on-1" />
          </div>

          <div className="max-w-5xl mx-auto flex flex-col sm:flex-row flex-wrap items-center justify-center gap-x-5 gap-y-2 text-center text-[13px] text-gray-400">
            <span className="font-semibold text-gray-200">
              Taught by a Senior Environment Artist · 18 years in games
            </span>
            <span className="hidden sm:inline text-gray-600" aria-hidden="true">•</span>
            <span>
              Shipped titles at{" "}
              <span className="text-gray-300">
                Capcom, EA, Ubisoft, Offworld Industries &amp; Next Level Games
              </span>
            </span>
            <span className="hidden sm:inline text-gray-600" aria-hidden="true">•</span>
            <span>
              Mentor at <span className="text-gray-300">Think Tank</span>
            </span>
          </div>
        </section>

        {/* What the free call includes, right after the first screen: the
            question at the booking button is "review or sales pitch?", so the
            answer sits one scroll below it instead of inside the FAQ. */}
        <FreeCallIncludes />

        {/* Order matters here: what you get, then who teaches it, then what it
            costs. Pricing used to sit directly under the hero, which asked
            visitors to judge the price before they knew what they were buying. */}
        <section id="about">
          <About />
        </section>

        <section id="tutors">
          <MeetYourTutor />
        </section>

        {/* Directly after the tutor, where it backs up who they just read
            about rather than floating as a separate credential. */}
        <section id="work">
          <WorkCarousel />
        </section>

        {/* Social proof sits right before the price, so visitors meet the ask
            having just seen what other students got out of it. */}
        <section id="testimonials">
          <Testimonials />
        </section>

        {/* Note: Ensure the Packages component background is set to transparent! */}
        <section id="packages">
          <Packages />
        </section>

        {/* Objection-handling FAQ right after the price: visitors who hesitated
            at the pricing meet the answers to their doubts, then a final CTA. */}
        <section id="faq">
          <FAQ />
        </section>

        <Footer />
      </main>
    </div>
  );
};

export default Home;
