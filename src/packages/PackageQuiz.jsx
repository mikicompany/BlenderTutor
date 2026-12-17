import React, { useState } from "react";
import { Sparkles, RotateCcw, ArrowLeft } from "lucide-react";
import { BOOKING_URL } from "../lib/links";

// "Which package is right for me?" — three questions, one recommendation.
//
// It exists for the visitor who is interested but not ready to book a live
// call: instead of staring at three cards and guessing, they get a specific
// next step. It only ever recommends one of the three real packages, and every
// recommendation ends at the same free intro call as the cards do.
//
// Prices here are display strings; the numbers that are actually charged live
// in lib/payments.js (ITEMS). Keep them in step with Packages.jsx.

const QUESTIONS = [
  {
    id: "level",
    title: "Where are you with Blender right now?",
    options: [
      { value: "new", label: "Brand new", hint: "Haven't really started, or just the donut" },
      { value: "basics", label: "I know the basics", hint: "I can model simple things but get stuck" },
      { value: "comfortable", label: "Fairly comfortable", hint: "I build my own projects" },
    ],
  },
  {
    id: "goal",
    title: "What do you want to walk away with?",
    options: [
      { value: "unstuck", label: "Get unstuck / learn the workflow", hint: "Answers, direction, a plan" },
      { value: "prop", label: "A game-ready prop for my portfolio", hint: "One polished asset, start to finish" },
      { value: "scene", label: "A full portfolio scene", hint: "A complete environment, studio-style" },
      { value: "unsure", label: "Not sure yet", hint: "Point me somewhere sensible" },
    ],
  },
  {
    id: "timeline",
    title: "How soon do you want results?",
    options: [
      { value: "exploring", label: "Just exploring", hint: "No deadline" },
      { value: "weeks", label: "In the next few weeks", hint: "I want steady progress" },
      { value: "job", label: "I'm applying for jobs soon", hint: "I need portfolio pieces" },
    ],
  },
];

const RESULTS = {
  starter: {
    name: "Starter",
    price: "$49",
    unit: "one 1-hour session",
    item: "session",
  },
  prop: {
    name: "Portfolio Prop",
    price: "$349",
    unit: "8 sessions",
    item: "prop",
  },
  scene: {
    name: "Portfolio Scene",
    price: "$679",
    unit: "16 sessions",
    item: "scene",
  },
};

// Pure and exported so the rules can be tested without rendering anything.
// The goal decides most of it; experience and timeline settle the ambiguous
// cases and keep us from selling a beginner a package they would struggle to
// use (the Scene tier builds on the Prop tier, so a newcomer starts there).
export function recommend({ level, goal, timeline }) {
  if (goal === "unstuck") {
    return {
      id: "starter",
      why: "You want direction and answers, not a finished piece yet. One session shows how we work together — and if you later want a portfolio piece, it counts toward the next step.",
    };
  }
  if (goal === "prop") {
    return {
      id: "prop",
      why: "One polished, game-ready prop is exactly what this package is built around: modeling, UVs, texturing and feedback between sessions, ending with a portfolio piece.",
    };
  }
  if (goal === "scene") {
    if (level === "new") {
      return {
        id: "prop",
        why: "A full scene is the right destination, but it builds on prop skills. Start with the Portfolio Prop — you'll finish a real portfolio piece and be ready to step up to the Scene.",
      };
    }
    return {
      id: "scene",
      why: "You want a complete environment and you already have a foundation. Sixteen sessions covers composition, set dressing, lighting and an engine-ready export.",
    };
  }
  // "Not sure yet" — let experience and urgency decide.
  if (timeline === "exploring") {
    return {
      id: "starter",
      why: "With no deadline, the lowest-pressure move is a single session to see what fits. No commitment, and you leave with a clear plan.",
    };
  }
  if (timeline === "job" && level !== "new") {
    return {
      id: "scene",
      why: "You're aiming at jobs and you're past the beginner stage. A full portfolio scene is the strongest single piece you can show a studio.",
    };
  }
  return {
    id: "prop",
    why: "A portfolio prop is the best balance: a concrete, finished piece in eight sessions, and a solid base for anything larger later.",
  };
}

// Best-effort analytics. The quiz must never break because a tracker is
// blocked, so every call is guarded.
function track(event, props) {
  try {
    if (window.posthog && window.posthog.capture) window.posthog.capture(event, props);
  } catch (e) {
    /* ignore */
  }
  try {
    if (window.gtag) window.gtag("event", event, props);
  } catch (e) {
    /* ignore */
  }
}

