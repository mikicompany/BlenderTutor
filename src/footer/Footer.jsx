import React from "react";
import { motion } from "framer-motion";
import { ArrowRight, Mail } from "lucide-react";
import { Link } from "react-router-dom";
import { BOOKING_URL, BOOKING_LABEL } from "../lib/links";

const Footer = () => {
  return (
<footer className="relative z-20 bg-transparent text-white pt-24 pb-10">

  {/* Centered Content */}
  <div className="max-w-4xl mx-auto text-center px-6">
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      className="mb-32"
    >
      <h2 className="text-4xl md:text-5xl font-bold mb-6">
        Ready to <span className="text-orange-500">create</span>?
      </h2>

      <div className="text-gray-400 text-sm md:text-base mb-10 max-w-lg mx-auto space-y-4 leading-relaxed">
        <p>
          Book a free 15-minute intro call and take the first step toward
          building something that’s truly yours. We’ll talk about your goals,
          your interests, and the kind of projects you’ve always wanted to
          bring to life—and map out a clear path forward together.
        </p>
        <p>
          During the call, you’ll meet your mentor, ask questions, and get a
          feel for how the process works.
        </p>
        <p>
          After the intro call, you’ll continue working together step by step
          to create your own project from start to finish—something real you
          can show, share, and be proud of.
        </p>
        <p className="text-gray-300">Let’s turn your ideas into something tangible.</p>
      </div>

      <motion.button
        whileHover={{ opacity: 0.9 }}
        className="cta-sheen text-black font-bold rounded-lg inline-flex items-center gap-2"
        style={{ backgroundColor: "#F37D16", padding: "8px 32px" }}
      >
        <a
          href={BOOKING_URL}
          className="flex items-center"
          target="_blank"
          rel="noreferrer"
        >
          {BOOKING_LABEL} <ArrowRight size={18} />
        </a>
      </motion.button>
    </motion.div>
  </div>

  {/* CONTACT — the call suits people ready to start; this is for everyone
      with a question first, who would otherwise just leave. */}
  <div className="max-w-4xl mx-auto px-6 text-center mb-20">
    <h2 className="text-orange-500 uppercase tracking-[0.3em] text-[10px] font-bold mb-3">
      Contact
    </h2>
    <p className="text-gray-400 text-sm mb-5 max-w-md mx-auto leading-relaxed">
      Not ready to book? Ask anything about the packages, your project, or
      whether tutoring is the right fit.
    </p>
    <a
      href="mailto:info@blendertutoring.com"
      className="inline-flex items-center gap-2 text-white hover:text-orange-400 transition-colors font-medium"
    >
      <Mail size={17} className="text-orange-500" />
      info@blendertutoring.com
    </a>
  </div>

  {/* FULL WIDTH BOTTOM BAR */}
  {/* px-6 up to md: the unconditional px-32 left roughly 130px of usable
      width on a phone and crushed this row. */}
  <div className="border-t border-white/10 pt-12 px-6 md:px-32 flex flex-col md:flex-row justify-between items-center gap-4 text-[12px] text-gray-500">
    <p>© 2026 Blender Tutor. All rights reserved.</p>

    <div className="flex flex-wrap justify-center gap-x-6 gap-y-2">
      <Link to="/blog" className="hover:text-white transition-colors">
        Blog
      </Link>
      <Link to="/glossary" className="hover:text-white transition-colors">
        Glossary
      </Link>
      <Link to="/blender-troubleshooting" className="hover:text-white transition-colors">
        Troubleshooting
      </Link>
      <Link to="/blender-ai-tools" className="hover:text-white transition-colors">
        AI tools
      </Link>
      <Link to="/credits" className="hover:text-white transition-colors">
        Image credits
      </Link>
      <a
        href="/blender-theme-maker/"
        className="hover:text-white transition-colors"
      >
        Theme Maker
      </a>
      <a href="/lava/" className="hover:text-white transition-colors">
        Lava
      </a>
      <a href="/free" className="hover:text-white transition-colors">
        Free Tools
      </a>

      <Link to="/radar" className="hover:text-white transition-colors">
        The Radar
      </Link>
      <Link to="/privacy" className="hover:text-white transition-colors">
        Privacy
      </Link>
      <Link to="/terms" className="hover:text-white transition-colors">
        Terms
      </Link>
    </div>
  </div>

</footer>
  );
};

export default Footer;
