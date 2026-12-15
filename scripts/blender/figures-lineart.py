"""Figures for "Blender Line Art: Turn a 3D Model Into a Clean 2D Drawing".

One hard-surface prop (a supply crate), built from primitives so it has every
kind of edge Line Art can find: silhouettes, bevelled creases, places where
two objects cut through each other, and a material boundary on a flat face.

Renders (PNG, to $LINEART_OUT):
  shaded.png                  the crate as a normal 3D render (Cycles, CPU)
  edge-1-contour.png          Line Art, contour only
  edge-2-crease.png           + crease
  edge-3-intersection.png     + intersection
  edge-4-material.png         + material boundaries
  look-toon.png               thick outer line, thin inner lines
  look-blueprint.png          white lines on blue
  look-sketch.png             contour + crease with a Noise modifier on top

The Line Art renders are REAL Line Art: a Scene Line Art Grease Pencil object
(Add > Grease Pencil > Scene Line Art) rendered with the Workbench engine, with
the meshes shaded flat so only the generated strokes read. They are composed
into labelled panels afterwards, not here.

Run (needs a display for the Workbench pass):
  LINEART_OUT=/some/dir xvfb-run -a blender -b -P scripts/blender/figures-lineart.py
"""
import os
import math
import bpy
import bmesh
from mathutils import Vector

OUT = os.environ.get("LINEART_OUT", "/tmp/lineart-figures/")
os.makedirs(OUT, exist_ok=True)
RES = (1100, 850)


def new_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    return bpy.context.scene


def mat(name, color, rough=0.45):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Roughness"].default_value = rough
    m.diffuse_color = (*color, 1)
    return m


