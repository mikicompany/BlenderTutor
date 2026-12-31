// The guide list for /blender-game-art. The stages follow the order a game
// asset is actually made in. Each summary restates what the linked guide
// itself says, so this page never claims more than the guides do.
export const GAME_ART_STAGES = [
  {
    id: "choose",
    title: "Is Blender right for you?",
    intro: "Before you invest months, check the tool, the competition and the timeline.",
    items: [
      {
        question: "Is Blender good for game development?",
        summary:
          "Yes for most game art. It is a content tool, not an engine: it makes the assets and exports them to Unity, Unreal and Godot. The guide also covers where studios still prefer Maya or 3ds Max.",
        slug: "is-blender-good-for-game-development",
      },
      {
        question: "Blender or Maya?",
        summary:
          "An honest comparison of what each is better at, with no horse in the race except your time.",
        slug: "blender-vs-maya",
      },
      {
        question: "Which engine should my Blender art go into?",
        summary:
          "Two comparisons written for the artist with a folder of Blender models, not for programmers: Godot against Unity, and Godot against Unreal.",
        slug: "godot-vs-unity",
        also: [{ slug: "godot-vs-unreal", label: "Godot vs Unreal" }],
      },
      {
        question: "How long does it take to learn Blender?",
        summary:
          "A realistic breakdown of what you can do in a week, a month and a year, based on consistent practice of 30 to 60 minutes a day.",
        slug: "how-long-to-learn-blender",
      },
    ],
  },
  {
    id: "model",
    title: "Model for games",
    intro: "Clean, efficient shapes that shade, unwrap and deform properly.",
    items: [
      {
        question: "Where do I start with low poly?",
        summary:
          "Low poly is the fastest way to finish real projects and the foundation of how real games are built. The guide covers the workflow and why flat shading matters.",
        slug: "low-poly-modeling-blender",
      },
      {
        question: "How do I model props, weapons and vehicles?",
        summary:
          "Hard surface is a workflow, not a talent: four stages and five tools, plus the mistakes that make models look amateur.",
        slug: "hard-surface-modeling-blender",
      },
      {
        question: "What makes topology good or bad?",
        summary:
          "Topology decides whether a model subdivides, deforms, shades and unwraps cleanly. The guide shows what good looks like and what bad costs.",
        slug: "good-vs-bad-topology",
      },
      {
        question: "Do I really have to use quads?",
        summary:
          "Your engine triangulates everything on export, so the never-use-triangles rule misses the point. The guide shows where quads genuinely matter.",
        slug: "quads-vs-triangles-blender",
      },
      {
        question: "Why does subdivision melt my edges?",
        summary:
          "Nothing is broken. That is what subdivision does, and support loops, bevels and creases keep edges crisp.",
        slug: "blender-subdivision-support-loops",
      },
      {
        question: "How do I model half and get the whole?",
        summary:
          "The Mirror modifier builds a perfect mirrored copy in real time, so both sides stay identical. The guide covers the three settings that matter.",
        slug: "blender-mirror-modifier",
      },
      {
        question: "Why do booleans wreck my topology?",
        summary:
          "Boolean cuts look clean, then pinch and smear when you subdivide or bake. The guide shows the messy topology they leave and how to avoid it.",
        slug: "blender-booleans-topology",
      },
    ],
  },
  {
    id: "sculpt",
    title: "From sculpt to game mesh",
    intro: "A sculpt is rarely usable as it is. Rebuild it, then bake its detail back.",
    items: [
      {
        question: "Why can't I use my sculpt in a game?",
        summary:
          "Under the surface a sculpt is millions of chaotic triangles. Retopology rebuilds the same shape as a clean, low-poly mesh of quads that follow the form.",
        slug: "blender-retopology",
      },
      {
        question: "Blender or ZBrush for sculpting?",
        summary:
          "For most people Blender is enough and free, and it does the rest of the pipeline in the same program. ZBrush stays the specialist for very dense character work.",
        slug: "blender-vs-zbrush",
      },
    ],
  },
  {
    id: "textures",
    title: "UVs and textures",
    intro: "Unwrap once, keep the detail even, and texture efficiently.",
    items: [
      {
        question: "Why is my texture stretched?",
        summary:
          "UV unwrapping is where more beginners stall than anywhere else in Blender. The guide explains what UVs are for and gives a workflow that works.",
        slug: "uv-unwrapping-blender-beginners",
      },
      {
        question: "Why is one asset crisp and the next blurry?",
        summary:
          "That is texel density: texture pixels per unit of surface. The guide gives the standard values and how to keep them consistent.",
        slug: "texel-density-blender",
      },
      {
        question: "How do I texture a whole level from one image?",
        summary:
          "A trim sheet is one carefully built image that dresses an entire modular kit. It is the highest-leverage texturing skill for an environment or prop artist.",
        slug: "trim-sheets-in-blender",
      },
      {
        question: "Can I paint in layers inside Blender?",
        summary:
          "Ucupaint is a free, open-source add-on that adds layers, masks and adjustment layers to Blender's one-image-and-a-brush texture paint.",
        slug: "ucupaint-texture-painting",
      },
      {
        question: "Is DECALmachine worth it for game art?",
        summary:
          "It is a paid add-on that is worth it if you build lots of hard-surface props. The guide also shows how to get similar detail without buying it.",
        slug: "decalmachine-blender-guide",
      },
    ],
  },
  {
    id: "bake",
    title: "Bake and shade",
    intro: "Move detail from the high-poly onto the low-poly, then make it shade cleanly.",
    items: [
      {
        question: "Why does my normal map bake come out wrong?",
        summary:
          "Baking is the trick that makes game art possible. The guide covers the five things that break a Blender bake, each with the symptom that gives it away.",
        slug: "blender-normal-map-baking",
      },
      {
        question: "How do I fix ugly shading on hard-surface assets?",
        summary:
          "Shade smooth, mark hard edges with Smooth by Angle, bevel, then add a Weighted Normal modifier. The guide covers Blender 4.1 and newer, which has no Auto Smooth checkbox.",
        slug: "blender-custom-normals-weighted-normal",
      },
      {
        question: "Why does my model have black patches?",
        summary:
          "There are about six separate causes that produce similar symptoms. The guide lists them in the order worth checking.",
        slug: "blender-shading-artifacts",
      },
    ],
  },
  {
    id: "rig",
    title: "Rig and animate",
    intro: "Turn a static model into something you can pose.",
    items: [
      {
        question: "How do I rig a model in Blender?",
        summary:
          "The beginner path: add an armature, build a bone chain, parent the mesh with automatic weights, and strike your first pose.",
        slug: "blender-rigging-basics",
      },
      {
        question: "Why does my rig deform badly?",
        summary:
          "Most weight-painting problems are not painting problems. The guide covers the mesh, scale and normalisation to fix first.",
        slug: "blender-rig-deforms-badly",
      },
    ],
  },
  {
    id: "export",
    title: "Export to your engine",
    intro: "Get the asset into the game upright, at the right size, with its materials.",
    items: [
      {
        question: "Why does my FBX land huge or on its side?",
        summary:
          "Every guide gives different settings because they answer for different setups. The guide has a two-minute test that settles it.",
        slug: "blender-fbx-export-scale-rotation",
      },
      {
        question: "How do I export from Blender to Unity?",
        summary:
          "Blender and Unity disagree about three things. Settle all three once and every asset after it comes in clean.",
        slug: "blender-to-unity-export",
      },
      {
        question: "How does Blender work with Unreal Engine?",
        summary:
          "Blender is where you make the thing, Unreal is where it becomes real-time, and the whole pipeline costs nothing to start.",
        slug: "blender-and-unreal-the-happy-couple",
      },
    ],
  },
  {
    id: "portfolio",
    title: "Build a portfolio",
    intro: "Show studios evidence that you can do the job.",
    items: [
      {
        question: "What does a game art portfolio need?",
        summary:
          "A portfolio is evidence that you can do a specific job, and job postings describe that job for free. The guide shows the gap between what they ask for and what most junior portfolios show.",
        slug: "game-art-portfolio-what-studios-want",
      },
      {
        question: "What does a complete environment take?",
        summary:
          "A week-by-week plan of 16 sessions from an empty file to a lit, engine-ready scene you can show a studio.",
        slug: "portfolio-scene-16-session-plan",
      },
    ],
  },
]

export const GAME_ART_FAQ = [
  {
    q: "Is Blender used in professional game studios?",
    a: "Yes, though it is more common at indie and mid-size studios. Some large studios still standardise on Maya or 3ds Max, so check the tools listed in the job posting.",
    slug: "is-blender-good-for-game-development",
  },
  {
    q: "Can Blender make games?",
    a: "Not by itself. Its built-in game engine was removed in Blender 2.80. Use Blender for the art and an engine like Godot, Unity or Unreal for the game.",
    slug: "is-blender-good-for-game-development",
  },
  {
    q: "What should I learn first for game art?",
    a: "Low-poly modelling, then topology, then UV unwrapping and texel density, then baking, hard-surface techniques if you make props, and finally export to your engine.",
    slug: "is-blender-good-for-game-development",
  },
  {
    q: "How long does it take to learn Blender for game dev?",
    a: "Basic modelling takes weeks. A full game-ready asset workflow takes a few months of regular practice. Characters and animation take longer.",
    slug: "how-long-to-learn-blender",
  },
]
