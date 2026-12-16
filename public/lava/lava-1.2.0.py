bl_info = {
    "name": "Lava",
    "author": "Miki Butler",
    "version": (1, 2, 0),
    "blender": (4, 3, 0),
    "location": "3D Viewport header > Lava",
    "description": "A calm, simple sculpting space: tool rack, sculpt layers, quick masks, one-click retopo, bake and turntable",
    "category": "Sculpt",
}

import math
import os
import time

import blf
import bpy
import gpu
from gpu_extras.batch import batch_for_shader
from mathutils import Vector

# ---------------------------------------------------------------------------
# Look

ACCENT = (1.00, 0.45, 0.16, 1.0)  # molten orange
HOT = (0.86, 0.22, 0.16, 1.0)
WARM = (0.95, 0.68, 0.16, 1.0)
COLD = (0.22, 0.55, 0.92, 1.0)
PANEL = (0.135, 0.135, 0.15, 0.94)
PANEL_LIGHT = (0.20, 0.20, 0.225, 0.97)
HOVER = (0.28, 0.28, 0.31, 0.98)
TRACK = (0.06, 0.06, 0.07, 1.0)
TEXT = (0.93, 0.91, 0.88, 1.0)
DIM = (0.62, 0.60, 0.57, 1.0)
BACKDROP = (0.010, 0.010, 0.012)  # linear colour: this is a deep charcoal on screen
MATCAPS = ("clay_studio.exr", "clay_brown.exr", "basic_1.exr")

BRUSHES = "brushes/essentials_brushes-mesh_sculpt.blend/Brush/"
# (group, colour, [(label, Blender brush asset)])
TOOL_RACK = [
    ("Hot", HOT, [("Melt", "Smooth"), ("Flow", "Snake Hook"), ("Smudge", "Smear")]),
    ("Warm", WARM, [("Build", "Clay Strips"), ("Clay", "Clay"), ("Draw", "Draw")]),
    ("Cold", COLD, [("Chisel", "Draw Sharp"), ("Crack", "Crease Sharp"), ("Scrape", "Scrape/Fill")]),
]
# The Crucible, clockwise from the top: (label, kind, value)
CRUCIBLE = [
    ("Clay", 'BRUSH', "Clay"),
    ("Chisel", 'BRUSH', "Draw Sharp"),
    ("Melt", 'BRUSH', "Smooth"),
    ("Remesh", 'ACTION', 'REMESH'),
    ("Inflate", 'BRUSH', "Inflate/Deflate"),
    ("Mask", 'BRUSH', "Mask"),
    ("Grab", 'BRUSH', "Grab"),
    ("New Layer", 'ACTION', 'ADD_LAYER'),
]
CRYSTAL_TARGETS = (2000, 5000, 10000, 20000, 50000)
LOOKS = (("Clay", "clay_studio.exr"), ("Terracotta", "clay_brown.exr"), ("Warm Clay", "clay_warm.exr"),
         ("Red Wax", "red_wax.exr"), ("Bronze", "metal_bronze.exr"), ("Resin", "resin.exr"),
         ("Pearl", "pearl.exr"), ("Ceramic", "ceramic_lightbulb.exr"), ("Grey", "basic_grey.exr"))
CRUCIBLE_DEFAULTS = ("Clay", "Draw Sharp", "Smooth", "Inflate/Deflate", "Grab")
HISTORY_MAX = 10  # snapshot tiles kept in the history strip
HISTORY_BUDGET = 30_000_000  # floats kept across all snapshots (~120 MB)
STAMP_TYPES = ".png;.jpg;.jpeg;.webp;.tga;.bmp"


def _bump(x, c, w):
    return math.exp(-((x - c) / w) ** 2)


# Profile each brush leaves in the surface, drawn as its rack icon: y(x) on 0..1.
BRUSH_PROFILES = {
    "Smooth": lambda x: 0.38 + (0.14 * math.sin(x * 38) if x < 0.5 else 0.0),
    "Snake Hook": lambda x: 0.3 + 0.55 * _bump(x, 0.62, 0.09) * (1.0 if x > 0.62 else max(0.0, (x - 0.3) / 0.32)),
    "Smear": lambda x: 0.3 + 0.4 * _bump(x, 0.62, 0.22) * (x / 0.62 if x < 0.62 else 1.0),
    "Clay Strips": lambda x: 0.3 + 0.32 / (1 + math.exp(-(x - 0.25) * 40)) / (1 + math.exp((x - 0.75) * 40)),
    "Clay": lambda x: 0.3 + 0.3 * _bump(x, 0.5, 0.26),
    "Draw": lambda x: 0.3 + 0.45 * _bump(x, 0.5, 0.14),
    "Draw Sharp": lambda x: 0.68 - 0.45 * max(0.0, 1 - abs(x - 0.5) / 0.14),
    "Crease Sharp": lambda x: 0.6 - 0.48 * _bump(x, 0.5, 0.04) + 0.1 * _bump(x, 0.5, 0.16),
    "Scrape/Fill": lambda x: min(0.3 + 0.55 * _bump(x, 0.5, 0.22), 0.56),
}
MASK_CHIPS = (("cavity", "Cavity"), ("ridges", "Ridges"), ("grow", "Grow"), ("shrink", "Shrink"),
              ("invert", "Invert"), ("clear", "Clear"))
TURNTABLE_FRAMES = 96  # 4 s at 24 fps
TURNTABLE_SIZE = 1080
SIZE_RANGE = (5, 300)  # brush radius in pixels
KILN_RESOLUTION = 2048
LOW_POLY = 5000  # below this many faces, suggest remeshing before sculpting
SOURCE_KEY = "lava_source"  # on crystallized objects: the sculpt they were made from


# ---------------------------------------------------------------------------
# Session state (one Lava session at a time)

_session = None  # dict while Lava is open, see enter_lava()


def ui_scale():
    return bpy.context.preferences.system.ui_scale


def lava_area():
    if _session is None:
        return None
    for window in bpy.context.window_manager.windows:
        for area in window.screen.areas:
            if area.as_pointer() == _session["area"]:
                return area
    return None


def region_of(area):
    return next((r for r in area.regions if r.type == 'WINDOW'), None)


def sculpt_object(context):
    obj = context.active_object
    return obj if obj is not None and obj.type == 'MESH' else None


def human(n):
    for unit, size in (("M", 1e6), ("k", 1e3)):
        if n >= size:
            return f"{n / size:.1f}{unit}"
    return str(n)


# ---------------------------------------------------------------------------
# Drawing helpers

def fill(verts, indices, color):
    shader = gpu.shader.from_builtin('UNIFORM_COLOR')
    batch = batch_for_shader(shader, 'TRIS', {"pos": verts}, indices=indices)
    shader.uniform_float("color", color)
    batch.draw(shader)


def rounded_rect(x, y, w, h, color, r=6.0):
    r = max(0.0, min(r, w / 2, h / 2))
    if r < 0.5:
        fill([(x, y), (x + w, y), (x + w, y + h), (x, y + h)], [(0, 1, 2), (0, 2, 3)], color)
        return
    pts = []
    for cx, cy, start in ((x + w - r, y + r, -90), (x + w - r, y + h - r, 0), (x + r, y + h - r, 90), (x + r, y + r, 180)):
        for i in range(7):
            a = math.radians(start + 15 * i)
            pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    centre = (x + w / 2, y + h / 2)
    verts = [centre] + pts
    indices = [(0, i, i % len(pts) + 1) for i in range(1, len(pts) + 1)]
    fill(verts, indices, color)


def circle(cx, cy, r, color, steps=24):
    verts = [(cx, cy)] + [(cx + r * math.cos(2 * math.pi * i / steps), cy + r * math.sin(2 * math.pi * i / steps))
                          for i in range(steps)]
    fill(verts, [(0, i, i % steps + 1) for i in range(1, steps + 1)], color)


def ring_sector(cx, cy, r0, r1, a0, a1, color, steps=12):
    verts, indices = [], []
    for i in range(steps + 1):
        a = a0 + (a1 - a0) * i / steps
        verts += [(cx + r0 * math.cos(a), cy + r0 * math.sin(a)), (cx + r1 * math.cos(a), cy + r1 * math.sin(a))]
    for i in range(steps):
        k = 2 * i
        indices += [(k, k + 1, k + 2), (k + 1, k + 3, k + 2)]
    fill(verts, indices, color)


def text(s, x, y, size, color=TEXT, align='LEFT', rotation=0.0):
    blf.size(0, size)
    blf.color(0, *color)
    w, h = blf.dimensions(0, s)
    if rotation:
        blf.enable(0, blf.ROTATION)
        blf.rotation(0, rotation)
        blf.position(0, x - h / 2 if align == 'CENTER' else x, y - w / 2 if align == 'CENTER' else y, 0)
        blf.draw(0, s)
        blf.disable(0, blf.ROTATION)
        return
    if align == 'CENTER':
        x -= w / 2
    elif align == 'RIGHT':
        x -= w
    blf.position(0, x, y - h / 2, 0)
    blf.draw(0, s)


# ---------------------------------------------------------------------------
# Layout: every clickable piece of the UI as a widget with a rect, rebuilt from the
# region size each time so drawing and clicking always agree.

class Widget:
    def __init__(self, wid, kind, x, y, w, h, **data):
        self.id, self.kind = wid, kind
        self.x, self.y, self.w, self.h = x, y, w, h
        self.data = data

    def hit(self, mx, my):
        return self.x <= mx <= self.x + self.w and self.y <= my <= self.y + self.h


def brush_settings(context):
    sculpt = context.tool_settings.sculpt
    unified = getattr(sculpt, "unified_paint_settings", None) or getattr(context.tool_settings,
                                                                          "unified_paint_settings", None)
    return sculpt.brush, unified


def get_size(context):
    brush, unified = brush_settings(context)
    if unified is not None and unified.use_unified_size:
        return unified.size
    return brush.size if brush else 50


def get_strength(context):
    brush, unified = brush_settings(context)
    if unified is not None and unified.use_unified_strength:
        return unified.strength
    return brush.strength if brush else 0.5


def set_size(context, value):
    brush, unified = brush_settings(context)
    value = int(max(SIZE_RANGE[0], min(SIZE_RANGE[1], value)))
    if unified is not None:
        unified.size = value
    if brush is not None:
        brush.size = value


def set_strength(context, value):
    brush, unified = brush_settings(context)
    value = max(0.0, min(1.0, value))
    if unified is not None:
        unified.strength = value
    if brush is not None:
        brush.strength = value


def layer_keys(obj):
    keys = obj.data.shape_keys
    return list(keys.key_blocks) if keys is not None else []


def lava_objects(context):
    return [o for o in context.view_layer.objects if o.type == 'MESH']


