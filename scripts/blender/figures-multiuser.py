"""Cover for the Multi-User article. One shared Blender object (Suzanne) lit
from three sides by three differently-coloured lights — each standing in for a
connected collaborator tinting the same scene. Clean studio Cycles render, no
overlay text.

Run: blender -b -P scripts/blender/figures-multiuser.py
"""
import bpy, math
from mathutils import Vector
OUT = "/tmp/claude-0/-home-user/aab23651-fe26-56ac-b366-8c83420e446d/scratchpad/multiuser/"

def diffuse(rgb, rough=0.5, metal=0.0):
    m = bpy.data.materials.new("m"); m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*rgb, 1)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    return m

bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene
S.render.engine = 'CYCLES'; S.cycles.device = 'CPU'
S.cycles.samples = 500; S.cycles.use_denoising = False
S.render.resolution_x = 1600; S.render.resolution_y = 800
S.world = bpy.data.worlds.new("w"); S.world.use_nodes = True
bg = S.world.node_tree.nodes["Background"]
bg.inputs[0].default_value = (0.045, 0.05, 0.065, 1); bg.inputs[1].default_value = 0.35

# floor
bpy.ops.mesh.primitive_plane_add(size=40, location=(0, 0, -1.25))
bpy.context.object.data.materials.append(diffuse((0.14, 0.15, 0.18), 0.55))

# the shared scene — a smooth subdivided monkey, centred and prominent
bpy.ops.mesh.primitive_monkey_add(size=1.5, location=(0, 0, 0.1))
mk = bpy.context.object; mk.rotation_euler = (math.radians(8), 0, math.radians(18))
mk.modifiers.new("s", 'SUBSURF').levels = 2
bpy.ops.object.shade_smooth()
mk.data.materials.append(diffuse((0.80, 0.56, 0.36), 0.42))

# three collaborator-coloured lights, each tinting the shared object from a side
def coll_light(rgb, ang, dist=4.2, z=2.6, energy=520):
    x = math.cos(ang) * dist; y = math.sin(ang) * dist
    bpy.ops.object.light_add(type='AREA', location=(x, y, z))
    L = bpy.context.object.data; L.energy = energy; L.size = 2.6; L.color = rgb
    v = Vector((0, 0, 0.1)) - bpy.context.object.location
    bpy.context.object.rotation_euler = v.to_track_quat('-Z', 'Y').to_euler()

coll_light((0.30, 0.55, 1.0), math.radians(210), energy=560)   # blue, back-left
coll_light((1.0, 0.52, 0.18), math.radians(330), energy=620)   # orange, right
coll_light((0.40, 0.90, 0.45), math.radians(95), energy=360)   # green, back
# soft neutral fill from the front so the face reads
bpy.ops.object.light_add(type='AREA', location=(0.0, -4.2, 2.0))
f = bpy.context.object.data; f.energy = 340; f.size = 5.0
v = Vector((0, 0, 0.2)) - bpy.context.object.location
bpy.context.object.rotation_euler = v.to_track_quat('-Z', 'Y').to_euler()

# camera — frame the monkey centred with breathing room
cd = bpy.data.cameras.new("c"); c = bpy.data.objects.new("c", cd)
bpy.context.collection.objects.link(c); S.camera = c
c.location = (0.1, -9.2, 1.45); cd.lens = 44
v = Vector((0, 0, 0.35)) - c.location; c.rotation_euler = v.to_track_quat('-Z', 'Y').to_euler()

S.render.filepath = OUT + "multiuser.png"
bpy.ops.render.render(write_still=True)
print("MULTIUSER DONE")
