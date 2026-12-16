# Blog image provenance

Every image in `public/blog-images/` is one of three things:

| Type | What it is | Where it comes from |
|---|---|---|
| **render** | A real Blender render of a scene built in code | `scripts/blender/figures-*.py`, `gp-*.py`, `topology-comparison.py`, `demonstration-figures.py` (names ending `-real`, plus hero/figure renders) |
| **borrowed** | An openly licensed image from the Blender Manual, credited under the image and on `/credits` | See the table below |
| **studio credit** | Official Blender Studio / blender.org art, credited in the article | `blender-53` (card thumbnail), `dlss-lookdev-character` (credited under the image in the DLSS post) |

Removed (not Blender output): title cards, drawn UI mock-ups, add-on promo cards and the infographic/diagram cards (`*.svg` and `.jpg` twins). Do not re-add images of these kinds; render them from a script in `scripts/blender/` first and list the script here.


## Borrowed images

All retrieved 2026-12-16. Author for every row: Blender Documentation Team. Licence: CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0/). Converted from PNG/WebP to JPG, otherwise unmodified. The same list is rendered at `/credits` (`src/credits/credits.js`).

| File | Source URL | Used in |
|---|---|---|
| `manual-uv-seams-suzanne.jpg` | https://docs.blender.org/manual/en/latest/modeling/meshes/uv/unwrapping/seams.html | uv-unwrapping-blender-beginners |
| `manual-mirror-modifier-panel.jpg` | https://docs.blender.org/manual/en/latest/modeling/modifiers/generate/mirror.html | blender-mirror-modifier |
| `manual-normals-flat-vs-smooth.jpg` | https://docs.blender.org/manual/en/latest/modeling/meshes/editing/mesh/normals.html | blender-shading-artifacts |
| `manual-principled-roughness.jpg` | https://docs.blender.org/manual/en/latest/render/shader_nodes/shader/principled.html | blender-materials-look-like-plastic |
| `manual-geonodes-field-flow.jpg` | https://docs.blender.org/manual/en/latest/modeling/geometry_nodes/fields.html | blender-geometry-nodes-explained |
| `manual-edge-face-loops.jpg` | https://docs.blender.org/manual/en/latest/modeling/meshes/structure.html | text-to-3d-blender-ai |
