"""Figure for the DLSS / noisy-render articles: what the sample count buys.
Renders Suzanne (the Blender monkey) twice in Cycles — a low-sample grainy pass
and a high-sample clean pass, same scene, denoising OFF — so the only variable
on screen is raw path-traced noise. Clean renders, no overlay; the article's
caption explains which is which.

Run: blender -b -P scripts/blender/figures-noise-samples.py
"""
import bpy, math
from mathutils import Vector
OUT = "/tmp/claude-0/-home-user/aab23651-fe26-56ac-b366-8c83420e446d/scratchpad/dlss/"

def scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    S = bpy.context.scene
    S.render.engine = 'CYCLES'
    S.cycles.device = 'CPU'
    S.cycles.use_denoising = False
    S.render.resolution_x = S.render.resolution_y = 1000
    S.render.film_transparent = False
    S.world = bpy.data.worlds.new("w"); S.world.use_nodes = True
    bg = S.world.node_tree.nodes["Background"]
    bg.inputs[0].default_value = (0.02, 0.02, 0.025, 1); bg.inputs[1].default_value = 0.15
    # clay material
    m = bpy.data.materials.new("clay"); m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (0.82, 0.55, 0.33, 1)
    b.inputs["Roughness"].default_value = 0.55
    # Suzanne, subdivided + smooth so noise reads on curved shading
    bpy.ops.mesh.primitive_monkey_add(size=2.0, location=(0, 0, 0))
    o = bpy.context.object
    o.rotation_euler = (math.radians(12), 0, math.radians(18))
    sub = o.modifiers.new("s", 'SUBSURF'); sub.levels = sub.render_levels = 2
    bpy.ops.object.shade_smooth()
    o.data.materials.append(m)
    # one soft area key light → soft shadow terminator (where low-sample noise lives)
    bpy.ops.object.light_add(type='AREA', location=(-2.6, -2.2, 3.0))
    L = bpy.context.object.data; L.energy = 900; L.size = 3.0
    v = Vector((0, 0, 0)) - bpy.context.object.location
    bpy.context.object.rotation_euler = v.to_track_quat('-Z', 'Y').to_euler()
    # camera, 3/4 view
    cd = bpy.data.cameras.new("c"); c = bpy.data.objects.new("c", cd)
    bpy.context.collection.objects.link(c); S.camera = c
    c.location = (0.0, -5.2, 1.1); cd.lens = 70
    v = Vector((0, 0, 0.1)) - c.location; c.rotation_euler = v.to_track_quat('-Z', 'Y').to_euler()
    return S

S = scene(); S.cycles.samples = 6
S.render.filepath = OUT + "samples_low.png"; bpy.ops.render.render(write_still=True); print("LOW DONE")
S.cycles.samples = 400
S.render.filepath = OUT + "samples_high.png"; bpy.ops.render.render(write_still=True); print("HIGH DONE")
print("DONE")
