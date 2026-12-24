// The guide list for /blender-ai-tools. Each summary restates what the linked
// guide itself says, so this page never claims more than the guides do.
export const AI_GROUPS = [
  {
    id: "connect",
    title: "Connect an AI model to Blender",
    intro: "Let an assistant read and act on the scene you already have open.",
    items: [
      {
        question: "How do I connect GPT-6 Astra to Blender?",
        summary:
          "Through MCP, using a Blender MCP server and add-on, the model can read and act on your open scene. It is useful for a narrow set of jobs and close to useless for the rest, and the guide covers the setup and an honest account of which is which.",
        slug: "connect-gpt-astra-to-blender",
      },
      {
        question: "What should I know before I trust the Blender MCP?",
        summary:
          "The package was renamed, the version requirements contradict each other, and the code tool has no sandbox. The guide covers what the setup walkthroughs leave out.",
        slug: "blender-mcp-what-setup-guides-leave-out",
      },
    ],
  },
  {
    id: "generate",
    title: "Generate 3D with AI",
    intro: "What text-to-3D really gives you once it is inside Blender.",
    items: [
      {
        question: "Can text-to-3D replace modeling?",
        summary:
          "An honest look at AI 3D generators in a real Blender pipeline: what they save you, where the topology falls apart, and the jobs they are actually good for.",
        slug: "text-to-3d-blender-ai",
      },
      {
        question: "Why does my AI-generated mesh cause problems later?",
        summary:
          "A generated mesh does not look wrong in a render. It costs you, and every one of those costs is invisible there. The guide shows the four costs and a thirty-second check.",
        slug: "ai-generated-mesh-topology-cost",
      },
    ],
  },
  {
    id: "automate",
    title: "Automate with code instead",
    intro: "When the job is repetitive or rule-based, a script or node setup often beats a prompt.",
    items: [
      {
        question: "How do I start scripting Blender?",
        summary:
          "Open the Scripting workspace and learn bpy: operators that run the same actions as your clicks, data access, the Python Console and the Info log.",
        slug: "blender-python-scripting-beginners",
      },
      {
        question: "Geometry Nodes or Python: which should I learn first?",
        summary:
          "Geometry Nodes is visual and built for geometry, while Python can automate almost anything in Blender. The guide recommends Geometry Nodes first, because it teaches procedural thinking with no syntax.",
        slug: "geometry-nodes-vs-python",
      },
    ],
  },
]

export const AI_FAQ = [
  {
    q: "Can an AI assistant control Blender?",
    a: "Yes, through MCP. A Blender MCP server and add-on let a model such as GPT-6 Astra read and act on the scene you already have open. It is useful for a narrow set of technical jobs and close to useless for judging how something looks, because it only sees scene data as text, not your viewport.",
    slug: "connect-gpt-astra-to-blender",
  },
  {
    q: "Is the Blender MCP safe to use?",
    a: "Its code tool passes model-supplied Python to exec() inside Blender's own process, with your account's permissions and no sandboxing or validation, according to the project's own issue tracker. Sources disagree on how serious that is, but nobody disputes the mechanism. Save a copy of your file first, and consider running it on a separate machine.",
    slug: "blender-mcp-what-setup-guides-leave-out",
  },
  {
    q: "Can AI make game-ready 3D models?",
    a: "Not as they arrive. A generated mesh can look identical to a clean one in a render while costing more geometry, being harder to edit and deforming without edge loops. It is fine as it arrives for static background props. Retopologize when it will be rigged, needs clean UVs, will be edited repeatedly, or is going into a real-time engine.",
    slug: "ai-generated-mesh-topology-cost",
  },
  {
    q: "Should I learn Python or Geometry Nodes first?",
    a: "Geometry Nodes first. It is visual, gives live feedback and teaches procedural thinking with no syntax. Python is the one that can automate or reach almost anything in Blender, such as files, exports and renaming hundreds of objects.",
    slug: "geometry-nodes-vs-python",
  },
]