def box(name, dims, loc, material, bevel=0.0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
    ob = bpy.context.active_object
    ob.name = name
    ob.dimensions = dims
    bpy.ops.object.transform_apply(scale=True)
    if bevel:
        mod = ob.modifiers.new("Bevel", 'BEVEL')
        mod.width = bevel
        mod.segments = 1
        mod.limit_method = 'ANGLE'
        bpy.ops.object.modifier_apply(modifier="Bevel")
    ob.data.materials.append(material)
    return ob


def build_crate(grey, orange, dark):
    # Body, bevelled so its edges are creases rather than razor corners.
    body = box("Body", (3.0, 2.0, 1.6), (0, 0, 0.8), grey, bevel=0.07)
    body.data.materials.append(orange)
    # An inset panel on the FRONT face: a material boundary on a flat surface,
    # which contour and crease lines cannot see.
    bm = bmesh.new()
    bm.from_mesh(body.data)
    bm.faces.ensure_lookup_table()
    front = max((f for f in bm.faces if f.normal.y < -0.9), key=lambda f: f.calc_area())
    res = bmesh.ops.inset_individual(bm, faces=[front], thickness=0.28, depth=0.0)
    for f in res["faces"]:
        f.material_index = 1
    bm.to_mesh(body.data)
    bm.free()

    # Lid slab, corner posts, a handle and a canister. They overlap the body and
    # each other, which is exactly where intersection lines come from.
    box("Lid", (2.5, 1.5, 0.14), (0, 0, 1.67), dark, bevel=0.025)
    for sx in (-1, 1):
        for sy in (-1, 1):
            box("Post", (0.26, 0.26, 1.75), (sx * 1.42, sy * 0.92, 0.875), dark, bevel=0.03)
    bpy.ops.mesh.primitive_torus_add(major_radius=0.32, minor_radius=0.045, location=(0, -1.02, 0.55),
                                     rotation=(math.radians(90), 0, 0))
    handle = bpy.context.active_object
    handle.name = "Handle"
    handle.data.materials.append(dark)
    bpy.ops.mesh.primitive_cylinder_add(radius=0.3, depth=0.95, location=(0.75, 0.25, 2.12))
    can = bpy.context.active_object
    can.name = "Canister"
    can.data.materials.append(orange)
    mod = can.modifiers.new("Bevel", 'BEVEL')
    mod.width = 0.03
    mod.segments = 1
    bpy.ops.object.modifier_apply(modifier="Bevel")


def add_camera(scene):
    bpy.ops.object.empty_add(location=(0, 0, 0.95))
    target = bpy.context.active_object
    bpy.ops.object.camera_add(location=(5.0, -6.0, 3.6))
    cam = bpy.context.active_object
    cam.data.lens = 52
    c = cam.constraints.new('TRACK_TO')
    c.target = target
    c.track_axis = 'TRACK_NEGATIVE_Z'
    c.up_axis = 'UP_Y'
    scene.camera = cam


def render_shaded(scene):
    scene.render.engine = 'CYCLES'
    scene.cycles.device = 'CPU'
    scene.cycles.samples = 110
    scene.cycles.use_denoising = False
    scene.render.resolution_x, scene.render.resolution_y = RES
    scene.render.film_transparent = True  # composited onto the figure's paper colour afterwards
    scene.render.image_settings.color_mode = 'RGBA'
    scene.view_settings.view_transform = 'Standard'
    scene.world = bpy.data.worlds.new("w")
    scene.world.use_nodes = True
    bg = scene.world.node_tree.nodes["Background"]
    bg.inputs[0].default_value = (0.92, 0.92, 0.91, 1)
    bg.inputs[1].default_value = 0.6
    bpy.ops.object.light_add(type='SUN', location=(4, -3, 7))
    sun = bpy.context.active_object
    sun.rotation_euler = (math.radians(48), math.radians(12), math.radians(35))
    sun.data.energy = 1.9
    sun.data.angle = math.radians(18)
    scene.render.filepath = OUT + "shaded.png"
    bpy.ops.render.render(write_still=True)
    bpy.data.objects.remove(sun)


def gp_line_material(name, color):
    m = bpy.data.materials.new(name)
    bpy.data.materials.create_gpencil_data(m)
    m.grease_pencil.color = (*color, 1)
    return m


def add_line_art(thickness, edges, material, name, noise=False):
    """A real Scene Line Art object (the same thing Add > Grease Pencil > Scene Line Art makes)."""
    bpy.ops.object.gpencil_add(type='LRT_SCENE')
    ob = bpy.context.active_object
    ob.name = name
    ob.data.materials.append(material)  # the modifier can only target a material the object already has
    m = ob.grease_pencil_modifiers[0]
    m.thickness = thickness
    m.use_contour = 'contour' in edges
    m.use_crease = 'crease' in edges
    m.use_intersection = 'intersection' in edges
    m.use_material = 'material' in edges
    m.use_edge_mark = False
    m.use_loose = False
    m.target_material = material
    if noise:
        # wobble the generated strokes so they stop looking ruler-straight
        n = ob.grease_pencil_modifiers.new("Noise", 'GP_NOISE')
        n.factor = 0.2
        n.factor_strength = 0.0
        n.factor_thickness = 0.0
        n.noise_scale = 0.7
        n.use_random = False
    return ob


def render_lines(scene, filename, bg, lines):
    """Flat-shade every mesh in the background colour so ONLY the strokes read."""
    scene.render.engine = 'BLENDER_WORKBENCH'
    scene.render.resolution_x, scene.render.resolution_y = RES
    scene.display.render_aa = '8'
    sh = scene.display.shading
    sh.light = 'FLAT'
    sh.color_type = 'SINGLE'
    sh.single_color = bg
    sh.show_cavity = False
    sh.show_object_outline = False
    sh.show_specular_highlight = False
    scene.view_settings.view_transform = 'Standard'
    scene.world = bpy.data.worlds.new("lw")
    scene.world.color = bg
    made = [add_line_art(*spec) for spec in lines]
    scene.render.filepath = OUT + filename
    bpy.ops.render.render(write_still=True)
    for ob in made:
        bpy.data.objects.remove(ob)
    return made


def fresh():
    s = new_scene()
    grey = mat("Grey", (0.72, 0.74, 0.78))
    orange = mat("Orange", (0.95, 0.45, 0.08))
    dark = mat("Dark", (0.16, 0.17, 0.2))
    build_crate(grey, orange, dark)
    add_camera(s)
    return s


PAPER = (0.96, 0.95, 0.93)
BLUE = (0.07, 0.24, 0.5)

# 1) shaded reference
s = fresh()
render_shaded(s)

# 2) edge types, one more type at a time (same crate, same camera, same thickness)
ink = None
for fname, edges in (
    ("edge-1-contour.png", ("contour",)),
    ("edge-2-crease.png", ("contour", "crease")),
    ("edge-3-intersection.png", ("contour", "crease", "intersection")),
    ("edge-4-material.png", ("contour", "crease", "intersection", "material")),
):
    s = fresh()
    ink = gp_line_material("Ink", (0.06, 0.06, 0.07))
    render_lines(s, fname, PAPER, [(8, edges, ink, "Lines")])

# 3) three looks
# toon: a heavy outer line plus finer inner lines, as two Line Art objects
s = fresh()
heavy = gp_line_material("Heavy", (0.05, 0.05, 0.06))
fine = gp_line_material("Fine", (0.2, 0.2, 0.24))
render_lines(s, "look-toon.png", PAPER,
             [(16, ("contour",), heavy, "Outer"), (5, ("crease", "intersection", "material"), fine, "Inner")])
# blueprint: white lines on blue
s = fresh()
white = gp_line_material("White", (0.96, 0.98, 1.0))
render_lines(s, "look-blueprint.png", BLUE, [(6, ("contour", "crease", "intersection", "material"), white, "Lines")])
# sketch: a Noise modifier wobbles the strokes
s = fresh()
pencil = gp_line_material("Pencil", (0.13, 0.12, 0.12))
render_lines(s, "look-sketch.png", PAPER, [(7, ("contour", "crease", "intersection"), pencil, "Lines", True)])
print("LINEART_FIGURES_DONE")