def build_layout(context, region):
    s = ui_scale()
    W, H = region.width, region.height
    widgets = []
    pad = 12 * s

    # Top bar
    bar_h = 30 * s
    top = H - pad - bar_h
    widgets.append(Widget("topbar", 'PANEL', pad, top, W - 2 * pad, bar_h))
    x = pad + 8 * s
    if _session.get("focus"):
        return focus_layout(context, region, s, pad)
    for wid, label in (("save", "Save"), ("export", "Export"), ("undo", "Undo"), ("redo", "Redo"),
                       ("turntable", "Turntable"), ("look", "Look"), ("stamp", "Stamp")):
        w = {"turntable": 80, "look": 104, "stamp": 62}.get(wid, 58) * s
        widgets.append(Widget(wid, 'BUTTON', x, top + 4 * s, w, bar_h - 8 * s, label=label))
        x += w + 6 * s
    widgets.append(Widget("polycount", 'LABEL', x + 10 * s, top, 160 * s, bar_h))
    sx = W / 2 - 110 * s
    widgets.append(Widget("sym_label", 'LABEL', sx, top, 50 * s, bar_h))
    for k, axis in enumerate("xyz"):
        widgets.append(Widget(f"sym:{axis}", 'CHIP', sx + 52 * s + k * 30 * s, top + 4 * s, 27 * s, bar_h - 8 * s,
                              label=axis.upper()))
    widgets.append(Widget("symfix", 'BUTTON', sx + 146 * s, top + 4 * s, 40 * s, bar_h - 8 * s, label="Fix"))
    widgets.append(Widget("exit", 'BUTTON', W - pad - 72 * s, top + 4 * s, 64 * s, bar_h - 8 * s, label="Exit"))
    widgets.append(Widget("title", 'LABEL', W - pad - 180 * s, top, 100 * s, bar_h))
    # Quick masks, right of Symmetry, as many as fit
    mx0, mx1 = W / 2 + 90 * s, W - pad - 190 * s
    if mx1 - mx0 > 100 * s:
        widgets.append(Widget("mask_label", 'LABEL', mx0, top, 40 * s, bar_h))
        x = mx0 + 42 * s
        for wid, label in MASK_CHIPS:
            if x + 54 * s > mx1:
                break
            widgets.append(Widget(f"qmask:{wid}", 'BUTTON', x, top + 4 * s, 54 * s, bar_h - 8 * s, label=label))
            x += 58 * s

    # Tool rack (left)
    rack_top = top - pad
    rack_bottom = pad + 70 * s
    cell = min(56 * s, (rack_top - rack_bottom - 2 * 6 * s) / 9)
    strip, col_w = 22 * s, 58 * s
    y = rack_top
    for group, color, tools in TOOL_RACK:
        group_h = cell * len(tools)
        widgets.append(Widget(f"group:{group}", 'GROUP', pad, y - group_h, strip, group_h, color=color, label=group))
        for i, (label, brush) in enumerate(tools):
            widgets.append(Widget(f"tool:{brush}", 'TOOL', pad + strip, y - (i + 1) * cell, col_w, cell,
                                  label=label, brush=brush, color=color))
        y -= group_h + 6 * s
    rack_right = pad + strip + col_w
    # Pen/touch: no right-click or modifier keys there, so these live in thumb reach.
    widgets.extend(thumb_buttons(s, pad))

    # Size and intensity sliders (vertical, beside the rack)
    slider_x = rack_right + 10 * s
    total = rack_top - y - 6 * s
    half = (total - 34 * s) / 2
    widgets.append(Widget("size", 'VSLIDER', slider_x, rack_top - 18 * s - half, 26 * s, half, label="Size"))
    widgets.append(Widget("strength", 'VSLIDER', slider_x, rack_top - 18 * s - half - 34 * s - half + 16 * s,
                          26 * s, half - 16 * s, label="Intensity"))

    # Stratum (right): sculpt layers and objects
    panel_w = 230 * s
    px = W - pad - panel_w
    obj = sculpt_object(context)
    keys = layer_keys(obj) if obj else []
    row_h = 34 * s
    y = top - pad
    widgets.append(Widget("layers_head", 'HEADER', px, y - 28 * s, panel_w, 28 * s, label="Sculpt Layers"))
    widgets.append(Widget("add_layer", 'BUTTON', px + panel_w - 30 * s, y - 25 * s, 24 * s, 22 * s, label="+"))
    y -= 28 * s
    rows = keys[1:] if keys else []
    widgets.append(Widget("layer:base", 'LAYER', px, y - row_h, panel_w, row_h, index=0, label="Base"))
    y -= row_h
    for i, key in enumerate(rows, start=1):
        widgets.append(Widget(f"layer:{i}", 'LAYER', px, y - row_h, panel_w, row_h, index=i, label=key.name))
        widgets.append(Widget(f"blend:{i}", 'HSLIDER', px + 12 * s, y - row_h + 5 * s, panel_w - 156 * s, 8 * s,
                              index=i))
        widgets.append(Widget(f"lmask:{i}", 'CHIP', px + panel_w - 138 * s, y - row_h + 5 * s, 34 * s, 16 * s,
                              label="Mask", index=i))
        widgets.append(Widget(f"solo:{i}", 'CHIP', px + panel_w - 100 * s, y - row_h + 5 * s, 34 * s, 16 * s,
                              label="Solo", index=i))
        widgets.append(Widget(f"eye:{i}", 'CHIP', px + panel_w - 62 * s, y - row_h + 5 * s, 30 * s, 16 * s,
                              label="On", index=i))
        widgets.append(Widget(f"del_layer:{i}", 'BUTTON', px + panel_w - 26 * s, y - row_h + 6 * s, 20 * s, 20 * s,
                              label="x", index=i))
        y -= row_h
    y -= 10 * s
    widgets.append(Widget("objects_head", 'HEADER', px, y - 28 * s, panel_w, 28 * s, label="Objects"))
    widgets.append(Widget("add_object", 'BUTTON', px + panel_w - 30 * s, y - 25 * s, 24 * s, 22 * s, label="+"))
    y -= 32 * s
    tile = (panel_w - 3 * 8 * s) / 2
    for i, o in enumerate(lava_objects(context)[:8]):
        col, row = i % 2, i // 2
        tx = px + 8 * s + col * (tile + 8 * s)
        ty = y - (row + 1) * (tile * 0.8 + 8 * s)
        if ty < pad + 70 * s:
            break
        widgets.append(Widget(f"object:{o.name}", 'TILE', tx, ty, tile, tile * 0.8, name=o.name))
    widgets.append(Widget("stratum", 'PANEL', px, min(w.y for w in widgets if w.id.startswith(("object:", "objects_head")))
                          - 8 * s, panel_w, top - pad - (min(w.y for w in widgets if w.id.startswith(
                              ("object:", "objects_head"))) - 8 * s)))

    # Crystallize bar (bottom centre)
    bar_w, bar_h2 = 864 * s, 54 * s
    bx = (W - bar_w) / 2
    widgets.append(Widget("crystal_bar", 'PANEL', bx, pad, bar_w, bar_h2))
    x = bx + 10 * s
    for key, label in (("use_mesh_symmetry", "Mirror"), ("use_preserve_sharp", "Sharp"),
                       ("use_preserve_boundary", "Edges"), ("detail_mask", "Detail")):
        widgets.append(Widget(f"flow:{key}", 'FLOW', x, pad + 8 * s, 70 * s, bar_h2 - 16 * s, label=label, key=key))
        x += 76 * s
    widgets.append(Widget("target", 'BUTTON', x + 6 * s, pad + 8 * s, 92 * s, bar_h2 - 16 * s))
    x += 104 * s
    widgets.append(Widget("crystallize", 'ACCENT', x, pad + 8 * s, 104 * s, bar_h2 - 16 * s, label="Crystallize"))
    x += 112 * s
    widgets.append(Widget("kiln", 'ACCENT', x, pad + 8 * s, 104 * s, bar_h2 - 16 * s, label="Bake to Kiln"))
    x += 112 * s
    widgets.append(Widget("view", 'CHIP', x, pad + 8 * s, 104 * s, bar_h2 - 16 * s, label="View"))
    x += 112 * s
    widgets.append(Widget("game_export", 'CHIP', x, pad + 8 * s, 104 * s, bar_h2 - 16 * s, label="Game Export"))
    # History strip (bottom right): one tile per stroke, click to go back to it
    hist = _session.get("history", [])
    tile = 50 * s
    x = W - pad - tile
    for k in range(len(hist) - 1, -1, -1):
        if x < bx + bar_w + 10 * s:
            break
        widgets.append(Widget(f"hist:{k}", 'HIST', x, pad + 2 * s, tile, tile, index=k))
        x -= tile + 4 * s
    return widgets


def thumb_buttons(s, pad):
    """Pen/touch: no right-click or modifier keys there, so these live in thumb reach."""
    bw = 72 * s
    out = []
    for k, (wid, kind, label) in enumerate((("tools", 'BUTTON', "Tools"), ("invert", 'CHIP', "Invert"),
                                            ("pressure", 'CHIP', "Pressure"), ("focus", 'CHIP', "Focus"))):
        out.append(Widget(wid, kind, pad + k * (bw + 6 * s), pad, bw, 54 * s, label=label))
    return out


def focus_layout(context, region, s, pad):
    """Focus mode: only the model, the thumb buttons and a small size/strength ring."""
    out = thumb_buttons(s, pad)
    out.append(Widget("focus_ring", 'RING', pad + 4 * 78 * s + 30 * s, pad + 27 * s, 0, 0))
    return out


# ---------------------------------------------------------------------------
# Object preview thumbnails

_thumbs = {}  # object name -> (fingerprint, GPUTexture)
_wanted = set()  # objects whose preview Blender hasn't rendered yet; filled while drawing
_asked = {}  # "__busy__" -> (object name, time) of the preview job running now
_queue = []  # objects waiting for a preview


def thumbnail(obj):
    preview = obj.preview_ensure() if hasattr(obj, "preview_ensure") else None
    if preview is None:
        return None
    w, h = preview.image_size
    if not w or not h:
        _wanted.add(obj.name)  # Blender only renders previews its own UI draws: ask in the timer
        return None
    cached = _thumbs.get(obj.name)
    key = (w, h, preview.icon_id, obj.data.as_pointer())
    if cached is not None and cached[0] == key:
        return cached[1]
    pixels = preview.image_pixels_float[:]
    if not any(pixels[3::4]):  # not rendered yet
        _wanted.add(obj.name)
        return None
    texture = gpu.types.GPUTexture((w, h), format='RGBA32F', data=gpu.types.Buffer('FLOAT', w * h * 4, pixels))
    _thumbs[obj.name] = (key, texture)
    return texture


def _preview_ready(obj):
    p = obj.preview
    if p is None or not p.image_size[0]:
        return False
    px = p.image_pixels_float[:]
    return bool(px) and any(px[3::4])


def _generate_preview(name):
    obj = bpy.data.objects.get(name)
    if obj is not None:
        try:
            with bpy.context.temp_override(id=obj, object=obj, active_object=obj):  # the op reads the active object
                bpy.ops.ed.lib_id_generate_preview()
        except Exception as exc:
            print("Lava: preview for", name, "failed:", exc)
    return None


def render_wanted_previews(context, refresh=None):
    """Render missing object previews, one at a time (a new request cancels the running job).

    Can't run inside a draw callback, so the modal timer calls this.
    """
    if refresh:
        _queue.insert(0, refresh)
        _thumbs.pop(refresh, None)
    for name in sorted(_wanted):
        if name not in _queue:
            _queue.append(name)
    _wanted.clear()
    now = time.perf_counter()
    busy = _asked.get("__busy__")
    if busy:
        obj = bpy.data.objects.get(busy[0])
        if obj is not None and not _preview_ready(obj) and now - busy[1] < 6.0:
            return  # still rendering
        _asked.pop("__busy__", None)
    while _queue:
        name = _queue.pop(0)
        obj = bpy.data.objects.get(name)
        if obj is None or (name != refresh and _preview_ready(obj)):
            continue
        _asked["__busy__"] = (name, now)
        # Started from an app timer: launched from Lava's modal context the job never finishes.
        bpy.app.timers.register(lambda n=name: _generate_preview(n), first_interval=0.01)
        return


def draw_texture(texture, x, y, w, h):
    shader = gpu.shader.from_builtin('IMAGE')
    batch = batch_for_shader(shader, 'TRI_FAN', {"pos": [(x, y), (x + w, y), (x + w, y + h), (x, y + h)],
                                                 "texCoord": [(0, 0), (1, 0), (1, 1), (0, 1)]})
    shader.uniform_sampler("image", texture)
    batch.draw(shader)


# ---------------------------------------------------------------------------
# Drawing the whole UI

