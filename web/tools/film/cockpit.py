# Path-traced cockpit plate for the opening film (Blender Cycles, CPU).
#   PYTHONPATH=/home/claude/bl/site python3 cockpit.py <w> <h> <vfov_deg> <px> <py> <samples> <out_prefix>
# Renders the flight deck from the captain's eye over a transparent background, and writes where the display
# screens and warning lights land in the frame so the film can put live instruments on them.
# A generic narrow-body airliner flight deck, modelled from scratch: no third-party model, texture or photo.
import bpy, math, json, sys
from mathutils import Vector, Euler
from bpy_extras.object_utils import world_to_camera_view

W, H, VFOV, PX, PY, SAMPLES, OUT = int(sys.argv[1]), int(sys.argv[2]), float(sys.argv[3]), float(sys.argv[4]), float(sys.argv[5]), int(sys.argv[6]), sys.argv[7]
TEX = '/home/claude/bl/tex/'
CX = 0.53                      # the cockpit centreline is this far to the right of the captain's eye (metres)

bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene
S.render.engine = 'CYCLES'; S.cycles.device = 'CPU'; S.cycles.samples = SAMPLES; S.cycles.use_denoising = True
S.cycles.max_bounces = 6; S.cycles.caustics_reflective = False; S.cycles.caustics_refractive = False
S.render.resolution_x, S.render.resolution_y, S.render.resolution_percentage = W, H, 100
S.render.film_transparent = True; S.cycles.film_transparent_glass = True
S.render.image_settings.file_format = 'PNG'; S.render.image_settings.color_mode = 'RGBA'
S.view_settings.view_transform = 'Standard'; S.view_settings.look = 'None'
S.render.threads_mode = 'AUTO'
world = bpy.data.worlds.new('w'); S.world = world; world.use_nodes = True
world.node_tree.nodes['Background'].inputs[0].default_value = (0.02, 0.03, 0.07, 1); world.node_tree.nodes['Background'].inputs[1].default_value = 0.35

def mat(name, col, rough=0.5, metal=0.0, bump=0.0, scale=300.0, spec=0.5):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    if bump:
        n = m.node_tree.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = 8
        bp = m.node_tree.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = bump; bp.inputs['Distance'].default_value = 0.002
        m.node_tree.links.new(n.outputs['Fac'], bp.inputs['Height']); m.node_tree.links.new(bp.outputs['Normal'], b.inputs['Normal'])
    return m

def emit(name, image, strength=1.0, base=(0.01, 0.01, 0.012)):
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; b = nt.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*base, 1); b.inputs['Roughness'].default_value = 0.25
    t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(TEX + image)
    nt.links.new(t.outputs['Color'], b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = strength
    return m

LEATHER = mat('leather', (0.028, 0.028, 0.032), 0.62, bump=0.35, scale=900)
PANEL = mat('panel', (0.075, 0.088, 0.105), 0.5, bump=0.08, scale=1500)
BEZEL = mat('bezel', (0.02, 0.021, 0.024), 0.38)
FRAME = mat('frame', (0.04, 0.042, 0.047), 0.55, bump=0.1, scale=600)
KNOB = mat('knob', (0.015, 0.015, 0.016), 0.3)
TRIM = mat('trim', (0.22, 0.22, 0.21), 0.45)

def box(name, loc, size, rot=(0, 0, 0), m=None, bevel=0.0, parent=None):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot)
    o = bpy.context.object; o.name = name; o.scale = size
    if bevel:
        bpy.ops.object.transform_apply(scale=True)
        mod = o.modifiers.new('b', 'BEVEL'); mod.width = bevel; mod.segments = 3
    if m: o.data.materials.append(m)
    if parent: o.parent = parent
    return o

def cyl(name, loc, r, depth, rot=(math.pi / 2, 0, 0), m=None, parent=None):
    bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=depth, location=loc, rotation=rot, vertices=28)
    o = bpy.context.object; o.name = name
    if m: o.data.materials.append(m)
    if parent: o.parent = parent
    bpy.ops.object.shade_smooth()
    return o

def plane(name, loc, sx, sz, m, parent=None):
    """An upright rectangle facing the pilot (-Y), sx wide and sz tall, UVs the right way up."""
    bpy.ops.mesh.primitive_plane_add(size=1, location=loc, rotation=(math.pi / 2, 0, 0))
    o = bpy.context.object; o.name = name; o.scale = (sx, sz, 1)
    o.data.materials.append(m)
    if parent: o.parent = parent
    return o

def empty(name, loc, rot):
    o = bpy.data.objects.new(name, None); o.location = loc; o.rotation_euler = rot; S.collection.objects.link(o); return o

