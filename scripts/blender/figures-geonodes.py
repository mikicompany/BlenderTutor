"""Covers for the Geometry Nodes series (beginner / intermediate / advanced).
Clean Cycles renders that represent what each level produces — a simple scatter,
a controlled instanced scatter with variation, and a fully procedural generated
structure. Real renders, no overlay text.

Run: blender -b -P scripts/blender/figures-geonodes.py
"""
import bpy, math, random
from mathutils import Vector
OUT = "/tmp/claude-0/-home-user/aab23651-fe26-56ac-b366-8c83420e446d/scratchpad/geonodes/"

def base_scene(bg=(0.04, 0.045, 0.06), strength=0.4):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    S = bpy.context.scene
    S.render.engine = 'CYCLES'; S.cycles.device = 'CPU'; S.cycles.use_denoising = False
    S.render.resolution_x = 1400; S.render.resolution_y = 700
    S.world = bpy.data.worlds.new("w"); S.world.use_nodes = True
    b = S.world.node_tree.nodes["Background"]; b.inputs[0].default_value = (*bg, 1); b.inputs[1].default_value = strength
    return S

def mat(rgb, rough=0.5, metal=0.0):
    m = bpy.data.materials.new("m"); m.use_nodes = True
    p = m.node_tree.nodes["Principled BSDF"]
    p.inputs["Base Color"].default_value = (*rgb, 1); p.inputs["Roughness"].default_value = rough; p.inputs["Metallic"].default_value = metal
    return m

def keylight(loc=(-3.5, -3.5, 5.5), energy=1400, size=6, color=(1,1,1)):
    bpy.ops.object.light_add(type='AREA', location=loc); L = bpy.context.object.data
    L.energy = energy; L.size = size; L.color = color
    v = Vector((0, 0, 0)) - bpy.context.object.location
    bpy.context.object.rotation_euler = v.to_track_quat('-Z', 'Y').to_euler()

def cam(loc, look=(0, 0, 0.3), lens=52):
    cd = bpy.data.cameras.new("c"); c = bpy.data.objects.new("c", cd)
    bpy.context.collection.objects.link(c); bpy.context.scene.camera = c
    c.location = loc; cd.lens = lens
    v = Vector(look) - c.location; c.rotation_euler = v.to_track_quat('-Z', 'Y').to_euler()

def render(name, samples=360):
    bpy.context.scene.cycles.samples = samples
    bpy.context.scene.render.filepath = OUT + name
    bpy.ops.render.render(write_still=True); print(name, "DONE")

def lerp(a, b, t): return tuple(a[i] + (b[i]-a[i])*t for i in range(3))

# ===== 1. BEGINNER — a simple, even scatter of one object on a surface =====
random.seed(5)
base_scene()
bpy.ops.mesh.primitive_plane_add(size=16); bpy.context.object.data.materials.append(mat((0.28, 0.30, 0.34), 0.75))
clay = mat((0.84, 0.52, 0.30), 0.5)
for i in range(130):
    x = random.uniform(-4.6, 4.6); y = random.uniform(-3.0, 3.0)
    d = random.uniform(0.55, 0.85)
    bpy.ops.mesh.primitive_cone_add(radius1=random.uniform(0.14, 0.20), depth=d, location=(x, y, d/2))
    o = bpy.context.object; o.rotation_euler = (0, 0, random.uniform(0, 6.283)); o.data.materials.append(clay)
    bpy.ops.object.shade_smooth()
keylight(); cam((0, -7.6, 3.1), look=(0, 0, 0.35), lens=58)
render("geonodes_scatter.png")

# ===== 2. INTERMEDIATE — density gradient + varied scale/rotation, two shapes/colours =====
random.seed(11)
base_scene()
bpy.ops.mesh.primitive_plane_add(size=16); bpy.context.object.data.materials.append(mat((0.26, 0.29, 0.34), 0.72))
cols = [mat((0.85, 0.45, 0.25), 0.45), mat((0.30, 0.55, 0.78), 0.4), mat((0.88, 0.78, 0.35), 0.5)]
for i in range(220):
    x = random.uniform(-5.0, 5.0); y = random.uniform(-3.2, 3.2)
    dens = max(0.0, 1.0 - (x*x*0.045 + (y+0.5)**2*0.08))   # denser toward front-centre
    if random.random() > dens*1.15:  # density falloff → fewer at edges
        continue
    s = random.uniform(0.5, 1.5) * (0.7 + 0.6*dens)
    m = cols[random.randrange(3)]
    if random.random() < 0.5:
        d = 0.8*s; bpy.ops.mesh.primitive_cone_add(radius1=0.17*s, depth=d, location=(x, y, d/2))
    else:
        r = 0.26*s; bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=r, location=(x, y, r))
    o = bpy.context.object; o.rotation_euler = (random.uniform(-0.2,0.2), random.uniform(-0.2,0.2), random.uniform(0,6.283))
    o.data.materials.append(m); bpy.ops.object.shade_smooth()
keylight(energy=1500); cam((0.4, -7.8, 3.4), look=(0, -0.3, 0.3), lens=55)
render("geonodes_instances.png")

# ===== 3. ADVANCED — fully procedural generated structure (radial-wave pillar field) =====
base_scene(bg=(0.03, 0.035, 0.05))
bpy.ops.mesh.primitive_plane_add(size=40, location=(0,0,-0.02)); bpy.context.object.data.materials.append(mat((0.10, 0.11, 0.14), 0.6))
lo = (0.22, 0.45, 0.85); hi = (0.95, 0.45, 0.22)
N = 22; step = 0.52
for ix in range(N):
    for iy in range(N):
        x = (ix - (N-1)/2) * step; y = (iy - (N-1)/2) * step
        dist = math.sqrt(x*x + y*y)
        h = 0.25 + 2.6 * (0.5 + 0.5*math.sin(dist*1.5 - 1.0)) * math.exp(-dist*0.14)
        bpy.ops.mesh.primitive_cube_add(size=1, location=(x, y, h/2))
        o = bpy.context.object; o.scale = (step*0.34, step*0.34, h/2)
        t = max(0.0, min(1.0, (h-0.25)/2.6))
        o.data.materials.append(mat(lerp(lo, hi, t), 0.35))
keylight(loc=(-5, -6, 8), energy=2600, size=8)
cam((0.2, -8.8, 3.2), look=(0, 0, 0.9), lens=40)
render("geonodes_procedural.png", samples=320)
print("ALL DONE")