def draw_lava():
    context = bpy.context
    area = lava_area()
    if area is None or context.area is None or context.area.as_pointer() != _session["area"]:
        return
    region = context.region
    s = ui_scale()
    hovered = _session.get("hover")
    obj = sculpt_object(context)
    # Other add-ons can leave depth/scissor on, which hides everything after the first quad.
    gpu.state.depth_test_set('NONE')
    gpu.state.depth_mask_set(False)
    gpu.state.face_culling_set('NONE')
    gpu.state.scissor_test_set(False)
    if _session.get("hist_capture"):
        _session["hist_capture"] = False
        hist = _session.get("history", [])
        if hist and hist[-1].get("tex") is None:
            hist[-1]["tex"] = capture_tile(region)
    gpu.state.blend_set('ALPHA')
    widgets = build_layout(context, region)
    big, small = int(13 * s), int(11 * s)

    for w in widgets:
        hot = w.id == hovered
        if w.kind == 'PANEL':
            rounded_rect(w.x, w.y, w.w, w.h, PANEL, 10 * s)
    for w in widgets:
        hot = w.id == hovered
        if w.kind == 'BUTTON':
            label = w.data.get("label")
            if w.id == "target":
                label = f"{human(_session['target'])} faces"
            rounded_rect(w.x, w.y, w.w, w.h, HOVER if hot else PANEL_LIGHT, 5 * s)
            text(label, w.x + w.w / 2, w.y + w.h / 2, small, TEXT, 'CENTER')
        elif w.kind == 'ACCENT':
            busy = _session.get("busy") == w.id
            color = (ACCENT[0] * 0.75, ACCENT[1] * 0.75, ACCENT[2] * 0.75, 1) if hot else ACCENT
            rounded_rect(w.x, w.y, w.w, w.h, color, 6 * s)
            text("Working..." if busy else w.data["label"], w.x + w.w / 2, w.y + w.h / 2, small, (0.1, 0.05, 0.02, 1),
                 'CENTER')
        elif w.kind == 'LABEL' and w.id == "polycount":
            faces = len(obj.data.polygons) if obj else 0
            text("Poly Count:", w.x, w.y + w.h / 2, small, DIM)
            text(human(faces), w.x + 74 * s, w.y + w.h / 2, small, ACCENT)
        elif w.kind == 'CHIP':
            on, label, enabled = chip_state(context, obj, w)
            rounded_rect(w.x, w.y, w.w, w.h, (0.30, 0.17, 0.10, 0.95) if on else (HOVER if hot and enabled else PANEL_LIGHT),
                         5 * s)
            text(label, w.x + w.w / 2, w.y + w.h / 2, small if w.h > 20 * s else int(9 * s),
                 (ACCENT if on else TEXT) if enabled else (0.4, 0.4, 0.4, 1), 'CENTER')
        elif w.kind == 'LABEL' and w.id == "sym_label":
            text("Mirror", w.x, w.y + w.h / 2, small, DIM)
        elif w.kind == 'HIST':
            draw_history_tile(w, s, hot)
        elif w.kind == 'RING':
            size_t = (get_size(context) - SIZE_RANGE[0]) / (SIZE_RANGE[1] - SIZE_RANGE[0])
            r = 10 * s + 16 * s * size_t
            circle(w.x, w.y, r + 2 * s, ACCENT, 32)
            circle(w.x, w.y, r, PANEL, 32)
            circle(w.x, w.y, r * max(get_strength(context), 0.05), (1, 1, 1, 0.85), 24)
        elif w.kind == 'LABEL' and w.id == "mask_label":
            text("Mask", w.x, w.y + w.h / 2, small, DIM)
        elif w.kind == 'LABEL' and w.id == "title":
            text("LAVA", w.x + w.w, w.y + w.h / 2, big, ACCENT, 'RIGHT')
        elif w.kind == 'TOGGLE':
            on = obj is not None and obj.data.use_mirror_x
            rounded_rect(w.x, w.y, w.w, w.h, HOVER if hot else PANEL_LIGHT, 5 * s)
            text("Symmetry:", w.x + 12 * s, w.y + w.h / 2, small, DIM)
            text("On" if on else "Off", w.x + w.w - 14 * s, w.y + w.h / 2, small, ACCENT if on else DIM, 'RIGHT')
        elif w.kind == 'GROUP':
            rounded_rect(w.x, w.y, w.w, w.h, w.data["color"], 5 * s)
            text(w.data["label"], w.x + w.w / 2 + 5 * s, w.y + w.h / 2, small, (1, 1, 1, 1), 'CENTER',
                 rotation=math.pi / 2)
        elif w.kind == 'TOOL':
            active = _session.get("brush") == w.data["brush"]
            rounded_rect(w.x + 2 * s, w.y + 2 * s, w.w - 4 * s, w.h - 4 * s,
                         HOVER if hot else (PANEL_LIGHT if active else PANEL), 5 * s)
            if active:
                rounded_rect(w.x + w.w - 5 * s, w.y + 8 * s, 3 * s, w.h - 16 * s, w.data["color"], 1.5 * s)
            draw_profile(w.x + w.w * 0.18, w.y + w.h * 0.42, w.w * 0.64, w.h * 0.4, w.data["brush"], w.data["color"], s)
            text(w.data["label"], w.x + w.w / 2, w.y + w.h * 0.22, small, TEXT if active or hot else DIM, 'CENTER')
        elif w.kind == 'VSLIDER':
            value = ((get_size(context) - SIZE_RANGE[0]) / (SIZE_RANGE[1] - SIZE_RANGE[0])) if w.id == "size" \
                else get_strength(context)
            rounded_rect(w.x - 4 * s, w.y - 4 * s, w.w + 8 * s, w.h + 26 * s, PANEL, 6 * s)
            rounded_rect(w.x + w.w / 2 - 3 * s, w.y, 6 * s, w.h, TRACK, 3 * s)
            rounded_rect(w.x + w.w / 2 - 3 * s, w.y, 6 * s, max(w.h * value, 1), ACCENT, 3 * s)
            circle(w.x + w.w / 2, w.y + w.h * value, 7 * s if hot else 6 * s, (1, 1, 1, 1))
            text(w.data["label"], w.x + w.w / 2, w.y + w.h + 11 * s, int(10 * s), DIM, 'CENTER')
        elif w.kind == 'HEADER':
            text(w.data["label"], w.x + 12 * s, w.y + w.h / 2, big, TEXT)
        elif w.kind == 'LAYER':
            active = obj is not None and obj.active_shape_key_index == w.data["index"] or \
                (w.data["index"] == 0 and (obj is None or obj.data.shape_keys is None))
            rounded_rect(w.x + 6 * s, w.y + 2 * s, w.w - 12 * s, w.h - 4 * s,
                         (0.30, 0.17, 0.10, 0.95) if active else (HOVER if hot else PANEL_LIGHT), 5 * s)
            if w.data["index"] == 0:
                text(w.data["label"], w.x + 16 * s, w.y + w.h / 2, small, TEXT)
            else:
                keys = layer_keys(obj)
                value = keys[w.data["index"]].value if obj and w.data["index"] < len(keys) else 0
                text(w.data["label"], w.x + 16 * s, w.y + w.h - 10 * s, small, TEXT)
                text(f"{value:.2f}", w.x + w.w - 32 * s, w.y + w.h - 10 * s, small, DIM, 'RIGHT')
        elif w.kind == 'HSLIDER':
            keys = layer_keys(obj) if obj else []
            value = keys[w.data["index"]].value if w.data["index"] < len(keys) else 0
            rounded_rect(w.x, w.y, w.w, w.h * 0.6, TRACK, 2 * s)
            rounded_rect(w.x, w.y, max(w.w * min(value, 1.0), 1), w.h * 0.6, ACCENT, 2 * s)
            circle(w.x + w.w * min(max(value, 0), 1), w.y + w.h * 0.3, 6 * s if hot else 5 * s, (1, 1, 1, 1))
        elif w.kind == 'TILE':
            target = bpy.data.objects.get(w.data["name"])
            current = obj is not None and target == obj
            rounded_rect(w.x, w.y, w.w, w.h, (0.30, 0.17, 0.10, 0.95) if current else (HOVER if hot else PANEL_LIGHT),
                         6 * s)
            if current:
                rounded_rect(w.x, w.y, w.w, 2.5 * s, ACCENT, 1 * s)
            tex = thumbnail(target) if target else None
            if tex is not None:
                side = min(w.w, w.h) - 22 * s
                draw_texture(tex, w.x + (w.w - side) / 2, w.y + 18 * s, side, side)
            else:
                circle(w.x + w.w / 2, w.y + w.h / 2 + 7 * s, min(w.w, w.h) * 0.22, (0.5, 0.48, 0.46, 1))
            name = w.data["name"] if len(w.data["name"]) <= 13 else w.data["name"][:12] + "."
            text(name, w.x + w.w / 2, w.y + 9 * s, int(10 * s), TEXT if current else DIM, 'CENTER')
        elif w.kind == 'FLOW':
            on = _session["flow"].get(w.data["key"], False)
            rounded_rect(w.x, w.y, w.w, w.h, (0.30, 0.17, 0.10, 0.95) if on else (HOVER if hot else PANEL_LIGHT), 5 * s)
            for k in range(3):  # little flow-line glyph
                yy = w.y + w.h * (0.55 + 0.12 * k)
                rounded_rect(w.x + 12 * s, yy, w.w - 24 * s, 1.5 * s, ACCENT if on else DIM, 0.5 * s)
            text(w.data["label"], w.x + w.w / 2, w.y + 9 * s, int(10 * s), TEXT if on else DIM, 'CENTER')

    # Messages and the Crucible
    message, at = _session.get("message", ("", 0))
    if message and time.perf_counter() - at < 5:
        text(message, region.width / 2, 12 * s + 54 * s + 18 * s, small, TEXT, 'CENTER')
    crucible = _session.get("crucible")
    if crucible is not None:
        draw_crucible(crucible, s)
    gpu.state.blend_set('NONE')


def segment(x0, y0, x1, y1, width, color):
    dx, dy = x1 - x0, y1 - y0
    length = math.hypot(dx, dy) or 1.0
    nx, ny = -dy / length * width / 2, dx / length * width / 2
    fill([(x0 + nx, y0 + ny), (x1 + nx, y1 + ny), (x1 - nx, y1 - ny), (x0 - nx, y0 - ny)], [(0, 1, 2), (0, 2, 3)], color)


def draw_profile(x, y, w, h, brush, color, s):
    """The cross-section a brush leaves in the clay: a quick read of what it does."""
    f = BRUSH_PROFILES.get(brush)
    if f is None:
        circle(x + w / 2, y + h / 2, min(w, h) * 0.3, color)
        return
    segment(x, y + h * 0.3, x + w, y + h * 0.3, 1.0 * s, (1, 1, 1, 0.15))
    pts = [(x + w * t / 23, y + h * f(t / 23)) for t in range(24)]
    for (a, b), (c, d) in zip(pts, pts[1:]):
        segment(a, b, c, d, 2.2 * s, color)


def draw_history_tile(w, s, hot):
    hist = _session.get("history", [])
    k = w.data["index"]
    if k >= len(hist):
        return
    current = k == _session.get("hist_pos", len(hist) - 1)
    rounded_rect(w.x - 2 * s, w.y - 2 * s, w.w + 4 * s, w.h + 4 * s,
                 ACCENT if current else (HOVER if hot else PANEL_LIGHT), 6 * s)
    tex = hist[k].get("tex")
    if tex is not None:
        draw_texture(tex, w.x, w.y, w.w, w.h)
    else:
        rounded_rect(w.x, w.y, w.w, w.h, PANEL, 5 * s)
    text(str(k + 1), w.x + 5 * s, w.y + 8 * s, int(9 * s), TEXT)