# ---- glareshield: the padded shelf under the windshield
box('glare', (CX, 0.93, -0.33), (2.5, 0.47, 0.034), (math.radians(-20), 0, 0), LEATHER, 0.014)
box('glare_lip', (CX, 0.712, -0.252), (2.5, 0.034, 0.06), (math.radians(-14), 0, 0), LEATHER, 0.014)

# ---- the strip under the lip: flight control unit in the middle, display controls and warning lights either side
EYE = empty('eyebrow', (CX, 0.735, -0.312), (math.radians(-12), 0, 0))
box('eyebrow_bg', (0, 0.012, 0), (2.1, 0.02, 0.092), m=PANEL, parent=EYE)
box('fcu', (0, 0, 0), (0.45, 0.022, 0.082), m=BEZEL, bevel=0.003, parent=EYE)
plane('fcu_face', (0, -0.0125, 0), 0.44, 0.078, emit('fcu_m', 'fcu.png', 2.2), parent=EYE)
for dx in (-0.172, -0.07, 0.052, 0.152):
    cyl('fcu_knob', (dx, -0.024, -0.02), 0.0095, 0.022, m=KNOB, parent=EYE)
marks = {}
for side, sgn in (('L', -1), ('R', 1)):
    box('efis_' + side, (sgn * 0.37, 0, 0), (0.21, 0.022, 0.082), m=BEZEL, bevel=0.003, parent=EYE)
    plane('efis_face_' + side, (sgn * 0.37, -0.0125, 0), 0.2, 0.078, emit('efis_m' + side, 'efis.png', 1.6), parent=EYE)
    for dx in (0.062, 0.012):
        cyl('efis_knob', (sgn * 0.37 + dx, -0.024, 0.004), 0.0085, 0.02, m=KNOB, parent=EYE)
    box('warn_box_' + side, (sgn * 0.56, 0, 0), (0.05, 0.022, 0.078), m=BEZEL, bevel=0.003, parent=EYE)
    marks['warn' + side] = plane('warn_' + side, (sgn * 0.56, -0.0125, 0.019), 0.04, 0.032, mat('warn_off' + side, (0.05, 0.006, 0.005), 0.3), parent=EYE)
    marks['caut' + side] = plane('caut_' + side, (sgn * 0.56, -0.0125, -0.019), 0.04, 0.032, mat('caut_off' + side, (0.05, 0.035, 0.005), 0.3), parent=EYE)

# ---- main instrument panel with the display units
PAN = empty('panel', (CX, 0.845, -0.50), (math.radians(-13), 0, 0))
box('panel_bg', (0, 0.02, 0), (2.4, 0.03, 0.4), m=PANEL, parent=PAN)
screens = {}
for name, x, img in (('pfd', -0.715, 'pfd.png'), ('nd', -0.515, 'nd.png'), ('ewd', 0.0, 'ewd.png'), ('nd2', 0.515, 'nd.png'), ('pfd2', 0.715, 'pfd.png')):
    box('du_' + name, (x, 0, 0.035), (0.176, 0.016, 0.176), m=BEZEL, bevel=0.006, parent=PAN)
    screens[name] = plane('screen_' + name, (x, -0.0092, 0.035), 0.152, 0.152, emit('scr_' + name, img, 3.0), parent=PAN)
    for bx in (-0.07, 0.07):                         # brightness knobs under each display
        cyl('du_knob', (x + bx, -0.012, -0.068), 0.006, 0.014, m=KNOB, parent=PAN)
box('isis', (-0.26, 0, 0.045), (0.085, 0.02, 0.085), m=BEZEL, bevel=0.004, parent=PAN)          # standby instrument
plane('isis_face', (-0.26, -0.0112, 0.045), 0.066, 0.066, emit('isis_m', 'pfd.png', 1.6), parent=PAN)
box('gear_panel', (0.25, 0, 0.03), (0.12, 0.02, 0.16), m=BEZEL, bevel=0.004, parent=PAN)
for i in range(3):
    plane('gear_light', (0.22 + i * 0.03, -0.0112, 0.075), 0.016, 0.012, mat('gear' + str(i), (0.01, 0.01, 0.01), 0.3), parent=PAN)
box('clock', (0.25, 0, -0.08), (0.07, 0.02, 0.05), m=BEZEL, bevel=0.004, parent=PAN)
box('panel_trim', (0, -0.002, 0.15), (2.4, 0.006, 0.006), m=TRIM, parent=PAN)
box('lower', (CX, 0.86, -1.02), (2.8, 0.5, 0.64), m=PANEL)                       # knee panels and pedestal: a dark mass below the displays

# ---- windshield posts and glass
def post(name, a, b, width, depth=0.055):
    a, b = Vector(a), Vector(b); d = b - a
    o = box(name, (0, 0, 0), (width, depth, d.length), m=FRAME, bevel=0.012)
    o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = d.to_track_quat('Z', 'X'); o.location = (a + b) / 2
    bpy.context.view_layer.update()
    print(name, 'ends at', [tuple(round(c, 3) for c in world_to_camera_view(S, cam, p)) for p in (a, b)] if S.camera else '')
    return o