const PackageQuiz = ({ onResult }) => {
  const [answers, setAnswers] = useState({});
  const [step, setStep] = useState(0);
  const [result, setResult] = useState(null);

  const q = QUESTIONS[step];

  const choose = (value) => {
    const next = { ...answers, [q.id]: value };
    setAnswers(next);
    if (step < QUESTIONS.length - 1) {
      setStep(step + 1);
      return;
    }
    const rec = recommend(next);
    setResult(rec);
    if (onResult) onResult(rec.id);
    track("package_quiz_result", { ...next, recommended: rec.id });
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push({ event: "quiz_complete", recommended: rec.id });
  };

  const back = () => setStep(Math.max(0, step - 1));

  const restart = () => {
    setAnswers({});
    setStep(0);
    setResult(null);
    if (onResult) onResult(null);
  };

  const shell =
    "max-w-2xl mx-auto mb-12 rounded-xl border border-orange-500/25 bg-orange-500/[0.05] p-6 text-left";

  if (result) {
    const r = RESULTS[result.id];
    return (
      <div className={shell} role="status" aria-live="polite">
        <div className="flex items-center gap-2 text-orange-500 text-[10px] font-bold uppercase tracking-[0.25em] mb-3">
          <Sparkles size={14} /> Your match
        </div>
        <h4 className="text-2xl font-bold mb-1">
          {r.name}{" "}
          <span className="text-orange-500">{r.price}</span>
          <span className="block sm:inline text-gray-500 text-sm font-normal sm:ml-2 mt-1 sm:mt-0">
            {r.unit}
          </span>
        </h4>
        <p className="text-gray-300 text-sm leading-relaxed mt-3">{result.why}</p>
        <div className="flex flex-col sm:flex-row gap-3 mt-5">
          <a
            href={BOOKING_URL}
            target="_blank"
            rel="noreferrer"
            onClick={() => track("package_quiz_book_click", { recommended: result.id })}
            className="flex-1 text-center py-3 rounded-lg text-sm font-bold bg-orange-500 text-black hover:bg-orange-600 transition-colors"
          >
            Book a free 15-minute call
          </a>
          <a
            href={`/pay?item=${r.item}`}
            onClick={() => track("package_quiz_pay_click", { recommended: result.id })}
            className="flex-1 text-center py-3 rounded-lg text-sm font-semibold bg-white/5 border border-white/10 text-white hover:bg-white/10 transition-colors"
          >
            Or pay for {r.name} now
          </a>
        </div>
        <button
          type="button"
          onClick={restart}
          className="mt-4 inline-flex items-center gap-1.5 text-xs text-gray-400 hover:text-white transition-colors"
        >
          <RotateCcw size={12} /> Start over
        </button>
      </div>
    );
  }

  return (
    <div className={shell}>
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2 text-orange-500 text-[10px] font-bold uppercase tracking-[0.25em]">
          <Sparkles size={14} /> Not sure which to pick?
        </div>
        <span className="text-gray-500 text-xs">
          Question {step + 1} of {QUESTIONS.length}
        </span>
      </div>

      <div
        className="h-1 rounded-full bg-white/10 mb-5 overflow-hidden"
        aria-hidden="true"
      >
        <div
          className="h-full bg-orange-500 transition-all"
          style={{ width: `${((step + 1) / QUESTIONS.length) * 100}%` }}
        />
      </div>

      <h4 className="text-lg font-bold mb-4">{q.title}</h4>
      <div className="grid gap-2.5">
        {q.options.map((o) => (
          <button
            key={o.value}
            type="button"
            onClick={() => choose(o.value)}
            aria-pressed={answers[q.id] === o.value}
            className={`text-left rounded-lg border px-4 py-3 transition-colors ${
              answers[q.id] === o.value
                ? "border-orange-500 bg-orange-500/10"
                : "border-white/10 bg-white/[0.03] hover:border-orange-500/50 hover:bg-white/[0.06]"
            }`}
          >
            <span className="block text-sm font-semibold text-white">{o.label}</span>
            <span className="block text-xs text-gray-400 mt-0.5">{o.hint}</span>
          </button>
        ))}
      </div>

      {step > 0 && (
        <button
          type="button"
          onClick={back}
          className="mt-4 inline-flex items-center gap-1.5 text-xs text-gray-400 hover:text-white transition-colors"
        >
          <ArrowLeft size={12} /> Back
        </button>
      )}
    </div>
  );
};

export default PackageQuiz;
