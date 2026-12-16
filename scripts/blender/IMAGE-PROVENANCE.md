# Blog image provenance

Every image in `public/blog-images/` is one of three things:

| Type | What it is | Where it comes from |
|---|---|---|
| **render** | A real Blender render of a scene built in code | `scripts/blender/figures-*.py`, `gp-*.py`, `topology-comparison.py`, `demonstration-figures.py` (names ending `-real`, plus hero/figure renders) |
| **diagram** | An openly-labelled flowchart / comparison / symptom map (not presented as Blender output) | The `*.svg` files and their `.jpg` exports (e.g. `blender-5-feature-map`, `cycles-eevee-compare`, `quads-triangles-ngons`) |
| **studio credit** | Official Blender Studio / blender.org art, credited in the article | `blender-53` (card thumbnail), `dlss-lookdev-character` (credited under the image in the DLSS post) |

Removed (not Blender output): title cards, drawn UI mock-ups and add-on promo cards. Do not re-add images of these kinds; render them from a script in `scripts/blender/` first and list the script here.