post('centre_post', (CX, 1.16, -0.43), (CX, 0.72, 0.52), 0.062)
post('left_post', (-0.5, 1.0, -0.43), (-0.45, 0.6, 0.52), 0.1)
post('right_post', (CX + 1.05, 1.0, -0.43), (CX + 1.0, 0.6, 0.52), 0.1)
box('sill', (CX, 1.17, -0.43), (2.6, 0.05, 0.04), m=FRAME, bevel=0.01)
glass = bpy.data.materials.new('glass'); glass.use_nodes = True
gb = glass.node_tree.nodes['Principled BSDF']
gb.inputs['Base Color'].default_value = (1, 1, 1, 1); gb.inputs['Roughness'].default_value = 0.0; gb.inputs['Transmission Weight'].default_value = 1.0; gb.inputs['IOR'].default_value = 1.5
def pane(name, pts):
    me = bpy.data.meshes.new(name); me.from_pydata([Vector(p) for p in pts], [], [(0, 1, 2, 3)]); me.update()
    o = bpy.data.objects.new(name, me); S.collection.objects.link(o); o.data.materials.append(glass); return o
# (glass left out: its reflections of the lit strip read as a streak across the sky)  # pane('pane_left', [(-0.48, 1.02, -0.3), (CX - 0.04, 1.16, -0.3), (CX - 0.04, 0.54, 0.5), (-0.42, 0.46, 0.5)])
# (glass left out: its reflections of the lit strip read as a streak across the sky)  # pane('pane_right', [(CX + 0.04, 1.16, -0.3), (CX + 1.03, 1.02, -0.3), (CX + 0.97, 0.46, 0.5), (CX + 0.04, 0.54, 0.5)])

# ---- light: the screens light most of it; a dim warm flood from the overhead panel shows the rest
bpy.ops.object.light_add(type='AREA', location=(CX - 0.2, 0.25, 0.55), rotation=(math.radians(35), 0, 0))
L = bpy.context.object; L.data.energy = 5.0; L.data.size = 0.5; L.data.color = (1.0, 0.82, 0.62)
bpy.ops.object.light_add(type='AREA', location=(CX, 0.62, -0.19), rotation=(math.radians(180), 0, 0))     # glareshield lip light on the panel
L2 = bpy.context.object; L2.data.energy = 1.4; L2.data.size = 1.8; L2.data.size_y = 0.05; L2.data.shape = 'RECTANGLE'; L2.data.color = (1.0, 0.86, 0.7)

# ---- camera: captain's eye, straight ahead placed at (PX, PY) of the frame
cd = bpy.data.cameras.new('cam'); cam = bpy.data.objects.new('cam', cd); S.collection.objects.link(cam); S.camera = cam
cam.location = (0, 0, 0); cam.rotation_euler = (math.pi / 2, 0, 0)
cd.sensor_fit = 'VERTICAL'; cd.sensor_height = 24; cd.lens = 12 / math.tan(math.radians(VFOV / 2)); cd.clip_start = 0.05
cd.dof.use_dof = True; cd.dof.focus_distance = 60; cd.dof.aperture_fstop = 5.6
bpy.context.view_layer.update()
ahead = Vector((0, 50, 0))
def where(): bpy.context.view_layer.update(); v = world_to_camera_view(S, cam, ahead); return v.x, v.y
cd.shift_x = cd.shift_y = 0; x0, y0 = where()
cd.shift_x = 0.1; x1, _ = where(); cd.shift_x = 0
cd.shift_y = 0.1; _, y1 = where(); cd.shift_y = 0
cd.shift_x = (PX - x0) / ((x1 - x0) / 0.1); cd.shift_y = ((1 - PY) - y0) / ((y1 - y0) / 0.1)
print('straight ahead lands at', [round(v, 4) for v in where()], 'shift', round(cd.shift_x, 4), round(cd.shift_y, 4))

# ---- where things land in the frame (pixels, origin top-left), for the compositor
def quad(o):
    out = []
    for cx, cz in ((-0.5, 0.5), (0.5, 0.5), (0.5, -0.5), (-0.5, -0.5)):       # top-left, top-right, bottom-right, bottom-left
        v = world_to_camera_view(S, cam, o.matrix_world @ Vector((cx, cz, 0)))
        out.append([round(v.x * W, 2), round((1 - v.y) * H, 2)])
    return out
bpy.context.view_layer.update()
meta = {'w': W, 'h': H, 'screens': {k: quad(o) for k, o in screens.items()}, 'marks': {k: quad(o) for k, o in marks.items()}}
json.dump(meta, open(OUT + '.json', 'w'))
S.render.filepath = OUT + '.png'
bpy.ops.render.render(write_still=True)
print('rendered', OUT)
