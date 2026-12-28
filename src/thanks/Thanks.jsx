import { useEffect } from "react"
import { Link } from "react-router-dom"
import { Helmet } from "react-helmet-async"
import Navbar from "../navbar/Navbar"
import Footer from "../footer/Footer"
import { trackEvent } from "../lib/tracking"

// Where Calendly sends people after they book (set "redirect after booking"
// to https://www.blendertutoring.com/thanks in Calendly). It exists so a real
// booking can be counted: the booking itself happens on calendly.com, which the
// site cannot see. Not in the sitemap and noindex, like /pay.
const Thanks = () => {
  useEffect(() => {
    // Once per browser session, so a refresh does not count a second lead.
    try {
      if (sessionStorage.getItem("lead_booked")) return
      sessionStorage.setItem("lead_booked", "1")
    } catch {
      // Storage blocked: count it anyway.
    }
    trackEvent("generate_lead", { lead_source: "calendly_booking", lead_type: "booked_call" })
    trackEvent("booking_confirmed", { page: "/thanks" })
  }, [])

  return (
    <div className="relative w-full min-h-screen bg-black text-white">
      <Helmet>
        <title>You're booked | Blender Tutoring</title>
        <meta name="robots" content="noindex, nofollow" />
        <link rel="canonical" href="https://www.blendertutoring.com/thanks" />
      </Helmet>
      <Navbar />
      <main className="max-w-2xl mx-auto px-6 py-28">
        <p className="text-orange-400 text-xs font-semibold tracking-widest uppercase mb-3">Booked</p>
        <h1 className="text-4xl font-bold mb-4">You're booked. Here is what to bring.</h1>
        <div className="mb-8 rounded-2xl border border-orange-400/50 bg-orange-400/[0.08] p-5">
          <p className="text-orange-400 text-[11px] font-semibold tracking-widest uppercase mb-1.5">One more step</p>
          <p className="font-semibold mb-1">Open your email and confirm your call</p>
          <p className="text-sm text-gray-300 leading-relaxed">
            Calendly has just emailed you a confirmation link. If you don't confirm, the call is cancelled. Check your spam folder if you can't see it.
          </p>
        </div>
        <p className="text-gray-300 leading-relaxed mb-8">
          You will get a calendar invite and an email from Calendly. To make the 15 minutes count:
        </p>
        <ul className="space-y-3 text-gray-300 mb-10 list-disc pl-5">
          <li>Have your <code className="text-orange-300">.blend</code> file (or a screenshot) ready if you are stuck on something specific.</li>
          <li>Think of one thing you want to be able to do in three months.</li>
          <li>Tell me which version of Blender you use.</li>
        </ul>
        <div className="flex flex-wrap gap-3">
          <Link to="/blog" className="px-5 py-3 rounded-xl border border-white/15 hover:border-orange-400/50">Read the guides while you wait</Link>
          <Link to="/free" className="px-5 py-3 rounded-xl border border-white/15 hover:border-orange-400/50">Try the free tools</Link>
        </div>
      </main>
      <Footer />
    </div>
  )
}

export default Thanks