def capture_tile(region):
    """Grab the viewport (before Lava's UI is drawn on top) for a history tile."""
    try:
        import numpy as np
        side = int(min(region.width, region.height) * 0.7)
        x0, y0 = (region.width - side) // 2, (region.height - side) // 2
        fb = gpu.state.active_framebuffer_get()
        buf = fb.read_color(x0, y0, side, side, 4, 0, 'FLOAT')
        buf.dimensions = side * side * 4
        step = max(1, side // 96)
        a = np.array(buf, dtype=np.float32).reshape(side, side, 4)[::step, ::step].copy()
        a[..., 3] = 1.0
        return gpu.types.GPUTexture((a.shape[1], a.shape[0]), format='RGBA16F',
                                    data=gpu.types.Buffer('FLOAT', a.size, a.ravel()))
    except Exception:  # the thumbnail is a nicety; never break drawing over it
        return None


def crucible_items():
    """Your five most recent brushes first, then Remesh, Mask and New Layer."""
    recent = list(_session.get("recent", []))
    for b in CRUCIBLE_DEFAULTS:
        if len(recent) >= 5:
            break
        if b not in recent:
            recent.append(b)
    labels = {brush: label for _g, _c, tools in TOOL_RACK for label, brush in tools}
    labels.update({"Inflate/Deflate": "Inflate", "Smooth": "Melt", "Draw Sharp": "Chisel"})
    items = [(labels.get(b, b), 'BRUSH', b) for b in recent[:5]]
    items += [("Remesh", 'ACTION', 'REMESH'), ("Mask", 'BRUSH', "Mask"), ("New Layer", 'ACTION', 'ADD_LAYER')]
    return items


def open_crucible(mx, my):
    _session["crucible"] = {"centre": (mx, my), "hover": None, "items": crucible_items()}


def crucible_pick(crucible, mx, my):
    cx, cy = crucible["centre"]
    dx, dy = mx - cx, my - cy
    if math.hypot(dx, dy) < 34 * ui_scale():
        return None
    n = len(crucible["items"])
    step = 2 * math.pi / n
    from_north = (math.pi / 2 - math.atan2(dy, dx)) % (2 * math.pi)
    return int((from_north + step / 2) // step) % n


def draw_crucible(crucible, s):
    cx, cy = crucible["centre"]
    items = crucible["items"]
    step = 2 * math.pi / len(items)
    r0, r1 = 40 * s, 110 * s
    circle(cx, cy, r1 + 4 * s, (0.05, 0.05, 0.06, 0.75), 48)
    for i, (label, _kind, _value) in enumerate(items):
        mid = math.pi / 2 - i * step
        hot = crucible.get("hover") == i
        ring_sector(cx, cy, r0, r1, mid - step / 2 + 0.02, mid + step / 2 - 0.02,
                    ACCENT if hot else PANEL_LIGHT)
        lr = (r0 + r1) / 2
        text(label, cx + lr * math.cos(mid), cy + lr * math.sin(mid), int(11 * s),
             (0.1, 0.05, 0.02, 1) if hot else TEXT, 'CENTER')
    circle(cx, cy, r0 - 4 * s, PANEL, 32)
    text("Tools", cx, cy, int(12 * s), ACCENT, 'CENTER')


# ---------------------------------------------------------------------------
# Actions

def say(message):
    if _session is not None:
        _session["message"] = (message, time.perf_counter())


def pick_brush(context, brush):
    try:
        bpy.ops.brush.asset_activate(asset_library_type='ESSENTIALS', relative_asset_identifier=BRUSHES + brush)
        _session["brush"] = brush
        if brush != "Mask":
            recent = [b for b in _session.setdefault("recent", []) if b != brush]
            _session["recent"] = [brush] + recent[:7]
    except RuntimeError as error:
        say(f"Couldn't pick {brush}: {str(error).strip()}")
    go_zen(context)  # picking a brush can bring the brush shelf back


ZEN_FLAGS = ("show_gizmo_navigate",)
# Blender's bars, with the flag that says whether each is showing. Setting those flags
# from Python doesn't reliably stick in 5.x, so the bars are hidden by toggling the
# regions; the flags are only read (region sizes lag a redraw behind, flags don't).
ZEN_REGIONS = {
    'HEADER': "show_region_header",
    'TOOL_HEADER': "show_region_tool_header",
    'TOOLS': "show_region_toolbar",
    'UI': "show_region_ui",
    'ASSET_SHELF': "show_region_asset_shelf",
}


def bar_showing(area, region_type):
    """Whether one of Blender's bars is on screen. The flags are right for every bar
    except the tool settings bar, whose flag stays on while it's hidden (measured in
    5.2), so that one is judged by its size, which updates as soon as it's toggled."""
    if region_type == 'TOOL_HEADER':
        region = next((r for r in area.regions if r.type == region_type), None)
        return region is not None and region.height > 1
    return getattr(area.spaces.active, ZEN_REGIONS[region_type], False)


def go_zen(context):
    """Hide Blender's bars in Lava's viewport. Entering Sculpt Mode shows some of them
    again (tool settings, the brush shelf), so this runs after every switch into it.
    The first time each bar is hidden its old state is remembered for Exit."""
    area = lava_area()
    if area is None:
        return
    space = area.spaces.active
    saved = _session["saved"]["space"]
    for key in ZEN_FLAGS:
        if not hasattr(space, key):
            continue
        saved.setdefault(key, getattr(space, key))
        try:
            setattr(space, key, False)
        except (AttributeError, TypeError):
            pass
    toggled = _session["saved"].setdefault("regions", [])
    window = next((w for w in context.window_manager.windows if area in w.screen.areas[:]), None)
    if window is None:
        return
    for region_type in ZEN_REGIONS:
        if not bar_showing(area, region_type):
            continue  # already hidden
        with context.temp_override(window=window, area=area):
            try:
                bpy.ops.screen.region_toggle(region_type=region_type)
            except (RuntimeError, TypeError):
                continue
        if region_type not in toggled:
            toggled.append(region_type)
    area.tag_redraw()


def set_mode(context, mode):
    obj = sculpt_object(context)
    if obj is not None and obj.mode != mode:
        bpy.ops.object.mode_set(mode=mode)
    if mode == 'SCULPT':
        go_zen(context)


def add_layer(context):
    obj = sculpt_object(context)
    if obj is None:
        return
    set_mode(context, 'OBJECT')
    if obj.data.shape_keys is None:
        obj.shape_key_add(name="Base", from_mix=False)
    count = len(obj.data.shape_keys.key_blocks)
    key = obj.shape_key_add(name=f"Layer {count}", from_mix=False)
    key.slider_min, key.slider_max, key.value = -1.0, 2.0, 1.0
    obj.active_shape_key_index = count
    set_mode(context, 'SCULPT')
    say(f"{key.name} added - you're sculpting on it now")


def delete_layer(context, index):
    obj = sculpt_object(context)
    keys = layer_keys(obj) if obj else []
    if index <= 0 or index >= len(keys):
        return
    set_mode(context, 'OBJECT')
    obj.active_shape_key_index = index
    bpy.ops.object.shape_key_remove(all=False)
    if len(layer_keys(obj)) == 1:  # only the base is left: drop it so the mesh is plain again
        bpy.ops.object.shape_key_remove(all=True)
    set_mode(context, 'SCULPT')


def select_layer(context, index):
    obj = sculpt_object(context)
    if obj is None or obj.data.shape_keys is None:
        return
    set_mode(context, 'OBJECT')  # sculpt mode reads the active layer when it starts
    obj.active_shape_key_index = index
    set_mode(context, 'SCULPT')


def switch_object(context, name):
    target = bpy.data.objects.get(name)
    if target is None or target == context.active_object:
        return
    if context.active_object is not None:  # its tile should show the sculpt as you left it
        render_wanted_previews(context, refresh=context.active_object.name)
    set_mode(context, 'OBJECT')
    for o in context.selected_objects:
        o.select_set(False)
    target.hide_set(False)
    target.select_set(True)
    context.view_layer.objects.active = target
    set_mode(context, 'SCULPT')


def new_clay(context):
    set_mode(context, 'OBJECT')
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=6, radius=1.0, location=context.scene.cursor.location)
    obj = context.active_object
    obj.name = "Lava Clay"
    obj.data.shade_smooth()
    set_mode(context, 'SCULPT')


def remesh(context):
    obj = sculpt_object(context)
    if obj is None:
        return
    if obj.data.shape_keys is not None:
        say("Remesh would drop your layers - bake them first (Crystallize or apply layers)")
        return
    obj.data.remesh_voxel_size = max(obj.dimensions) / max(obj.scale) / 150 if max(obj.scale) > 0 else 0.02
    bpy.ops.object.voxel_remesh()
    say(f"Remeshed to {human(len(obj.data.polygons))} faces")


def _retopo():
    try:
        import miki_retopo
        return miki_retopo
    except ImportError:
        return None


def crystallize(context):
    """One-click retopology: a clean quad copy of the current sculpt (layers included)."""
    source = sculpt_object(context)
    if source is None:
        return
    original = bpy.data.objects.get(source.get(SOURCE_KEY, ""))
    if original is not None:
        # Crystallizing a crystal: redo it from the original sculpt and replace the old crystal,
        # so the Kiln keeps baking from the real detail.
        set_mode(context, 'OBJECT')
        old_mesh = source.data
        bpy.data.objects.remove(source)
        if old_mesh.users == 0:
            bpy.data.meshes.remove(old_mesh)
        original.hide_set(False)
        for o in context.selected_objects:
            o.select_set(False)
        original.select_set(True)
        context.view_layer.objects.active = original
        source = original
    mr = _retopo()
    if mr is not None:  # Miki Retopo: fuses holes/loose parts so QuadriFlow works on real sculpts
        set_mode(context, 'OBJECT')
        flow = _session["flow"]
        target = _session["target"]
        detail = sculpt_mask_values(source) if flow.get("detail_mask") else None
        share = float((detail > 0.3).mean()) if detail is not None else 0.0
        if share > 0.0:
            target = int(target / (1 + 3 * share))  # the masked part gets 4x the quads
        crystal, info = mr.prepare(context, source, target)
        method = mr.remesh(context, crystal, source, target, symmetry=flow["use_mesh_symmetry"],
                           sharp=flow["use_preserve_sharp"])
        if share > 0.0:
            densify(context, crystal, source, detail)
        crystal.name = f"{source.name} Crystal"
        crystal[SOURCE_KEY] = source.name
        source.hide_set(True)
        set_mode(context, 'SCULPT')
        say(f"Crystallized: {human(len(crystal.data.polygons))} quads"
            f"{' (holes and loose parts fused)' if info['fused'] else ''}"
            f"{'' if method == 'quadriflow' else ' (voxel quads)'} - Bake to Kiln to keep the detail")
        return
    set_mode(context, 'OBJECT')
    depsgraph = context.evaluated_depsgraph_get()
    mesh = bpy.data.meshes.new_from_object(source.evaluated_get(depsgraph))
    crystal = bpy.data.objects.new(f"{source.name} Crystal", mesh)
    for collection in source.users_collection:
        collection.objects.link(crystal)
    crystal.matrix_world = source.matrix_world
    crystal[SOURCE_KEY] = source.name
    for o in context.selected_objects:
        o.select_set(False)
    crystal.select_set(True)
    context.view_layer.objects.active = crystal
    flow = _session["flow"]
    try:
        result = bpy.ops.object.quadriflow_remesh(target_faces=_session["target"], mode='FACES', **flow)
        ok = 'FINISHED' in result and len(mesh.polygons) and len(crystal.data.polygons) < len(source.data.polygons)
    except RuntimeError:
        ok = False
    if not ok:  # QuadriFlow needs a clean manifold; fall back to an even triangle reduction
        decimate = crystal.modifiers.new("Crystallize", 'DECIMATE')
        decimate.ratio = min(1.0, _session["target"] / max(len(crystal.data.polygons), 1))
        bpy.ops.object.modifier_apply(modifier=decimate.name)
    crystal.data.shade_smooth()
    source.hide_set(True)
    set_mode(context, 'SCULPT')
    say(f"Crystallized: {human(len(crystal.data.polygons))} faces{'' if ok else ' (decimated - mesh not manifold)'}"
        f" - Bake to Kiln to keep the detail")


def densify(context, crystal, source, detail):
    """Split the quads near masked clay in four, then snap them back onto the sculpt."""
    import bmesh
    import numpy as np
    from mathutils.kdtree import KDTree
    mw = source.matrix_world
    idx = np.nonzero(detail > 0.3)[0]
    tree = KDTree(len(idx))
    verts = source.data.vertices
    for k, i in enumerate(idx):
        tree.insert(mw @ verts[int(i)].co, k)
    tree.balance()
    mr = _retopo()
    spacing = (mr.surface_area(crystal) / max(len(crystal.data.polygons), 1)) ** 0.5
    bm = bmesh.new()
    bm.from_mesh(crystal.data)
    cw = crystal.matrix_world
    faces = [f for f in bm.faces if tree.find(cw @ f.calc_center_median())[2] < spacing * 0.75]
    edges = list({e for f in faces for e in f.edges})
    if edges:
        bmesh.ops.subdivide_edges(bm, edges=edges, cuts=1, use_grid_fill=True, quad_corner_type='INNER_VERT')
    bm.to_mesh(crystal.data)
    bm.free()
    mr.fit(context, crystal, source)
    crystal.data.shade_smooth()


def bake_kiln(context):
    """Bake the sculpt's detail into a normal map on its crystallized low-poly."""
    crystal = sculpt_object(context)
    source = bpy.data.objects.get(crystal.get(SOURCE_KEY, "")) if crystal else None
    if source is None:
        say("Crystallize first - the Kiln bakes onto the crystallized copy")
        return
    scene = context.scene
    set_mode(context, 'OBJECT')
    mr = _retopo()
    if mr is not None:  # Miki Retopo: packed UVs with a pixel margin, measured cage, normal + AO
        try:
            density, used = mr.unwrap(context, crystal, KILN_RESOLUTION)
            maps, _cage = mr.bake(context, crystal, source, KILN_RESOLUTION)
            curvature_map(crystal)
            say(f"Kiln fired: normal + AO + curvature at {KILN_RESOLUTION}px ({used * 100:.0f}% UV used) - "
                + ", ".join(sorted(set(maps.values()))) + " - View flips to the sculpt")
            area = lava_area()
            if area is not None:
                area.spaces.active.shading.type = 'MATERIAL'
            source.hide_set(True)
        except RuntimeError as error:
            say(f"Kiln failed: {str(error).strip()}")
        for o in context.selected_objects:
            o.select_set(False)
        crystal.select_set(True)
        context.view_layer.objects.active = crystal
        set_mode(context, 'SCULPT')
        return
    # Unwrap the low-poly
    for o in context.selected_objects:
        o.select_set(False)
    crystal.select_set(True)
    context.view_layer.objects.active = crystal
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0.003)
    bpy.ops.object.mode_set(mode='OBJECT')

    image = bpy.data.images.new(f"{crystal.name} Kiln Normal", KILN_RESOLUTION, KILN_RESOLUTION)
    image.colorspace_settings.name = 'Non-Color'
    mat = bpy.data.materials.new(f"{crystal.name} Kiln")
    mat.use_nodes = True
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    bsdf = nodes.get("Principled BSDF")
    tex = nodes.new("ShaderNodeTexImage")
    tex.image = image
    tex.location = (bsdf.location.x - 520, bsdf.location.y - 200)
    normal = nodes.new("ShaderNodeNormalMap")
    normal.location = (bsdf.location.x - 240, bsdf.location.y - 200)
    links.new(tex.outputs["Color"], normal.inputs["Color"])
    links.new(normal.outputs["Normal"], bsdf.inputs["Normal"])
    bsdf.inputs["Base Color"].default_value = (0.62, 0.55, 0.52, 1.0)
    nodes.active = tex  # the bake writes into the active image node
    crystal.data.materials.clear()
    crystal.data.materials.append(mat)

    was_hidden = source.hide_get()
    source.hide_set(False)
    source.select_set(True)
    crystal.select_set(True)
    context.view_layer.objects.active = crystal
    engine = scene.render.engine
    scene.render.engine = 'CYCLES'
    samples = scene.cycles.samples
    scene.cycles.samples = 1
    extrusion = max(crystal.dimensions) * 0.02
    try:
        bpy.ops.object.bake(type='NORMAL', use_selected_to_active=True, cage_extrusion=extrusion, margin=16)
        baked = True
    except RuntimeError as error:
        baked = False
        say(f"Kiln failed: {str(error).strip()}")
    finally:
        scene.render.engine = engine
        scene.cycles.samples = samples
        source.select_set(False)
        source.hide_set(was_hidden)

    if baked:
        if bpy.data.filepath:
            folder = os.path.join(os.path.dirname(bpy.data.filepath), "textures")
            os.makedirs(folder, exist_ok=True)
            image.filepath_raw = os.path.join(folder, f"{crystal.name}_normal.png".replace(" ", "_"))
            image.file_format = 'PNG'
            image.save()
            where = f"saved to textures/{os.path.basename(image.filepath_raw)}"
        else:
            image.pack()
            where = "packed into the .blend (save the file to get a PNG)"
        say(f"Kiln fired: {KILN_RESOLUTION}px normal map {where}")
    for o in context.selected_objects:
        o.select_set(False)
    crystal.select_set(True)
    set_mode(context, 'SCULPT')


