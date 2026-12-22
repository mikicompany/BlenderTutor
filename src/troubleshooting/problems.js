// The symptom list for /blender-troubleshooting. Each "cause" is a short summary of
// what the linked guide itself says (taken from that guide's own opening answer),
// so the hub never claims anything the guides do not.
export const PROBLEM_GROUPS = [
  {
    id: "looks-wrong",
    title: "It looks wrong",
    intro: "The model or material is there, but it does not look the way it should.",
    items: [
      {
        symptom: "Black patches, smudges or a grey band on my model",
        cause:
          "Six different causes look alike. The guide lists them in the order worth checking, starting with which way the faces point, and covers what Blender 4.1 changed.",
        slug: "blender-shading-artifacts",
      },
      {
        symptom: "My texture is magenta, grey or not showing at all",
        cause:
          "Five different problems all look like a missing texture. Magenta, flat grey and one solid color each mean something different, so read the symptom first.",
        slug: "blender-texture-not-showing",
      },
      {
        symptom: "My render looks flat",
        cause:
          "Flat renders are a lighting problem, not a modeling one. The guide has the greyscale test, the four usual causes and a three-point setup that reliably works.",
        slug: "blender-render-looks-flat",
      },
      {
        symptom: "My materials look like plastic",
        cause:
          "Four fixable causes, starting with a color space checkbox that quietly ruins every data map. It also covers what changed in the Principled BSDF in Blender 4.0.",
        slug: "blender-materials-look-like-plastic",
      },
      {
        symptom: "One texture is crisp and the next one is blurry",
        cause:
          "That is texel density: texture pixels per unit of surface. The guide explains the standard values and how to keep it even.",
        slug: "texel-density-blender",
      },
      {
        symptom: "My hard-surface model shades dirty or pinched",
        cause:
          "Mark the hard edges, bevel the edges that should catch light, then use a Weighted Normal modifier with Keep Sharp. In Blender 4.1 and newer there is no Auto Smooth checkbox.",
        slug: "blender-custom-normals-weighted-normal",
      },
      {
        symptom: "My model subdivides or deforms strangely",
        cause:
          "Topology decides whether a model subdivides, deforms, shades and unwraps cleanly. The guide shows what good topology looks like and the rules to follow.",
        slug: "good-vs-bad-topology",
      },
    ],
  },
  {
    id: "renders-speed",
    title: "Renders and speed",
    intro: "Noisy images, a laggy viewport, or a feature that will not show up.",
    items: [
      {
        symptom: "My render is noisy",
        cause:
          "Noise comes in four kinds (even grain, fireflies, caustics and many-light noise) and each has a different fix. Raising samples is usually the wrong first move.",
        slug: "blender-render-noisy-fix",
      },
      {
        symptom: "Blender is slow, laggy or freezing",
        cause:
          "\u201cBlender is slow\u201d is really three problems: slow all the time, freezing then recovering, or slow in only one mode. Work out which you have first.",
        slug: "blender-running-slow",
      },
      {
        symptom: "DLSS is missing or greyed out",
        cause:
          "Usually Blender is older than 5.3, the GPU is not an NVIDIA RTX card, the driver is old, Cycles is not set to OptiX, or Blender is running on the wrong GPU.",
        slug: "blender-dlss-not-working",
      },
    ],
  },
  {
    id: "rigging",
    title: "Rigging and animation",
    intro: "A character that bends the wrong way.",
    items: [
      {
        symptom: "My rig deforms badly",
        cause:
          "Most weight-painting pain is not a painting problem. The guide covers the mesh, the scale and the normalization to fix first, and why the candy-wrapper effect needs a bone.",
        slug: "blender-rig-deforms-badly",
      },
    ],
  },
  {
    id: "engines",
    title: "Game engines and export",
    intro: "Things that look fine in Blender and wrong everywhere else.",
    items: [
      {
        symptom: "My FBX is 100 times too big or lying on its side",
        cause:
          "The guide explains why every tutorial gives different export settings, and gives a two-minute test that settles it.",
        slug: "blender-fbx-export-scale-rotation",
      },
      {
        symptom: "My model comes into Unity sideways or tiny",
        cause:
          "The guide lists the Blender export and Unity import settings that bring assets in upright and correctly scaled.",
        slug: "blender-to-unity-export",
      },
      {
        symptom: "My normal map bake is purple, streaky or inverted",
        cause:
          "Five things break a Blender bake, each with the symptom that gives it away.",
        slug: "blender-normal-map-baking",
      },
    ],
  },
]

export const PROBLEM_FAQ = [
  {
    q: "Why does my Blender model have black patches?",
    a: "Several causes look alike. Check which way the faces point first, then smooth shading and sharp edges, imported normals, bevels and unapplied scale. The shading artifacts guide covers all six in the order worth checking.",
    slug: "blender-shading-artifacts",
  },
  {
    q: "Why is my Blender texture pink or magenta?",
    a: "Magenta is Blender telling you that an image exists but the file is not where the .blend says it is. Grey and a single solid color are different problems, and the texture guide covers all five.",
    slug: "blender-texture-not-showing",
  },
  {
    q: "Why is Blender running slow?",
    a: "It is usually one of three problems: slow all the time, freezing and then recovering, or slow in only one mode. Work out which you have first, because the usual fix only helps the first.",
    slug: "blender-running-slow",
  },
  {
    q: "Why is my Blender render noisy?",
    a: "Noise comes in four kinds, and each has its own fix. Denoise first for grain, clamp indirect light for fireflies, turn caustics off, and use the light tree for many lights. Raising samples is usually the wrong first move.",
    slug: "blender-render-noisy-fix",
  },
  {
    q: "Why does my model export at the wrong scale or rotation?",
    a: "Your model lands a hundred times too big or lying on its side when the export and import settings do not match. The FBX export guide has a two-minute test that settles which settings you need.",
    slug: "blender-fbx-export-scale-rotation",
  },
]
