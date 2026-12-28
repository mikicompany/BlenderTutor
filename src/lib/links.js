// The intro call is the only conversion on the site, so its URL appears in the
// navbar, the hero, the pricing cards and the footer. Keeping it in one place
// means a change to the Calendly handle does not have to be found in six files.
//
// This is the FREE 15-minute call only. The paid session is booked on the
// site's own calendar — see lib/availability.js — which is why there is no
// second Calendly link here any more.
// Links straight to the free 15-minute call event, not the Calendly landing
// page — one less click and no "which event?" decision at the conversion point.
export const BOOKING_URL = "https://calendly.com/blendertutoring-info/30min"

// Shared by every booking button so the wording stays consistent — and says
// "free", which is the part that makes people click.
export const BOOKING_LABEL = "Book a free call"

// Shown next to every booking button and on /thanks. Calendly emails a confirm
// link after booking; an unconfirmed call is cancelled. One string, so the
// wording cannot drift between pages.
export const BOOKING_NOTE =
  "Check your email after booking and click Calendly's confirm link. Unconfirmed calls are cancelled."