# ---------------------------------------------------------------------------
# Layer solo / hide, masks, brush invert, Kiln view, turntable

def solo_layer(context, index):
    obj = sculpt_object(context)
    keys = layer_keys(obj) if obj else []
    if index <= 0 or index >= len(keys):
        return
    if _session.get("solo") == index:  # second click: back to how it was
        for k, muted in zip(keys, _session.pop("solo_saved", [])):
            k.mute = muted
        _session["solo"] = None
        say("Solo off")
        return
    if _session.get("solo") is None:
        _session["solo_saved"] = [k.mute for k in keys]
    for i, k in enumerate(keys):
        if i > 0:
            k.mute = i != index
    _session["solo"] = index
    say(f"Showing only {keys[index].name}")


def unsolo(context):
    if _session is not None and _session.get("solo") is not None:
        solo_layer(context, _session["solo"])


def toggle_layer(context, index):
    obj = sculpt_object(context)
    keys = layer_keys(obj) if obj else []
    if 0 < index < len(keys):
        keys[index].mute = not keys[index].mute


def quick_mask(context, kind):
    obj = sculpt_object(context)
    if obj is None:
        return
    set_mode(context, 'SCULPT')
    try:
        if kind in {"cavity", "ridges"}:
            bpy.ops.sculpt.mask_from_cavity(mix_mode='MIX', mix_factor=1.0, settings_source='OPERATOR',
                                            factor=0.5, blur_steps=2, invert=(kind == "ridges"))
            say("Masked the hollows - sculpting now only touches the raised parts" if kind == "cavity"
                else "Masked the ridges - sculpting now only touches the hollows")
        elif kind in {"grow", "shrink"}:
            bpy.ops.sculpt.mask_filter(filter_type=kind.upper(), iterations=2, auto_iteration_count=False)
        elif kind == "invert":
            bpy.ops.paint.mask_flood_fill(mode='INVERT')
        elif kind == "clear":
            bpy.ops.paint.mask_flood_fill(mode='VALUE', value=0.0)
            say("Mask cleared")
    except (RuntimeError, TypeError) as error:
        say(f"Mask failed: {str(error).strip()}")


def _direction(brush):
    prop = brush.bl_rna.properties.get("direction") if brush else None
    items = [e.identifier for e in prop.enum_items] if prop else []
    return items


def brush_inverted(context):
    brush, _u = brush_settings(context)
    items = _direction(brush)
    return len(items) >= 2 and brush.direction == items[1]


def toggle_invert(context):
    brush, _u = brush_settings(context)
    items = _direction(brush)
    if len(items) < 2:
        say("This brush has no opposite")
        return
    brush.direction = items[0] if brush.direction == items[1] else items[1]


def kiln_pair(context):
    """(sculpt, crystal) for the active object, whichever of the two it is, or (None, None)."""
    obj = sculpt_object(context)
    if obj is None:
        return None, None
    src = bpy.data.objects.get(obj.get(SOURCE_KEY, ""))
    if src is not None:
        return src, obj
    crystal = next((o for o in bpy.data.objects if o.get(SOURCE_KEY) == obj.name), None)
    return (obj, crystal) if crystal is not None else (None, None)


def baked(crystal):
    return crystal is not None and any(
        m and m.use_nodes and any(n.type == 'TEX_IMAGE' and n.image for n in m.node_tree.nodes)
        for m in crystal.data.materials)


def kiln_view_on(context):
    area = lava_area()
    src, crystal = kiln_pair(context)
    return (area is not None and crystal is not None and context.active_object == crystal
            and area.spaces.active.shading.type == 'MATERIAL')


def set_kiln_view(context, on):
    area = lava_area()
    src, crystal = kiln_pair(context)
    if area is None or crystal is None:
        return
    shading = area.spaces.active.shading
    if on:
        switch_object(context, crystal.name)
        src.hide_set(True)
        shading.type = 'MATERIAL'
        say("Kiln view: the low-poly with its baked maps")
    else:
        switch_object(context, src.name)
        crystal.hide_set(True)
        shading.type = 'SOLID'
        say("Sculpt view: the full-detail sculpt")


def chip_state(context, obj, w):
    """(on, label, enabled) for a CHIP widget."""
    if w.id.startswith("solo:"):
        return _session.get("solo") == w.data["index"], "Solo", True
    if w.id.startswith("eye:"):
        keys = layer_keys(obj) if obj else []
        i = w.data["index"]
        shown = i < len(keys) and not keys[i].mute
        return shown, "On" if shown else "Off", True
    if w.id == "invert":
        return brush_inverted(context), "Invert", True
    if w.id.startswith("sym:"):
        on = obj is not None and getattr(obj.data, f"use_mirror_{w.id[4:]}")
        return on, w.id[4:].upper(), obj is not None
    if w.id == "pressure":
        brush, _u = brush_settings(context)
        return bool(brush and brush.use_pressure_size), "Pressure", brush is not None
    if w.id == "focus":
        return bool(_session.get("focus")), "Focus", True
    if w.id.startswith("lmask:"):
        keys = layer_keys(obj) if obj else []
        i = w.data["index"]
        return i < len(keys) and bool(keys[i].vertex_group), "Mask", True
    if w.id == "game_export":
        src, crystal = kiln_pair(context)
        return False, "Game Export", crystal is not None and baked(crystal)
    if w.id == "view":
        src, crystal = kiln_pair(context)
        if crystal is None or not baked(crystal):
            return False, "View: Sculpt", False
        on = kiln_view_on(context)
        return on, "View: Kiln" if on else "View: Sculpt", True
    return False, w.data.get("label", ""), True


def cycle_look(context):
    area = lava_area()
    if area is None:
        return
    shading = area.spaces.active.shading
    have = {sl.name for sl in context.preferences.studio_lights if sl.type == 'MATCAP'}
    looks = [(n, f) for n, f in LOOKS if f in have] or [("Default", shading.studio_light)]
    files = [f for _n, f in looks]
    k = (files.index(shading.studio_light) + 1) % len(looks) if shading.studio_light in files else 0
    if shading.type != 'SOLID':
        shading.type = 'SOLID'
    shading.light = 'MATCAP'
    shading.studio_light = looks[k][1]
    _session["look"] = looks[k][0]
    say(f"Look: {looks[k][0]}")


def symmetrize(context):
    obj = sculpt_object(context)
    if obj is None:
        return
    set_mode(context, 'SCULPT')
    try:
        bpy.ops.sculpt.symmetrize()
        side = context.tool_settings.sculpt.symmetrize_direction.replace("_", " ").lower()
        say(f"Symmetrized ({side})")
    except RuntimeError as error:
        say(f"Couldn't symmetrize: {str(error).strip()}")


def toggle_pressure(context):
    brush, _u = brush_settings(context)
    if brush is None:
        return
    on = not brush.use_pressure_size
    brush.use_pressure_size = on
    brush.use_pressure_strength = on
    say("Pen pressure drives size and strength" if on else "Pen pressure off")


def sculpt_mask_values(obj):
    """The sculpt mask as a numpy array per vertex, or None. Call in Object Mode."""
    import numpy as np
    attr = obj.data.attributes.get(".sculpt_mask")
    if attr is None or attr.domain != 'POINT':
        return None
    values = np.empty(len(obj.data.vertices), np.float32)
    attr.data.foreach_get("value", values)
    return values


def layer_mask(context, index):
    """A layer's mask: the layer only shows where you masked. Made from the current sculpt
    mask (Mask tools or the Mask brush); click again to let the layer show everywhere."""
    import numpy as np
    obj = sculpt_object(context)
    keys = layer_keys(obj) if obj else []
    if index <= 0 or index >= len(keys):
        return
    key = keys[index]
    if key.vertex_group:
        group = obj.vertex_groups.get(key.vertex_group)
        key.vertex_group = ""
        if group is not None and group.name.startswith("Lava Mask"):
            obj.vertex_groups.remove(group)
        say(f"{key.name} shows everywhere again")
        return
    set_mode(context, 'OBJECT')
    values = sculpt_mask_values(obj)
    if values is None or values.max() < 0.01:
        set_mode(context, 'SCULPT')
        say("Mask an area first (Mask tools or the Mask brush) - the layer will then show only there")
        return
    name = f"Lava Mask {key.name}"
    old = obj.vertex_groups.get(name)
    if old is not None:
        obj.vertex_groups.remove(old)
    group = obj.vertex_groups.new(name=name)
    q = np.round(values, 2)
    for w in np.unique(q):
        if w > 0:
            group.add(np.nonzero(q == w)[0].tolist(), float(w), 'REPLACE')
    key.vertex_group = group.name
    set_mode(context, 'SCULPT')
    try:
        bpy.ops.paint.mask_flood_fill(mode='VALUE', value=0.0)
    except RuntimeError:
        pass
    say(f"{key.name} now shows only where you masked (mask cleared so you can keep sculpting)")


