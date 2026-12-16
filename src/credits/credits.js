// Every image on the site that was not rendered by us. Keep in sync with
// scripts/blender/IMAGE-PROVENANCE.md. Licences are all CC-BY or CC-BY-SA.
const MANUAL = "Blender Documentation Team"
const SA = "CC BY-SA 4.0"
const SA_URL = "https://creativecommons.org/licenses/by-sa/4.0/"

export const CREDITS = [
  {
    file: "manual-uv-seams-suzanne.jpg",
    title: "Suzanne with UV seams marked in red",
    author: MANUAL,
    source: "Blender Manual, Marking UV seams",
    sourceUrl: "https://docs.blender.org/manual/en/latest/modeling/meshes/uv/unwrapping/seams.html",
    licence: SA,
    licenceUrl: SA_URL,
    post: "uv-unwrapping-blender-beginners",
  },
  {
    file: "manual-mirror-modifier-panel.jpg",
    title: "The Mirror modifier panel",
    author: MANUAL,
    source: "Blender Manual, Mirror modifier",
    sourceUrl: "https://docs.blender.org/manual/en/latest/modeling/modifiers/generate/mirror.html",
    licence: SA,
    licenceUrl: SA_URL,
    post: "blender-mirror-modifier",
  },
  {
    file: "manual-normals-flat-vs-smooth.jpg",
    title: "Flat versus smooth shading with vertex normals shown",
    author: MANUAL,
    source: "Blender Manual, Normals",
    sourceUrl: "https://docs.blender.org/manual/en/latest/modeling/meshes/editing/mesh/normals.html",
    licence: SA,
    licenceUrl: SA_URL,
    post: "blender-shading-artifacts",
  },
  {
    file: "manual-principled-roughness.jpg",
    title: "Principled BSDF roughness from 0 to 1",
    author: MANUAL,
    source: "Blender Manual, Principled BSDF",
    sourceUrl: "https://docs.blender.org/manual/en/latest/render/shader_nodes/shader/principled.html",
    licence: SA,
    licenceUrl: SA_URL,
    post: "blender-materials-look-like-plastic",
  },
  {
    file: "manual-geonodes-field-flow.jpg",
    title: "A field flowing into Set Position",
    author: MANUAL,
    source: "Blender Manual, Fields",
    sourceUrl: "https://docs.blender.org/manual/en/latest/modeling/geometry_nodes/fields.html",
    licence: SA,
    licenceUrl: SA_URL,
    post: "blender-geometry-nodes-explained",
  },
  {
    file: "manual-edge-face-loops.jpg",
    title: "Edge loops, rings and face loops on a sphere",
    author: MANUAL,
    source: "Blender Manual, Mesh structure",
    sourceUrl: "https://docs.blender.org/manual/en/latest/modeling/meshes/structure.html",
    licence: SA,
    licenceUrl: SA_URL,
    post: "text-to-3d-blender-ai",
  },
]
