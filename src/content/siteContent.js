// Editable home-page content, kept in one place so it can be managed from the
// admin panel and synced here in a single file.
//
// ── HOW SYNC WORKS ──────────────────────────────────────────────────────────
// The admin panel stores the same shape in its database (collection
// "siteContent", doc "home": { cards: [...], carousel: [...] }). The site is
// static and cannot read that database directly, so edits made in the panel are
// applied here by hand (Claude reads the panel's data and overwrites this file,
// then the build deploys it). Keep the field names below in step with the panel.
// ────────────────────────────────────────────────────────────────────────────

// The four "specialties" cards on the home page (src/about/About.jsx).
//   icon — a key from src/content/cardIcons.jsx (the panel's icon picker uses
//          the same keys), so changing an icon is a one-word change here.
export const siteCards = [
  {
    title: "Game Assets",
    desc: "Characters, props & environment art",
    icon: "gamepad",
  },
  {
    title: "3D Modeling",
    desc: "Low-poly to high-poly workflows",
    icon: "cube",
  },
  {
    title: "Animation",
    desc: "Game-ready rigging & motion",
    icon: "bones",
  },
  {
    title: "Real-Time",
    desc: "EEVEE, baking & optimization",
    icon: "bolt",
  },
];

// The "Recent work" carousel (src/work/WorkCarousel.jsx).
//   link — optional. When set, the whole card becomes a link to that URL
//          (opens in a new tab). Leave empty/undefined for a non-clickable card.
export const PORTFOLIO_URL = "https://mikibutler.ca/work.html";

export const carouselPieces = [
  {
    img: "https://cdnb.artstation.com/p/assets/images/images/063/045/963/4k/miki-butler-starshiptroopers-extermination-lookout-miki-butler-02.jpg?1684570986",
    title: "Lookout",
    meta: "Starship Troopers: Extermination · Environment Art",
    alt: "Lookout environment from Starship Troopers: Extermination",
    link: PORTFOLIO_URL,
  },
  {
    img: "https://cdna.artstation.com/p/assets/images/images/063/425/778/4k/miki-butler-ste-showcase-mikibutler-caverox-08.jpg?1685504021",
    title: "Cave Road",
    meta: "Starship Troopers: Extermination · Environment Art",
    alt: "Cave road environment from Starship Troopers: Extermination",
    link: PORTFOLIO_URL,
  },
  {
    img: "https://cdna.artstation.com/p/assets/images/images/063/045/640/4k/miki-butler-starshiptroopers-extermination-garrison-gate-miki-butler-02.jpg?1684570080",
    title: "Garrison Gate",
    meta: "Starship Troopers: Extermination · Environment Art",
    alt: "Garrison gate structure from Starship Troopers: Extermination",
    link: PORTFOLIO_URL,
  },
  {
    img: "https://cdna.artstation.com/p/assets/images/images/063/045/584/4k/miki-butler-starshiptroopers-extermination-ucf-statue-miki-butler-01.jpg?1684569850",
    title: "UCF Statue",
    meta: "Starship Troopers: Extermination · Prop Art",
    alt: "UCF statue prop from Starship Troopers: Extermination",
    link: PORTFOLIO_URL,
  },
];