# --- Stamp: drop an image on the clay and it becomes relief ---

def stamp_image(context, filepath, mx, my, depth_scale=1.0):
    """Press a picture into the surface under (mx, my) in Lava's viewport: bright = raised.
    Uses the brush size as the stamp size; works on the active sculpt layer."""
    import numpy as np
    from bpy_extras import view3d_utils
    obj = sculpt_object(context)
    area = lava_area()
    if obj is None or area is None:
        return "No sculpt to stamp on"
    region, rv3d = region_of(area), area.spaces.active.region_3d
    origin = view3d_utils.region_2d_to_origin_3d(region, rv3d, (mx, my))
    direction = view3d_utils.region_2d_to_vector_3d(region, rv3d, (mx, my))
    set_mode(context, 'OBJECT')
    inv = obj.matrix_world.inverted()
    ok, loc, nor, _face = obj.ray_cast(inv @ origin, (inv.to_3x3() @ direction).normalized())
    if not ok:
        set_mode(context, 'SCULPT')
        return "Point at the clay - the stamp lands where the cursor is"
    hit = obj.matrix_world @ loc
    normal = (obj.matrix_world.to_3x3().inverted().transposed() @ nor).normalized()
    edge = view3d_utils.region_2d_to_location_3d(region, rv3d, (mx + get_size(context), my), hit)
    radius = max((edge - hit).length, 1e-4)
    right = rv3d.view_rotation @ Vector((1, 0, 0))
    u = right - normal * right.dot(normal)
    u = u.normalized() if u.length > 1e-4 else normal.orthogonal().normalized()
    v = normal.cross(u)
    img = bpy.data.images.load(filepath, check_existing=True)
    W, H = img.size
    if W == 0 or H == 0:
        set_mode(context, 'SCULPT')
        return "Couldn't read that image"
    px = np.empty(W * H * 4, np.float32)
    img.pixels.foreach_get(px)
    px = px.reshape(H, W, 4)
    lum = (px[..., 0] * 0.2126 + px[..., 1] * 0.7152 + px[..., 2] * 0.0722) * px[..., 3]
    keys = layer_keys(obj)
    target = keys[obj.active_shape_key_index].data if keys and obj.active_shape_key_index > 0 else obj.data.vertices
    n = len(obj.data.vertices)
    co = np.empty(n * 3, np.float32)
    target.foreach_get("co", co)
    co = co.reshape(n, 3).astype(np.float64)
    mw = np.array(obj.matrix_world)
    world = co @ mw[:3, :3].T + mw[:3, 3]
    vn = np.empty(n * 3, np.float32)
    obj.data.vertices.foreach_get("normal", vn)
    vn = vn.reshape(n, 3) @ np.array(obj.matrix_world.to_3x3().inverted().transposed()).T
    vn /= np.maximum(np.linalg.norm(vn, axis=1, keepdims=True), 1e-9)
    d = world - np.array(hit)
    du, dv, dn = d @ np.array(u) / radius, d @ np.array(v) / radius, d @ np.array(normal)
    aspect = W / H
    du_img = du / max(aspect, 1.0)
    dv_img = dv / max(1.0 / aspect, 1.0)
    inside = (np.abs(du_img) <= 1) & (np.abs(dv_img) <= 1) & (np.abs(dn) < radius) & (vn @ np.array(normal) > 0.2)
    if inside.sum() < 50:
        set_mode(context, 'SCULPT')
        return "Too few faces under the stamp - Remesh for more clay, or make the brush bigger"
    xs = np.clip(((du_img[inside] * 0.5 + 0.5) * (W - 1)).astype(int), 0, W - 1)
    ys = np.clip(((dv_img[inside] * 0.5 + 0.5) * (H - 1)).astype(int), 0, H - 1)
    edge_d = np.maximum(np.abs(du_img[inside]), np.abs(dv_img[inside]))
    fade = np.clip((1.0 - edge_d) / 0.12, 0, 1)
    amount = lum[ys, xs] * fade * radius * 0.12 * depth_scale
    world[inside] += np.array(normal)[None, :] * amount[:, None]
    local = (world - mw[:3, 3]) @ np.linalg.inv(mw[:3, :3]).T
    target.foreach_set("co", local.astype(np.float32).ravel())
    obj.data.update()
    set_mode(context, 'SCULPT')
    return None


class LAVA_OT_stamp(bpy.types.Operator):
    """Press an image into the clay as relief (bright = raised). Drop a picture on the model, or pick one"""
    bl_idname = "lava.stamp"
    bl_label = "Stamp Image"
    bl_options = {'REGISTER', 'UNDO'}
    filepath: bpy.props.StringProperty(subtype='FILE_PATH', options={'SKIP_SAVE'})
    filter_image: bpy.props.BoolProperty(default=True, options={'HIDDEN', 'SKIP_SAVE'})
    depth: bpy.props.FloatProperty(name="Depth", default=1.0, min=-3.0, max=3.0)
    mx: bpy.props.IntProperty(default=-1, options={'HIDDEN', 'SKIP_SAVE'})
    my: bpy.props.IntProperty(default=-1, options={'HIDDEN', 'SKIP_SAVE'})

    @classmethod
    def poll(cls, context):
        return _session is not None

    def invoke(self, context, event):
        if self.filepath:  # dropped onto the viewport
            area = lava_area()
            region = region_of(area) if area else None
            if region is not None and event is not None:
                self.mx, self.my = event.mouse_x - region.x, event.mouse_y - region.y
            return self.execute(context)
        context.window_manager.fileselect_add(self)
        return {'RUNNING_MODAL'}

    def execute(self, context):
        area = lava_area()
        if area is None or not self.filepath:
            return {'CANCELLED'}
        region = region_of(area)
        mx, my = (self.mx, self.my) if self.mx >= 0 else (region.width // 2, region.height // 2)
        window = next(w for w in context.window_manager.windows if area in w.screen.areas[:])
        with context.temp_override(window=window, area=area, region=region):
            problem = stamp_image(bpy.context, bpy.path.abspath(self.filepath), mx, my, self.depth)
        if problem:
            say(problem)
            self.report({'WARNING'}, problem)
            return {'CANCELLED'}
        say(f"Stamped {os.path.basename(self.filepath)}")
        area.tag_redraw()
        return {'FINISHED'}


class LAVA_FH_stamp(bpy.types.FileHandler):
    bl_idname = "LAVA_FH_stamp"
    bl_label = "Lava stamp"
    bl_import_operator = "lava.stamp"
    bl_file_extensions = STAMP_TYPES

    @classmethod
    def poll_drop(cls, context):
        return _session is not None and context.area is not None and context.area.type == 'VIEW_3D'


# --- History strip: Lava's own snapshots, so it never drifts from Blender's undo steps ---

def _snapshot(obj):
    import numpy as np
    n = len(obj.data.vertices)
    keys = layer_keys(obj)
    blocks = [k.data for k in keys] if keys else [obj.data.vertices]
    out = []
    for b in blocks:
        a = np.empty(n * 3, np.float32)
        b.foreach_get("co", a)
        out.append(a)
    return {"obj": obj.name, "verts": n, "keys": len(keys), "co": out, "tex": None,
            "values": [k.value for k in keys], "mute": [k.mute for k in keys]}


def history_push(context):
    obj = sculpt_object(context)
    if obj is None or obj.mode != 'SCULPT':
        return
    hist = _session.setdefault("history", [])
    pos = _session.get("hist_pos", len(hist) - 1)
    if hist and (hist[-1]["obj"] != obj.name or hist[-1]["verts"] != len(obj.data.vertices)
                 or hist[-1]["keys"] != len(layer_keys(obj))):
        hist.clear()  # another object, a remesh or a new layer: old snapshots no longer fit
        pos = -1
    del hist[pos + 1:]  # going back then sculpting drops the steps you left
    hist.append(_snapshot(obj))
    while len(hist) > HISTORY_MAX or (len(hist) > 1 and sum(a.size for h in hist for a in h["co"]) > HISTORY_BUDGET):
        hist.pop(0)
    _session["hist_pos"] = len(hist) - 1
    _session["hist_capture"] = True


def history_jump(context, k):
    hist = _session.get("history", [])
    obj = sculpt_object(context)
    if k >= len(hist) or obj is None or hist[k]["obj"] != obj.name or hist[k]["verts"] != len(obj.data.vertices):
        say("That step belongs to a different version of the mesh")
        return
    snap = hist[k]
    set_mode(context, 'OBJECT')
    keys = layer_keys(obj)
    blocks = [kb.data for kb in keys] if keys else [obj.data.vertices]
    if len(blocks) != len(snap["co"]):
        set_mode(context, 'SCULPT')
        say("Layers changed since then - can't go back to that step")
        return
    for b, a in zip(blocks, snap["co"]):
        b.foreach_set("co", a)
    for kb, val, mute in zip(keys, snap["values"], snap["mute"]):
        kb.value, kb.mute = val, mute
    obj.data.update()
    set_mode(context, 'SCULPT')
    _session["hist_pos"] = k
    say(f"Back to step {k + 1} of {len(hist)} - sculpt on to continue from here")


# --- Kiln extras: curvature map and game-ready export ---

def curvature_map(crystal):
    """Curvature from the baked normal map: edges light, cavities dark, flat 50% grey."""
    import numpy as np
    mat = crystal.active_material
    nodes = mat.node_tree.nodes if mat and mat.node_tree else []
    normal = next((n.image for n in nodes if n.type == 'TEX_IMAGE' and n.image and n.image.name.endswith("_normal")), None)
    if normal is None:
        return None
    W, H = normal.size
    px = np.empty(W * H * 4, np.float32)
    normal.pixels.foreach_get(px)
    n = px.reshape(H, W, 4)[..., :3] * 2 - 1
    gx = np.zeros((H, W), np.float32)
    gy = np.zeros((H, W), np.float32)
    gx[:, 1:-1] = n[:, 2:, 0] - n[:, :-2, 0]
    gy[1:-1, :] = n[2:, :, 1] - n[:-2, :, 1]
    c = gx + gy
    c = (c + np.roll(c, 1, 0) + np.roll(c, -1, 0) + np.roll(c, 1, 1) + np.roll(c, -1, 1)) / 5
    scale = float(np.percentile(np.abs(c), 99)) or 1.0
    value = np.clip(0.5 + c / scale * 0.5, 0, 1)
    name = f"{crystal.name}_curvature"
    img = bpy.data.images.get(name)
    if img is not None:
        bpy.data.images.remove(img)
    img = bpy.data.images.new(name, W, H)
    img.colorspace_settings.name = 'Non-Color'
    out = np.ones((H, W, 4), np.float32)
    out[..., :3] = value[..., None]
    img.pixels.foreach_set(out.ravel())
    mr = _retopo()
    if mr is not None:
        mr._save(img, "CURVATURE")
    else:
        img.pack()
    tree = mat.node_tree
    tex = next((nd for nd in tree.nodes if nd.type == 'TEX_IMAGE' and nd.label.startswith("Curvature")), None)
    tex = tex or tree.nodes.new("ShaderNodeTexImage")
    tex.image = img
    tex.label = "Curvature (edges light, cavities dark - use as a mask)"
    tex.location = (-900, -400)
    return img


def game_export(context):
    src, crystal = kiln_pair(context)
    if crystal is None or not baked(crystal):
        say("Crystallize and Bake to Kiln first - Game Export sends the baked low-poly")
        return None
    folder = os.path.join(os.path.dirname(bpy.data.filepath), "exports") if bpy.data.filepath else bpy.app.tempdir
    os.makedirs(folder, exist_ok=True)
    safe = "".join(c if c.isalnum() or c in "-_" else "_" for c in crystal.name)
    path = os.path.join(folder, f"{safe}.glb")
    active = context.view_layer.objects.active
    set_mode(context, 'OBJECT')
    hidden = crystal.hide_get()
    crystal.hide_set(False)
    for o in context.selected_objects:
        o.select_set(False)
    crystal.select_set(True)
    context.view_layer.objects.active = crystal
    try:
        bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_apply=True)
        say(f"Game-ready GLB (mesh + normal map): {path}")
    except RuntimeError as error:
        say(f"Export failed: {str(error).strip()}")
        path = None
    finally:
        crystal.hide_set(hidden)
        if active is not None:
            for o in context.selected_objects:
                o.select_set(False)
            active.hide_set(False)
            active.select_set(True)
            context.view_layer.objects.active = active
        set_mode(context, 'SCULPT')
    return path


