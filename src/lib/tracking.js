// Booking-click tracking.
//
// The site is static on GitHub Pages, so there is no server to post to. That
// leaves two places a click can go, and both are wired here:
//
//   1. dataLayer — Google Tag Manager is already on every page. Pushing an
//      event costs nothing, works whether or not a tag is configured yet, and
//      lets GA4 (or anything else added to the container later) pick it up
//      without another deploy.
//
//   2. A webhook, if one is configured — the only way to get an actual
//      notification rather than a number on a dashboard.
//
// Note this counts *clicks*, not bookings. Calendly already reports bookings.
// The value here is the gap between the two: how many people reach the
// booking page and never finish.

const WEBHOOK = import.meta.env.VITE_BOOKING_WEBHOOK || ""

// PostHog gets the same events as GA4 so the admin panel can show leads and
// clicks next to traffic. Only the non-personal properties already sent to GA4
// are passed (page, section, button label, item, amount): never an email or
// a name. PostHog queues calls made before its script has loaded, and a bot or
// automated browser is skipped so test crawls do not pollute the numbers.
function phCapture(event, props) {
  try {
    if (navigator.webdriver) return
    if (window.posthog && typeof window.posthog.capture === "function") {
      window.posthog.capture(event, props || {})
    }
  } catch {
    // Tracking must never break the page.
  }
}

// Where on the page the click came from, so the numbers can say which button
// is doing the work — the hero, the pricing cards, the footer — rather than
// just giving one undifferentiated total.
function describe(anchor) {
  // Ordered most specific first. The nav and footer sit outside the page's
  // sections, so without the two landmark checks their buttons would fall
  // through to whatever the last guess was and misreport where clicks came
  // from — which is the one thing this data exists to answer.
  const section = anchor.closest("section[id]")
  const where = section
    ? section.id
    : anchor.closest("footer")
      ? "footer"
      : anchor.closest("nav")
        ? "navbar"
        : "page"

  return {
    label: (anchor.textContent || "").trim().slice(0, 60) || "unlabelled",
    section: where,
    page: window.location.pathname,
  }
}

// A Discord webhook takes JSON with a `content` string, not form fields, and
// its execute endpoint is CORS-enabled, so the browser can POST to it directly
// and the message appears in the channel instantly.
function isDiscord(url) {
  return /discord(app)?\.com\/api\/webhooks\//.test(url)
}

function discordContent(fields) {
  const when = new Date()
  const title = fields._subject ? `🔔 **${fields._subject}**` : "🔔 **New site event**"
  const lines = Object.entries(fields)
    .filter(([k]) => !k.startsWith("_"))
    .map(([k, v]) => `**${k}:** ${v}`)
  lines.push(`**when:** ${when.toLocaleString("en-CA", { timeZone: "America/Vancouver" })}`)
  if (document.referrer) lines.push(`**from:** ${document.referrer}`)
  return JSON.stringify({ content: [title, ...lines].join("\n").slice(0, 1900) })
}

// Form-encoded rather than JSON, for two reasons. It is CORS-safelisted, so
// the request goes without a preflight that sendBeacon cannot perform; and
// form-to-email services turn each field into a line of the email, so the
// message arrives readable instead of as a wall of JSON. Zapier and Make
// parse the same encoding, so one format serves every likely receiver.
// Awaited variant, for the booking form. Tracking can be fire-and-forget;
// a booking cannot — somebody is waiting to be told whether it worked.
//
// The response is opaque under no-cors, so a resolved promise means the
// request left the browser, not that the far end accepted it. That is the
// most a static site can honestly know, and the booking UI is worded to
// match rather than claiming a confirmation it cannot have.
export async function postAwait(fields) {
  if (!WEBHOOK) throw new Error("no webhook configured")

  if (isDiscord(WEBHOOK)) {
    await fetch(WEBHOOK, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: discordContent(fields),
      keepalive: true,
    })
    return true
  }

  const when = new Date()
  const body = new URLSearchParams({
    _captcha: "false",
    _template: "table",
    ...fields,
    time: when.toLocaleString("en-CA", { timeZone: "America/Vancouver" }),
    time_utc: when.toISOString(),
    referrer: document.referrer || "direct",
  }).toString()

  await fetch(WEBHOOK, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
    mode: "no-cors",
  })
  return true
}