_turntable = {}  # what the running turntable render changed, to put back afterwards


def turntable(context, invoke=True):
    """Render the active object spinning on a plinth to an MP4 (clay if it has no material,
    its baked maps if it has them). Everything it adds or changes is put back afterwards."""
    obj = sculpt_object(context)
    if obj is None or _turntable:
        return None
    set_mode(context, 'OBJECT')
    sc = context.scene
    r = sc.render
    saved = {"engine": r.engine, "camera": sc.camera, "frame": (sc.frame_start, sc.frame_end, sc.frame_current),
             "filepath": r.filepath, "res": (r.resolution_x, r.resolution_y, r.resolution_percentage),
             "fps": (r.fps, r.fps_base), "transparent": r.film_transparent, "world": sc.world,
             "media": r.image_settings.media_type, "ff": (r.ffmpeg.format, r.ffmpeg.codec, r.ffmpeg.constant_rate_factor)}
    if hasattr(sc, "eevee"):
        saved["samples"] = sc.eevee.taa_render_samples
    hidden = []
    for o in sc.objects:
        if o is not obj and not o.hide_render:
            o.hide_render = True
            hidden.append(o.name)
    corners = [obj.matrix_world @ Vector(c) for c in obj.bound_box]
    lo = Vector(tuple(min(c[i] for c in corners) for i in range(3)))
    hi = Vector(tuple(max(c[i] for c in corners) for i in range(3)))
    centre, size = (lo + hi) / 2, max((hi - lo).length, 0.01)
    made = []

    def link(o):
        sc.collection.objects.link(o)
        made.append(o)
        return o
    pivot = link(bpy.data.objects.new("Lava Turntable", None))
    pivot.location = centre
    fc = pivot.driver_add("rotation_euler", 2)
    fc.driver.type = 'SCRIPTED'
    fc.driver.expression = f"(frame - 1) / {TURNTABLE_FRAMES} * 6.283185307"  # simple expression: no Python needed
    cam = link(bpy.data.objects.new("Lava Turntable Cam", bpy.data.cameras.new("Lava Turntable Cam")))
    cam.parent = pivot
    cam.data.lens = 70
    dist = size * 2.1
    cam.location = (0, -dist, size * 0.32)
    cam.rotation_euler = (math.radians(90) - math.atan2(size * 0.32, dist), 0, 0)
    for name, energy, rot in (("Lava Key", 3.5, (50, 0, -40)), ("Lava Rim", 2.0, (-60, 0, 150))):
        light = link(bpy.data.objects.new(name, bpy.data.lights.new(name, 'SUN')))
        light.data.energy = energy
        light.data.angle = math.radians(8)
        light.rotation_euler = tuple(math.radians(a) for a in rot)
    plinth_me = bpy.data.meshes.new("Lava Plinth")
    import bmesh
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=64, radius1=1, radius2=1, depth=1)
    bm.to_mesh(plinth_me)
    bm.free()
    plinth = link(bpy.data.objects.new("Lava Plinth", plinth_me))
    foot = max(hi.x - lo.x, hi.y - lo.y) * 0.65
    plinth.scale = (foot, foot, size * 0.04)
    plinth.location = (centre.x, centre.y, lo.z - size * 0.02)
    mats = []
    pm = bpy.data.materials.new("Lava Plinth")
    pm.diffuse_color = (0.05, 0.05, 0.055, 1)
    if pm.node_tree is None:
        pm.use_nodes = True
    pb = next(n for n in pm.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    pb.inputs["Base Color"].default_value = (0.03, 0.03, 0.035, 1)
    pb.inputs["Roughness"].default_value = 0.6
    plinth_me.materials.append(pm)
    mats.append(pm)
    clay_slot = False
    if not any(obj.data.materials):
        clay = bpy.data.materials.new("Lava Clay Render")
        if clay.node_tree is None:
            clay.use_nodes = True
        cb = next(n for n in clay.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
        cb.inputs["Base Color"].default_value = (0.62, 0.52, 0.45, 1)
        cb.inputs["Roughness"].default_value = 0.5
        obj.data.materials.append(clay)
        mats.append(clay)
        clay_slot = True
    world = bpy.data.worlds.new("Lava Turntable")
    world.color = (0.035, 0.035, 0.04)
    if world.node_tree is None:
        world.use_nodes = True
    bg = next((n for n in world.node_tree.nodes if n.type == 'BACKGROUND'), None)
    if bg is not None:
        bg.inputs["Color"].default_value = (0.035, 0.035, 0.04, 1)
    sc.world = world
    r.engine = 'BLENDER_EEVEE' if 'BLENDER_EEVEE' in {e.identifier for e in r.bl_rna.properties['engine'].enum_items} \
        else 'BLENDER_EEVEE_NEXT'
    if hasattr(sc, "eevee"):
        sc.eevee.taa_render_samples = 32
    sc.camera = cam
    sc.frame_start, sc.frame_end, sc.frame_current = 1, TURNTABLE_FRAMES, 1
    r.resolution_x = r.resolution_y = TURNTABLE_SIZE
    r.resolution_percentage = 100
    r.fps, r.fps_base = 24, 1.0
    r.film_transparent = False
    r.image_settings.media_type = 'VIDEO'
    r.image_settings.file_format = 'FFMPEG'
    r.ffmpeg.format, r.ffmpeg.codec, r.ffmpeg.constant_rate_factor = 'MPEG4', 'H264', 'HIGH'
    folder = os.path.join(os.path.dirname(bpy.data.filepath), "turntables") if bpy.data.filepath \
        else bpy.app.tempdir
    os.makedirs(folder, exist_ok=True)
    safe = "".join(c if c.isalnum() or c in "-_" else "_" for c in obj.name)
    r.filepath = os.path.join(folder, f"{safe}_turntable_")
    out = r.frame_path(frame=1)
    _turntable.update(saved=saved, hidden=hidden, made=made, mats=mats, world=world, obj=obj.name,
                      clay_slot=clay_slot, out=out)
    if invoke:
        for h in (bpy.app.handlers.render_complete, bpy.app.handlers.render_cancel):
            h.append(_turntable_done)
        bpy.ops.render.render('INVOKE_DEFAULT', animation=True)
        say("Turntable rendering... (Esc in the render window stops it)")
        return out
    try:
        bpy.ops.render.render(animation=True)
    finally:
        _turntable_restore()
    return out


def _turntable_done(*_args):
    for h in (bpy.app.handlers.render_complete, bpy.app.handlers.render_cancel):
        if _turntable_done in h:
            h.remove(_turntable_done)
    bpy.app.timers.register(_turntable_restore, first_interval=0.1)  # not from inside the render callback


def _turntable_restore():
    if not _turntable:
        return None
    sc = bpy.context.scene
    r = sc.render
    sv = _turntable["saved"]
    r.engine = sv["engine"]
    sc.camera = sv["camera"]
    sc.frame_start, sc.frame_end, sc.frame_current = sv["frame"]
    r.filepath = sv["filepath"]
    r.resolution_x, r.resolution_y, r.resolution_percentage = sv["res"]
    r.fps, r.fps_base = sv["fps"]
    r.film_transparent = sv["transparent"]
    r.image_settings.media_type = sv["media"]
    r.ffmpeg.format, r.ffmpeg.codec, r.ffmpeg.constant_rate_factor = sv["ff"]
    if "samples" in sv and hasattr(sc, "eevee"):
        sc.eevee.taa_render_samples = sv["samples"]
    sc.world = sv["world"]
    for name in _turntable["hidden"]:
        o = bpy.data.objects.get(name)
        if o is not None:
            o.hide_render = False
    obj = bpy.data.objects.get(_turntable["obj"])
    if obj is not None and _turntable["clay_slot"]:
        obj.data.materials.pop(index=len(obj.data.materials) - 1)
    for o in _turntable["made"]:
        data = o.data
        bpy.data.objects.remove(o)
        if data is not None and data.users == 0:
            for coll in (bpy.data.cameras, bpy.data.lights, bpy.data.meshes):
                if data.name in coll and coll[data.name] == data:
                    coll.remove(data)
                    break
    for m in _turntable["mats"]:
        if m.users == 0:
            bpy.data.materials.remove(m)
    if _turntable["world"].users == 0:
        bpy.data.worlds.remove(_turntable["world"])
    out = _turntable["out"]
    _turntable.clear()
    if _session is not None:
        say(f"Turntable saved: {out}" if os.path.exists(out) else "Turntable stopped")
        area = lava_area()
        if area is not None:
            area.tag_redraw()
    return None


def run_action(context, wid):
    obj = sculpt_object(context)
    if wid == "save":
        if bpy.data.filepath:
            bpy.ops.wm.save_mainfile()
            say("Saved")
        else:
            bpy.ops.wm.save_as_mainfile('INVOKE_DEFAULT')
    elif wid == "export":
        bpy.ops.wm.obj_export('INVOKE_DEFAULT', export_selected_objects=True)
    elif wid == "exit":
        _session["closing"] = True
    elif wid == "undo":
        if _session.get("history") and _session.get("hist_pos", 0) > 0:
            history_jump(context, _session["hist_pos"] - 1)
            return
        try:
            bpy.ops.ed.undo()
        except RuntimeError:
            say("Nothing to undo")
    elif wid == "redo":
        hist = _session.get("history", [])
        if hist and _session.get("hist_pos", len(hist) - 1) < len(hist) - 1:
            history_jump(context, _session["hist_pos"] + 1)
            return
        try:
            bpy.ops.ed.redo()
        except RuntimeError:
            say("Nothing to redo")
    elif wid == "turntable":
        if _turntable:
            say("A turntable is already rendering")
        else:
            turntable(context)
    elif wid.startswith("qmask:"):
        quick_mask(context, wid[6:])
    elif wid == "look":
        cycle_look(context)
    elif wid == "stamp":
        bpy.ops.lava.stamp('INVOKE_DEFAULT')
    elif wid.startswith("sym:") and obj is not None:
        prop = f"use_mirror_{wid[4:]}"
        setattr(obj.data, prop, not getattr(obj.data, prop))
    elif wid == "symfix":
        symmetrize(context)
    elif wid == "pressure":
        toggle_pressure(context)
    elif wid == "focus":
        _session["focus"] = not _session.get("focus")
        say("Focus mode - tap Focus again for the full Lava" if _session["focus"] else "")
    elif wid.startswith("lmask:"):
        layer_mask(context, int(wid.split(":")[1]))
    elif wid.startswith("hist:"):
        history_jump(context, int(wid.split(":")[1]))
    elif wid == "game_export":
        game_export(context)
    elif wid == "tools":
        region = context.region
        open_crucible(region.width / 2, region.height / 2)
    elif wid == "invert":
        toggle_invert(context)
    elif wid.startswith("solo:"):
        solo_layer(context, int(wid.split(":")[1]))
    elif wid.startswith("eye:"):
        toggle_layer(context, int(wid.split(":")[1]))
    elif wid == "view":
        src, crystal = kiln_pair(context)
        if crystal is None or not baked(crystal):
            say("Crystallize and Bake to Kiln first - then this flips between sculpt and bake")
        else:
            set_kiln_view(context, not kiln_view_on(context))
    elif wid == "symmetry" and obj is not None:
        obj.data.use_mirror_x = not obj.data.use_mirror_x
    elif wid.startswith("tool:"):
        pick_brush(context, wid[5:])
    elif wid == "add_layer":
        add_layer(context)
    elif wid.startswith("del_layer:"):
        unsolo(context)
        delete_layer(context, int(wid.split(":")[1]))
    elif wid.startswith("layer:"):
        index = 0 if wid == "layer:base" else int(wid.split(":")[1])
        select_layer(context, index)
    elif wid.startswith("object:"):
        unsolo(context)
        area = lava_area()
        if area is not None and area.spaces.active.shading.type == 'MATERIAL':
            area.spaces.active.shading.type = 'SOLID'
        switch_object(context, wid[7:])
    elif wid == "add_object":
        new_clay(context)
    elif wid.startswith("flow:"):
        key = wid[5:]
        _session["flow"][key] = not _session["flow"][key]
    elif wid == "target":
        options = CRYSTAL_TARGETS
        current = options.index(_session["target"]) if _session["target"] in options else 0
        _session["target"] = options[(current + 1) % len(options)]
    elif wid in {"crystallize", "kiln"}:
        _session["busy"] = wid
        # Draw "Working..." first, then run on the next tick so the button shows it.
        bpy.app.timers.register(lambda: run_heavy(wid), first_interval=0.05)


def run_heavy(wid):
    area = lava_area()
    if area is None:
        return None
    window = next(w for w in bpy.context.window_manager.windows if area in w.screen.areas[:])
    with bpy.context.temp_override(window=window, area=area, region=region_of(area)):
        try:
            crystallize(bpy.context) if wid == "crystallize" else bake_kiln(bpy.context)
        finally:
            if _session is not None:
                _session["busy"] = None
            area.tag_redraw()
    return None


def crucible_run(context, index, items=None):
    label, kind, value = (items or crucible_items())[index]
    if kind == 'BRUSH':
        pick_brush(context, value)
    elif value == 'REMESH':
        remesh(context)
    elif value == 'ADD_LAYER':
        add_layer(context)


# ---------------------------------------------------------------------------
# Entering, the live UI, leaving

def frame_object(area, obj):
    """Point the view at the clay, filling about the middle of the screen. (View Selected
    does nothing in Sculpt Mode, so the view is set directly.)"""
    corners = [obj.matrix_world @ Vector(c) for c in obj.bound_box]
    lo = Vector(tuple(min(c[i] for c in corners) for i in range(3)))
    hi = Vector(tuple(max(c[i] for c in corners) for i in range(3)))
    view = area.spaces.active.region_3d
    view.view_location = (lo + hi) / 2
    view.view_distance = max((hi - lo).length, 0.01) * 1.6


def enter_lava(context):
    global _session
    area = context.area
    if area is None or area.type != 'VIEW_3D':
        return "Run Lava from a 3D Viewport"
    obj = sculpt_object(context)
    if obj is None:
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=6, radius=1.0, location=context.scene.cursor.location)
        obj = context.active_object
        obj.name = "Lava Clay"
        obj.data.shade_smooth()

    space = area.spaces.active
    shading, overlay = space.shading, space.overlay
    saved = {
        "space": {},  # filled in by go_zen as it hides each bar
        "shading": {k: getattr(shading, k) for k in ("type", "light", "studio_light", "show_cavity", "cavity_type",
                                                     "background_type", "background_color", "color_type")},
        "overlay": {k: getattr(overlay, k) for k in ("show_floor", "show_axis_x", "show_axis_y", "show_cursor",
                                                     "show_text", "show_stats")},
    }
    saved["shading"]["background_color"] = tuple(saved["shading"]["background_color"])
    shading.type = 'SOLID'
    shading.light = 'MATCAP'
    matcaps = {sl.name for sl in context.preferences.studio_lights if sl.type == 'MATCAP'}
    shading.studio_light = next((m for m in MATCAPS if m in matcaps), shading.studio_light)
    shading.show_cavity = True
    shading.cavity_type = 'BOTH'
    shading.background_type = 'VIEWPORT'
    shading.background_color = BACKDROP
    for key in saved["overlay"]:
        setattr(overlay, key, False)

    _session = {"area": area.as_pointer(), "saved": saved, "flow": {"use_mesh_symmetry": True,
                "use_preserve_sharp": False, "use_preserve_boundary": True}, "target": 5000, "brush": "Clay Strips",
                "hover": None, "drag": None, "crucible": None, "busy": None, "closing": False}
    set_mode(context, 'SCULPT')  # also hides Blender's bars (after the switch, which re-shows them)
    pick_brush(context, "Clay Strips")
    go_zen(context)
    frame_object(area, obj)
    if len(obj.data.polygons) < LOW_POLY:
        say(f"Only {len(obj.data.polygons)} faces - right-click > Remesh for enough clay to sculpt")
    else:
        say("Welcome to Lava - right-click for the Crucible")
    return None


def leave_lava(context):
    global _session
    if _session is None:
        return
    area = lava_area()
    if area is not None:
        space = area.spaces.active
        saved = _session["saved"]
        for key, value in saved["space"].items():
            try:
                setattr(space, key, value)
            except (AttributeError, TypeError):
                pass
        window = next((w for w in context.window_manager.windows if area in w.screen.areas[:]), None)
        for region_type in saved.get("regions", []):
            if window is None or bar_showing(area, region_type):
                continue  # already back
            with context.temp_override(window=window, area=area):
                try:
                    bpy.ops.screen.region_toggle(region_type=region_type)
                except (RuntimeError, TypeError):
                    pass
        for key, value in saved["shading"].items():
            try:
                setattr(space.shading, key, value)
            except (TypeError, ValueError):
                pass
        for key, value in saved["overlay"].items():
            setattr(space.overlay, key, value)
        area.tag_redraw()
    unsolo(context)
    _session = None
    _thumbs.clear()


class LAVA_OT_enter(bpy.types.Operator):
    """Open Lava: a calm sculpting space with a tool rack, sculpt layers, retopo and bake"""
    bl_idname = "lava.enter"
    bl_label = "Lava"

    def invoke(self, context, event):
        if _session is not None:
            _session["closing"] = True  # second click closes it
            return {'FINISHED'}
        problem = enter_lava(context)
        if problem:
            self.report({'ERROR'}, problem)
            return {'CANCELLED'}
        bpy.ops.lava.ui('INVOKE_DEFAULT')
        return {'FINISHED'}

    def execute(self, context):
        return self.invoke(context, None)


class LAVA_OT_exit(bpy.types.Operator):
    """Leave Lava and restore the viewport"""
    bl_idname = "lava.exit"
    bl_label = "Exit Lava"

    def execute(self, context):
        if _session is not None:
            _session["closing"] = True
        return {'FINISHED'}


class LAVA_OT_ui(bpy.types.Operator):
    """Lava's interface: handles clicks on Lava's own controls, passes everything else to sculpting"""
    bl_idname = "lava.ui"
    bl_label = "Lava UI"

    def invoke(self, context, event):
        self._handle = bpy.types.SpaceView3D.draw_handler_add(draw_lava, (), 'WINDOW', 'POST_PIXEL')
        self._timer = context.window_manager.event_timer_add(0.5, window=context.window)  # previews, messages
        context.window_manager.modal_handler_add(self)
        context.area.tag_redraw()
        return {'RUNNING_MODAL'}

    def finish(self, context):
        bpy.types.SpaceView3D.draw_handler_remove(self._handle, 'WINDOW')
        context.window_manager.event_timer_remove(self._timer)
        leave_lava(context)
        return {'FINISHED'}

    def modal(self, context, event):
        area = lava_area()
        if _session is None or area is None or _session["closing"]:
            return self.finish(context)
        if event.type == 'TIMER':
            if _wanted or _queue or "__busy__" in _asked:
                render_wanted_previews(context)
            area.tag_redraw()
            return {'PASS_THROUGH'}
        # Only events inside Lava's viewport are ours to look at.
        inside = area.x <= event.mouse_x <= area.x + area.width and area.y <= event.mouse_y <= area.y + area.height
        region = region_of(area)
        mx, my = event.mouse_x - region.x, event.mouse_y - region.y
        crucible = _session["crucible"]

        if crucible is not None:  # the radial menu owns the mouse while it's open
            if event.type == 'MOUSEMOVE':
                crucible["hover"] = crucible_pick(crucible, mx, my)
                area.tag_redraw()
            elif (event.type == 'RIGHTMOUSE' and event.value == 'RELEASE') or \
                    (event.type == 'LEFTMOUSE' and event.value == 'PRESS'):
                pick = crucible_pick(crucible, mx, my)
                _session["crucible"] = None
                if pick is not None:
                    with context.temp_override(area=area, region=region):
                        crucible_run(context, pick, crucible["items"])
                area.tag_redraw()
            elif event.type == 'ESC':
                _session["crucible"] = None
                area.tag_redraw()
            return {'RUNNING_MODAL'}

        if not inside:
            return {'PASS_THROUGH'}
        with context.temp_override(area=area, region=region):
            widgets = build_layout(context, region)
        hit = next((w for w in reversed(widgets) if w.kind not in {'PANEL', 'LABEL', 'HEADER'} and w.hit(mx, my)), None)
        over_ui = any(w.hit(mx, my) for w in widgets if w.kind == 'PANEL') or hit is not None

        if event.type == 'MOUSEMOVE':
            drag = _session["drag"]
            if drag is not None:
                with context.temp_override(area=area, region=region):
                    self.drag_to(context, drag, mx, my)
                area.tag_redraw()
                return {'RUNNING_MODAL'}
            new_hover = hit.id if hit else None
            if new_hover != _session["hover"]:
                _session["hover"] = new_hover
                area.tag_redraw()
            return {'PASS_THROUGH'}

        if event.type in {'LEFTMOUSE', 'PEN'} and event.value == 'RELEASE' and _session.get("stroking"):
            _session["stroking"] = False
            with context.temp_override(area=area, region=region):
                history_push(context)
            area.tag_redraw()
        if event.type == 'LEFTMOUSE':
            if event.value == 'RELEASE' and _session["drag"] is not None:
                _session["drag"] = None
                return {'RUNNING_MODAL'}
            if event.value == 'PRESS' and not over_ui and context.active_object is not None \
                    and context.active_object.mode == 'SCULPT':
                if not _session.get("history"):
                    with context.temp_override(area=area, region=region):
                        history_push(context)  # the state before the first stroke
                _session["stroking"] = True
            if event.value == 'PRESS' and over_ui:
                if hit is not None:
                    with context.temp_override(area=area, region=region):
                        if hit.kind in {'VSLIDER', 'HSLIDER'}:
                            _session["drag"] = hit
                            self.drag_to(context, hit, mx, my)
                        else:
                            run_action(context, hit.id)
                area.tag_redraw()
                return {'RUNNING_MODAL'}  # clicks on Lava's panels never reach the sculpt

        if event.type == 'RIGHTMOUSE' and event.value == 'PRESS' and not over_ui:
            open_crucible(mx, my)
            area.tag_redraw()
            return {'RUNNING_MODAL'}
        return {'PASS_THROUGH'}

    def drag_to(self, context, widget, mx, my):
        if widget.kind == 'VSLIDER':
            t = max(0.0, min(1.0, (my - widget.y) / widget.h))
            if widget.id == "size":
                set_size(context, SIZE_RANGE[0] + t * (SIZE_RANGE[1] - SIZE_RANGE[0]))
            else:
                set_strength(context, t)
        else:
            obj = sculpt_object(context)
            keys = layer_keys(obj) if obj else []
            index = widget.data["index"]
            if index < len(keys):
                keys[index].value = max(0.0, min(1.0, (mx - widget.x) / widget.w))


def draw_header_button(self, context):
    self.layout.operator(LAVA_OT_enter.bl_idname, text="Lava", icon='SCULPTMODE_HLT')


classes = (LAVA_OT_enter, LAVA_OT_exit, LAVA_OT_ui, LAVA_OT_stamp, LAVA_FH_stamp)


def register():
    for cls in classes:
        bpy.utils.register_class(cls)
    bpy.types.VIEW3D_HT_header.append(draw_header_button)


def unregister():
    if _session is not None:
        _session["closing"] = True
    bpy.types.VIEW3D_HT_header.remove(draw_header_button)
    for cls in reversed(classes):
        bpy.utils.unregister_class(cls)