function post(fields) {
  if (!WEBHOOK) return false

  if (isDiscord(WEBHOOK)) {
    try {
      fetch(WEBHOOK, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: discordContent(fields),
        keepalive: true,
      }).catch(() => {})
    } catch {
      // Tracking must never interfere with the click that triggered it.
    }
    return
  }

  const when = new Date()
  const body = new URLSearchParams({
    // Underscore-prefixed keys are instructions to form-to-email services and
    // are ignored by everything else.
    _captcha: "false",
    _template: "table",
    ...fields,
    time: when.toLocaleString("en-CA", { timeZone: "America/Vancouver" }),
    time_utc: when.toISOString(),
    // Where the visitor came from is the part that turns a notification into
    // something actionable — it says which channel is actually working.
    referrer: document.referrer || "direct",
  }).toString()

  // sendBeacon survives the page being left, which a plain fetch may not.
  try {
    if (navigator.sendBeacon) {
      navigator.sendBeacon(
        WEBHOOK,
        new Blob([body], { type: "application/x-www-form-urlencoded" })
      )
    } else {
      fetch(WEBHOOK, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body,
        keepalive: true,
        mode: "no-cors",
      })
    }
  } catch {
    // Tracking must never interfere with the click that triggered it.
  }
}

export function trackBookingClick(anchor) {
  const detail = describe(anchor)

  // GTM reads this array. Creating it if absent means the push survives the
  // container being slow, blocked, or not yet configured.
  window.dataLayer = window.dataLayer || []
  window.dataLayer.push({ event: "book_call_click", ...detail })
  phCapture("book_call_click", detail)

  post({
    _subject: `Book a call clicked — ${detail.section}`,
    button: detail.label,
    section: detail.section,
    page: detail.page,
  })
}

// The call-to-action at the foot of every article points at the pricing
// section, not at Calendly, so trackBookingClick never saw it. That left the
// one question the blog exists to answer — does any of this reading turn into
// an enquiry — with no data behind it at all.
//
// Deliberately a separate event rather than folding into book_call_click: a
// reader moving from an article to the pricing section has not asked for a
// call yet, and merging the two would inflate the booking number with
// something softer.
//
// No webhook here either. Booking and payment clicks are worth an email
// because somebody may be waiting; this is a counting metric, and mailing one
// per click would bury the notifications that matter.
export function trackPackagesCtaClick(anchor) {
  const detail = describe(anchor)

  window.dataLayer = window.dataLayer || []
  window.dataLayer.push({ event: "packages_cta_click", ...detail })
  phCapture("packages_cta_click", detail)
}

// Someone reaching for a payment button is the most consequential click on
// the site, and unlike a booking there is no Calendly to report it. If the
// payment never lands, the gap between this and the money arriving is the
// only signal that something went wrong at the checkout.
export function trackPaymentClick({ item, method, name }) {
  window.dataLayer = window.dataLayer || []
  window.dataLayer.push({
    event: "payment_click",
    item: item.id,
    method,
    value: item.amount,
    currency: "USD",
  })
  phCapture("payment_click", { item: item.id, method, value: item.amount, currency: "USD" })

  post({
    _subject: `Payment started — ${item.name} ($${item.amount} USD)`,
    item: item.name,
    amount: `$${item.amount} USD`,
    method,
    // Set when the link was personalised with ?name=, which is the only clue
    // the page has about who is paying.
    sent_to: name || "not specified",
    page: window.location.pathname,
  })
}

// Generic dataLayer event for the lead-measurement events (newsletter_signup,
// generate_lead, quiz_complete, ...). GA4 only counts a lead if the event is
// marked as a key event in GA4 itself; this just makes sure it is sent.
export function trackEvent(event, params = {}) {
  try {
    window.dataLayer = window.dataLayer || []
    window.dataLayer.push({ event, ...params })
    phCapture(event, params)
  } catch {
    // Tracking must never break the page.
  }
}
