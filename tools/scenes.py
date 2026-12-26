# Рендер 3D-фонов в Blender: python scenes.py <папка> <сцена...> [--draft]
# Нужен пакет bpy (pip install bpy). Кадр широкий, телефон видит только середину.
import bpy, sys, math, random, time
from mathutils import Vector
args = [a for a in sys.argv[1:] if a != '--draft']; OUT, NAMES = args[0], args[1:]; DRAFT = '--draft' in sys.argv
rad = math.radians

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene; s.render.engine = 'CYCLES'; c = s.cycles
    c.samples = 24 if DRAFT else 30; c.use_denoising = True; c.max_bounces = 6; c.volume_bounces = 0
    c.sample_clamp_indirect = 4; c.caustics_reflective = c.caustics_refractive = False
    s.render.resolution_x, s.render.resolution_y = (640, 400) if DRAFT else (1120, 700)
    s.view_settings.look = 'AgX - Medium High Contrast'
    random.seed(7)

def mat(col, rough=.6, metal=0, bump=.0, scale=6, var=.35, wet=0, emit=0, glass=0):
    m = bpy.data.materials.new('m'); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']
    b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    b.inputs['Base Color'].default_value = (*col, 1)
    if emit: b.inputs['Emission Color'].default_value = (*col, 1); b.inputs['Emission Strength'].default_value = emit
    if glass: b.inputs['Transmission Weight'].default_value = 1
    if bump or var or wet:
        tc = nt.nodes.new('ShaderNodeTexCoord'); n = nt.nodes.new('ShaderNodeTexNoise')
        n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = 8; n.inputs['Roughness'].default_value = .65
        nt.links.new(tc.outputs['Object'], n.inputs['Vector'])
        r = nt.nodes.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position = .3; r.color_ramp.elements[1].position = .7
        r.color_ramp.elements[0].color = (*[c * (1 - var) for c in col], 1); r.color_ramp.elements[1].color = (*[min(1, c * (1 + var)) for c in col], 1)
        nt.links.new(n.outputs[0], r.inputs[0])
        if not emit: nt.links.new(r.outputs[0], b.inputs['Base Color'])
        if bump:
            bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = bump; bp.inputs['Distance'].default_value = .05
            nt.links.new(n.outputs[0], bp.inputs['Height']); nt.links.new(bp.outputs[0], b.inputs['Normal'])
        if wet:
            n2 = nt.nodes.new('ShaderNodeTexNoise'); n2.inputs['Scale'].default_value = wet; n2.inputs['Detail'].default_value = 3
            nt.links.new(tc.outputs['Object'], n2.inputs['Vector'])
            r2 = nt.nodes.new('ShaderNodeMapRange'); r2.inputs['From Min'].default_value = .42; r2.inputs['From Max'].default_value = .6
            r2.inputs['To Min'].default_value = .04; r2.inputs['To Max'].default_value = rough
            nt.links.new(n2.outputs[0], r2.inputs[0]); nt.links.new(r2.outputs[0], b.inputs['Roughness'])
    return m

def mesh(v, f, m, bevel=0, smooth=False):
    me = bpy.data.meshes.new('o'); me.from_pydata(v, [], f); me.update(); o = bpy.data.objects.new('o', me)
    bpy.context.collection.objects.link(o); me.materials.append(m)
    if smooth: me.shade_smooth()
    if bevel: b = o.modifiers.new('b', 'BEVEL'); b.width = bevel; b.segments = 2
    return o
CF = [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
def box(x, y, z, sx, sy, sz, m, bevel=.01, rot=(0, 0, 0)):  # x,y — центр, z — низ
    a, b = sx / 2, sy / 2
    o = mesh([(-a, -b, 0), (a, -b, 0), (a, b, 0), (-a, b, 0), (-a, -b, sz), (a, -b, sz), (a, b, sz), (-a, b, sz)], CF, m, bevel)
    o.location = (x, y, z); o.rotation_euler = rot; return o
def lathe(x, y, z, prof, m, n=40, rot=(0, 0, 0)):  # prof: [(радиус, высота)]
    v = [(r * math.cos(2 * math.pi * i / n), r * math.sin(2 * math.pi * i / n), h) for r, h in prof for i in range(n)]
    f = [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(len(prof) - 1) for i in range(n)]
    o = mesh(v, f, m, smooth=True); o.location = (x, y, z); o.rotation_euler = rot; return o
def cyl(x, y, z, r, h, m, rot=(0, 0, 0)): return lathe(x, y, z, [(0, 0), (r, 0), (r, h), (0, h)], m, 20, rot)
def house(x, y, w, d, h, m, roof, rz=0):
    a, b, t = w / 2, d / 2, h + w * .42
    for v, f, k in [([(-a, -b, -1), (a, -b, -1), (a, b, -1), (-a, b, -1), (-a, -b, h), (a, -b, h), (a, b, h), (-a, b, h), (0, -b, t), (0, b, t)], [(0, 1, 5, 8, 4), (1, 2, 6, 5), (2, 3, 7, 9, 6), (3, 0, 4, 7)], m),
                    ([(-a - .25, -b - .3, h - .2), (0, -b - .3, t + .1), (a + .25, -b - .3, h - .2), (-a - .25, b + .3, h - .2), (0, b + .3, t + .1), (a + .25, b + .3, h - .2)], [(0, 1, 4, 3), (1, 2, 5, 4)], roof)]:
        o = mesh(v, f, k); o.location = (x, y, 0); o.rotation_euler = (0, 0, rz)
def light(kind, loc, col, power, size=.5, to=None, spot=60):
    l = bpy.data.lights.new('l', kind); l.energy = power; l.color = col
    if kind == 'AREA': l.size = size
    elif kind == 'SUN': l.angle = rad(size)
    else: l.shadow_soft_size = size
    if kind == 'SPOT': l.spot_size = rad(spot); l.spot_blend = .5
    o = bpy.data.objects.new('l', l); bpy.context.collection.objects.link(o); o.location = loc
    if to: o.rotation_euler = (Vector(to) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    return o
def cam(loc, to, lens=28, f=None, focus=None):
    c = bpy.data.cameras.new('c'); c.lens = lens; o = bpy.data.objects.new('c', c); bpy.context.collection.objects.link(o); o.location = loc
    o.rotation_euler = (Vector(to) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); bpy.context.scene.camera = o
    if f: c.dof.use_dof = True; c.dof.aperture_fstop = f; c.dof.focus_distance = focus
def fog(d, col=(1, 1, 1), size=(60, 80, 30), at=(0, 20, 0)):
    m = bpy.data.materials.new('f'); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
    o = nt.nodes.new('ShaderNodeOutputMaterial'); v = nt.nodes.new('ShaderNodeVolumePrincipled'); v.inputs['Density'].default_value = d; v.inputs['Color'].default_value = (*col, 1)
    nt.links.new(v.outputs[0], o.inputs['Volume']); box(at[0], at[1], at[2] - 1, *size, m, 0)
def world(*stops, k=1):  # цвета снизу вверх
    w = bpy.data.worlds.new('w'); bpy.context.scene.world = w; w.use_nodes = True; nt = w.node_tree; bg = nt.nodes['Background']; bg.inputs[1].default_value = k
    if len(stops) == 1: bg.inputs[0].default_value = (*stops[0], 1); return
    tc = nt.nodes.new('ShaderNodeTexCoord'); s = nt.nodes.new('ShaderNodeSeparateXYZ'); r = nt.nodes.new('ShaderNodeValToRGB')
    nt.links.new(tc.outputs['Generated'], s.inputs[0]); nt.links.new(s.outputs[2], r.inputs[0]); nt.links.new(r.outputs[0], bg.inputs[0])
    while len(r.color_ramp.elements) < len(stops): r.color_ramp.elements.new(.5)
    for e, (p, c) in zip(r.color_ramp.elements, stops): e.position = p; e.color = (*c, 1)
def text(t, loc, size, m, rot=(90, 0, 0)):
    c = bpy.data.curves.new('t', 'FONT'); c.body = t; c.size = size; c.extrude = .02; c.align_x = 'CENTER'
    c.font = bpy.data.fonts.load('/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf') if __import__('os').path.exists('/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf') else c.font
    o = bpy.data.objects.new('t', c); bpy.context.collection.objects.link(o); c.materials.append(m); o.location = loc; o.rotation_euler = [rad(a) for a in rot]
WARM, COLD, RED = (1, .62, .3), (.55, .78, 1), (1, .06, .03)

def cup(x, y, z, m):
    lathe(x, y, z, [(0, .01), (.03, 0), (.045, .03), (.052, .09), (.047, .09), (.04, .03), (0, .02)], m); lathe(x, y, z - .005, [(0, 0), (.09, .012), (.09, .016), (0, .006)], m)
def pendant(x, y, z, m, power=60, r=.24, top=4):
    lathe(x, y, z, [(r, 0), (r * .93, .1), (r * .55, .2), (.04, .25), (.03, .3)], m); cyl(x, y, z + .28, .008, top - z, m)
    lathe(x, y, z + .04, [(0, -.05), (.05, -.03), (.06, .02), (.03, .08)], mat(WARM, emit=14, var=0)); light('POINT', (x, y, z - .08), WARM, power, .07)

def station():
    world((.02, .03, .045), k=.5); wall = mat((.17, .2, .19), .65, bump=.25, scale=4); low = mat((.045, .075, .07), .35, bump=.15, scale=5); fl = mat((.09, .1, .1), .4, bump=.05, wet=1.6); metal = mat((.12, .13, .14), .35, .8, .1); dark = mat((.02, .02, .022), .5)
    box(0, 12, -.1, 4.4, 34, .1, fl, 0); box(0, 12, 3.1, 4.4, 34, .1, wall, 0)
    for s in (-1, 1):
        box(s * 2.3, 12, 0, .2, 34, 1.2, low, 0); box(s * 2.3, 12, 1.2, .2, 34, 1.9, wall, 0); box(s * 2.19, 12, 1.18, .04, 34, .06, metal)
        for i, y in enumerate(range(1, 24, 4)):
            box(s * 2.17, y + .6, 0, .1, 1.15, 2.25, metal); box(s * 2.12, y + .6, .02, .06, .98, 2.14, dark); box(s * 2.08, y + .6, 1.3, .02, .5, .6, mat((.4, .6, .65), .2, emit=.35 if i % 3 == 1 else 0, var=0))
    for i, y in enumerate((1.5, 5.5, 9.5, 13.5, 17.5)):
        on = i in (1, 3); box(0, y, 3.03, .34, 1.5, .06, metal); box(0, y, 3.0, .24, 1.4, .03, mat((.75, .92, 1), emit=16 if on else .05, var=0))
        if on: light('AREA', (0, y, 2.95), COLD, 55, .8, (0, y, 0))
    box(0, 22, 0, 4.4, .2, 3.2, wall, 0); box(0, 21.8, 0, 1.7, .1, 2.4, metal); box(-.42, 21.72, 1.2, .5, .04, .9, mat(RED, emit=2.5, var=0)); box(.42, 21.72, 1.2, .5, .04, .9, mat(RED, emit=2.5, var=0))
    light('POINT', (0, 20.6, 2.7), RED, 260, .1); box(1.7, 7, 0, .5, 1.8, .45, metal, .03)
    for i in range(16): o = box(random.uniform(-1.5, 1.5), random.uniform(3, 15), .003 + i * .0006, .21, .3, .001, mat((.6, .6, .56), .8, var=.1), 0, (0, 0, random.random() * 6))
    fog(.022, size=(4.3, 30, 4), at=(0, 12, 0)); cam((.25, -2.2, 1.5), (0, 10, 1.45), 26)
def archive():
    world((.01, .012, .02), k=.4); steel = mat((.1, .11, .12), .4, .85, .15); fl = mat((.07, .065, .06), .45, bump=.2, wet=1.2); wall = mat((.1, .09, .085), .8, bump=.4)
    box(0, 8, -.1, 12, 24, .1, fl, 0); box(0, 18, 0, 12, .2, 5, wall, 0); box(0, 8, 4, 12, 24, .1, wall, 0)
    cards = [mat(c, .85, bump=.2) for c in ((.2, .13, .075), (.16, .1, .06), (.25, .17, .1), (.09, .085, .08))]; lab = mat((.6, .57, .5), .8, var=.1)
    for s in (-1, 1):
        for y in range(0, 17, 2):
            for sx in (1.15, 1.85):
                for dy in (0, 1.85): box(s * sx, y + dy, 0, .05, .05, 3.4, steel)
            for k in range(5):
                z = .12 + k * .72; box(s * 1.5, y + .92, z, .78, 1.9, .04, steel); yy = y + .1
                while yy < y + 1.6:
                    w = random.uniform(.24, .44); h = random.uniform(.26, .52)
                    if random.random() > .16: box(s * 1.45, yy + w / 2, z + .04, .55, w * .93, h, random.choice(cards), .012, (0, 0, random.uniform(-.05, .05))); box(s * 1.17, yy + w / 2, z + .1, .005, w * .5, .09, lab, 0)
                    yy += w
    shade = mat((.03, .04, .035), .35, .6); pendant(0, 3.6, 2.45, shade, 190, .26, 4); pendant(0, 11, 2.45, shade, 170, .26, 4)
    box(0, 6.2, 0, .9, .6, .75, steel, .02); box(.05, 6.2, .75, .5, .36, .26, cards[2], .015, (0, 0, .2)); box(.05, 6.02, .84, .18, .02, .1, mat((.55, .05, .04), .7), 0, (0, 0, .2))
    light('AREA', (0, 17.4, 3.4), COLD, 60, 1.5, (0, 12, 0)); fog(.03, size=(11, 22, 4.5), at=(0, 8, 0)); cam((.1, -2.4, 1.5), (0, 8, 1.4), 28)
def street(neon=True):
    world((0, (.05, .03, .06)), (.6, (.012, .012, .035)), k=.6); road = mat((.035, .035, .04), .5, bump=.25, scale=14, wet=.55); brick = mat((.1, .075, .075), .8, bump=.5, scale=9); conc = mat((.09, .09, .1), .7, bump=.3); dark = mat((.015, .015, .018), .4, .5)
    box(0, 20, -.1, 50, 70, .1, road, 0)
    for s in (-1, 1):
        box(s * 6.6, 14, 0, 4, 40, .14, conc, .03)
        for i in range(5):
            y = i * 7.2; h = random.uniform(9, 17); box(s * 10.2, y + 3, 0, 5, 7, h, brick if i % 2 else conc, .05)
            for fl in range(1, int(h / 2.6)):
                for k in range(3):
                    on = random.random() > .66; box(s * 7.68, y + .9 + k * 2.1, fl * 2.6 + .4, .06, 1.05, 1.5, mat((1, .6, .28) if random.random() > .3 else (.5, .7, 1), .15, emit=random.uniform(.6, 2.4) if on else .01, var=0)); box(s * 7.6, y + .9 + k * 2.1, fl * 2.6 + .32, .2, 1.2, .08, conc)
        for y in (4, 15):
            cyl(s * 5, y, 0, .07, 5.2, dark); box(s * 4.6, y, 5.15, 1, .16, .1, dark); light('SPOT', (s * 4.2, y, 5.05), WARM, 700, .12, (s * 3.6, y, 0), 95); box(s * 4.25, y, 5.1, .4, .12, .04, mat(WARM, emit=30, var=0))
    f = 25; box(0, f + 3, 0, 15.2, 6, 7.5, brick, .05)
    if neon:
        gl = mat((1, .62, .3), emit=3.2, var=.25, scale=1.5); box(0, f - .02, .5, 6, .1, 2.6, gl)
        for x in (-3, -1, 1, 3): box(x, f - .12, .3, .12, .14, 3, dark)
        box(0, f - .1, .25, 6.2, .3, .3, dark); a = mat((.4, .03, .07), .6); b = mat((.7, .55, .5), .6)
        for i in range(8): box(-2.8 + i * .8, f - .75, 3.15, .8, 1.5, .06, a if i % 2 else b, 0, (rad(20), 0, 0))
        text('Полночь', (0, f - .25, 4.3), 1.35, mat((1, .12, .25), emit=14, var=0)); light('AREA', (0, f - 1, 2), WARM, 420, 5, (0, f - 8, 0)); light('AREA', (0, f - 1.2, 4.8), (1, .15, .3), 260, 3, (0, f - 12, 0))
    else:
        for x in (-5, -2.8, 2.8, 5):
            for z in (1.2, 4.3): box(x, f - .05, z, 1.2, .1, 1.7, mat((.6, .8, 1), .2, emit=.9 if (x, z) in ((-2.8, 1.2), (5, 4.3)) else .01, var=0))
        box(0, f - .3, 0, 2.2, .3, 2.9, dark); box(0, f - .5, .3, 1.7, .1, 2.4, mat((.7, .85, 1), .2, emit=1.4, var=0)); box(0, f - 1, 3, 3.4, 1.8, .2, conc); text('АРХИВ УЛИК', (0, f - 1.95, 3.35), .62, mat((.7, .85, 1), emit=7, var=0))
        for k in range(4): box(0, f - 1.2 - k * .4, 0, 4, .5, .4 - k * .1, conc)
        body = mat((.03, .035, .05), .15, .4, var=0)  # машина с мигалкой
        prof = [(-2.2, .35), (2.2, .35), (2.25, .8), (1.3, .95), (.7, 1.42), (-.9, 1.42), (-1.6, .98), (-2.25, .9)]; n = len(prof)
        o = mesh([(-.85, a, z) for a, z in prof] + [(.85, a, z) for a, z in prof], [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))] + [(i, i + n, (i + 1) % n + n, (i + 1) % n) for i in range(n)], body, .07); o.location = (2.3, 15.5, 0); o.rotation_euler = (0, 0, .25)
        for a in (-1.4, 1.4):
            for b in (-.8, .8): cyl(2.3 + b - .25 * a, 15.5 + a - .02 * b, .34, .34, .16, dark, (0, rad(90), .25))
        for x in (1.8, 2.9): box(x + .55, 13.33, .62, .34, .06, .14, mat((1, .02, .02), emit=12, var=0))
        box(2.05, 15.3, 1.44, .5, .2, .12, mat((.05, .2, 1), emit=40, var=0)); box(2.6, 15.3, 1.44, .5, .2, .12, mat(RED, emit=30, var=0)); light('POINT', (2, 15.1, 1.9), (.1, .3, 1), 900, .1); light('POINT', (2.9, 15.1, 1.8), RED, 260, .1)
    drop = mat((.7, .8, 1), .1, emit=.35, var=0); V, F = [], []
    for i in range(1500):
        x, y, z = random.uniform(-7, 7), random.uniform(.5, 22), random.uniform(0, 8); k = len(V); V += [(x, y, z), (x + .008, y, z), (x + .03, y, z + .4), (x + .022, y, z + .4)]; F.append((k, k + 1, k + 2, k + 3))
    mesh(V, F, drop); fog(.013, (.8, .85, 1), (50, 45, 25), (0, 18, 0)); cam((0, -4.5, 1.65), (0, 16, 2.7), 30)
def yard(): street(False)
def cell():
    world((.015, .02, .03), k=.4); wall = mat((.15, .155, .15), .75, bump=.6, scale=3); fl = mat((.07, .07, .07), .5, bump=.2, wet=1.4); steel = mat((.13, .13, .13), .4, .9, .2)
    box(0, 3, -.1, 8, 14, .1, fl, 0); box(0, 6, 0, 8, .2, 3.4, wall, 0); box(0, 3, 3.3, 8, 14, .1, wall, 0)
    for s in (-1, 1): box(s * 3, 3, 0, .2, 14, 3.4, wall, 0)
    for i in range(27): cyl(-2.9 + i * .223, 2.4, 0, .021, 3.3, steel)
    for z in (.5, 1.55, 2.75): box(0, 2.4, z, 6, .05, .07, steel)
    box(-1.9, 4.8, .42, 1, 2.2, .1, steel, .02); box(-1.9, 4.8, .52, .95, 2.1, .13, mat((.12, .13, .15), .95, bump=.4), .05)
    box(0, 5.88, 2.15, 1.3, .06, .6, mat((.45, .65, .95), emit=5, var=0));
    for i in range(6): cyl(-.55 + i * .22, 5.8, 2.15, .02, .6, steel)
    light('AREA', (0, 5.7, 2.45), COLD, 190, 1, (0, 1.5, 0)); box(0, .7, 0, 1.5, .8, .74, steel, .02); cup(.35, .6, .745, mat((.6, .6, .58), .3)); box(-.2, .65, .745, .24, .32, .012, mat((.5, .4, .25), .8), 0, (0, 0, .3))
    pendant(0, .9, 2.35, mat((.03, .03, .03), .4, .6), 42, .22, 3.3); fog(.045, size=(6, 9, 3.4), at=(0, 2.5, 1)); cam((0, -2.6, 1.5), (0, 4, 1.4), 27)
def cafe():
    world((.05, .02, .06), k=.35); wood = mat((.11, .045, .025), .35, bump=.15, scale=5); wall = mat((.09, .028, .045), .7, bump=.3); dark = mat((.015, .012, .015), .4, .3); steel = mat((.55, .55, .58), .22, 1, .03)
    box(0, 4, -.1, 14, 14, .1, wood, 0); box(0, 1.3, 0, 9, .8, 1.02, wall, .02); box(0, 1.25, 1.02, 9.2, .95, .07, wood, .015)
    for x in range(-4, 5): box(x, .88, .1, .9, .03, .8, wood, .02)
    for a in (-1, 1): box(a * 5.2, 6, 0, 4.4, .2, 4, wall, 0)
    box(0, 6, 0, 6.2, .2, 1.1, wall, 0); box(0, 6, 3.35, 6.2, .2, .8, wall, 0); box(0, 3, 4, 14, 8, .1, dark, 0)
    for x in (-3, -1, 1, 3): box(x, 5.95, 1.1, .1, .16, 2.3, dark)
    box(0, 5.95, 2.6, 6, .12, .07, dark)
    for i in range(170): # город за окном
        x, y = random.uniform(-15, 15), random.uniform(16, 34); box(x, y, random.uniform(.2, 7.5), .2, .1, .27, mat(random.choice([(1, .45, .12), (1, .12, .25), (.2, .35, 1), (1, .55, .2)]), emit=random.uniform(.8, 3), var=0), 0)
    red = mat((.5, .04, .08), .3, .2)
    for x in (-1.9, 0, 1.9): pendant(x, 1.5, 2.3, red, 95, .23, 4)
    for z in (1.5, 2.15):
        box(-4.3, 5.7, z, 2.4, .35, .05, wood)
        for i in range(13): r = random.uniform(.04, .06); h = random.uniform(.2, .32); lathe(-5.3 + i * .17, 5.7, z + .05, [(0, 0), (r, 0), (r, h * .65), (.016, h * .8), (.016, h)], mat(random.choice([(.5, .1, .05), (.08, .25, .12), (.6, .35, .08), (.12, .08, .3)]), .08, glass=0 if i % 2 else 1, var=0))
    light('AREA', (-4.3, 5.2, 3), WARM, 40, 1.5, (-4.3, 5.8, 1.5))
    box(1.75, 1.4, 1.09, .95, .55, .5, steel, .04); box(1.75, 1.36, 1.6, 1, .6, .06, dark, .02); box(1.75, 1.1, 1.22, .8, .06, .22, dark, .01)
    for k in (-.22, .22): cyl(1.75 + k, 1.05, 1.36, .035, .08, steel); lathe(1.75 + k, 1.05, 1.1, [(0, 0), (.03, 0), (.045, .09), (.04, .09), (0, .02)], mat((.8, .78, .74), .25, var=0))
    white = mat((.75, .7, .66), .25, var=0); cup(-.75, 1.1, 1.095, white)
    n = 30; V = [(3.5 + i / n * 1.7, 5.72 - .06 * math.sin(i * 1.3) - .03 * math.sin(i * 2.9 + j * .3), 3 - j * .075) for j in range(30) for i in range(n + 1)] # зеркало под тканью
    mesh(V, [(j * (n + 1) + i, j * (n + 1) + i + 1, (j + 1) * (n + 1) + i + 1, (j + 1) * (n + 1) + i) for j in range(29) for i in range(n)], mat((.42, .36, .48), .9), smooth=True); light('AREA', (4.2, 4, 3.6), (.8, .6, 1), 40, 1, (4.3, 5.8, 2))
    fog(.012, size=(13, 7.5, 4), at=(0, 2.5, 1)); cam((0, -2.1, 1.75), (0, 5, 1.75), 27, 2.2, 3.4)
def lake(sunset=False):
    if sunset: world((0, (1.0, .22, .06)), (.12, (.55, .09, .1)), (.5, (.05, .025, .1)), k=.8)
    else: world((0, (.6, .5, .42)), (.12, (.28, .36, .38)), (.5, (.05, .12, .16)), k=.7)
    N = 150; V = []
    from mathutils import noise
    for j in range(N):
        for i in range(N): x, y = (i / N - .5) * 90, j / N * 100 - 6; p = Vector((x * .16, y * .16, 3)); V.append((x, y, noise.fractal(p, 1, 2.1, 5) * .33 - (.12 if abs(x) < 3 else 0) + max(0, abs(x) - 22) * .12))
    mud = mat((.075, .065, .055), .75, bump=.9, scale=3); mesh(V, [(j * N + i, j * N + i + 1, (j + 1) * N + i + 1, (j + 1) * N + i) for j in range(N - 1) for i in range(N - 1)], mud, smooth=True)
    box(0, 40, -.62 if not sunset else -.35, 100, 110, .5, mat((.012, .02, .022), .035, var=0, bump=.03, scale=5), 0)
    w = [mat(c, .9, bump=.8, scale=4) for c in ((.12, .115, .1), (.09, .095, .09), (.14, .12, .1))]; roof = mat((.05, .045, .045), .85, bump=.9, scale=6); hole = mat((.004, .005, .006), .3, var=0)
    P = [(-6.5, 11, .2), (-9.5, 19, -.1), (-7, 27, .15), (6.8, 10, -.25), (10, 19, .2), (-14, 32, .1), (-4, 38, 0), (14, 30, -.2), (2, 46, .1), (9, 40, .15), (-20, 24, .3), (20, 22, -.3), (-11, 46, 0), (18, 44, .1)]
    for i, (x, y, r) in enumerate(P):
        a, h = random.uniform(3.6, 5), random.uniform(2.2, 3.4); house(x, y, a, 5, h, w[i % 3], roof, r)
        for k in (-.24, .24): o = box(x + k * a * math.cos(r) + 2.5 * math.sin(r), y + k * a * math.sin(r) - 2.5 * math.cos(r), .8, .75, .1, 1.05, hole, 0, (0, 0, r))
    house(3.6, 18, 4.4, 5, 2.7, w[2], roof, -.12); lit = mat((1, .55, .18), emit=16, var=0); fr = mat((.02, .015, .01), .8); X, Y = 3.1, 15.45  # то самое окно
    box(X, Y, .9, 1.1, .08, 1.3, lit, 0, (0, 0, -.12)); box(X, Y - .06, .9, .07, .06, 1.3, fr, 0, (0, 0, -.12)); box(X, Y - .06, 1.55, 1.1, .06, .07, fr, 0, (0, 0, -.12)); light('AREA', (X, Y - .3, 1.5), WARM, 160, 1, (X - .8, 6, 0))
    tw = mat((.17, .155, .14), .9, bump=.7, scale=3); x, y = -2.6, 30; box(x, y, -1, 3.4, 3.4, 9, tw, .06) # колокольня
    for a in (-1, 1):
        for b in (-1, 1): box(x + a * 1.35, y + b * 1.35, 8, .65, .65, 2.6, tw, .04)
    box(x, y, 7.9, 3.8, 3.8, .3, tw, .04); box(x, y, 10.6, 3.8, 3.8, .35, tw, .04); mesh([(x - 1.9, y - 1.9, 10.95), (x + 1.9, y - 1.9, 10.95), (x + 1.9, y + 1.9, 10.95), (x - 1.9, y + 1.9, 10.95), (x, y, 16)], [(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4)], roof); box(x, y, 15.9, .09, .09, 1.4, fr); box(x, y, 16.7, .7, .09, .09, fr)
    for i in range(9): # мёртвые деревья
        tx, ty = random.choice([-1, 1]) * random.uniform(4, 15), random.uniform(5, 26); H = random.uniform(2, 4); cyl(tx, ty, -.2, .07, H, fr, (random.uniform(-.1, .1), random.uniform(-.15, .15), 0))
        for k in range(5): cyl(tx, ty, H * (.45 + k * .1), .025, random.uniform(.6, 1.3), fr, (random.uniform(-1, 1), random.uniform(-1, 1), 0))
    if sunset: light('SUN', (0, 0, 9), (1, .35, .12), 2.6, 1.5, (1.5, -9, 6.6)); fog(.012, (1, .6, .5), (95, 95, 14), (0, 42, 0))
    else: light('SUN', (0, 0, 9), (1, .8, .62), 1.7, 3, (-4, -8, 6)); fog(.017, (.85, .95, 1), (95, 95, 12), (0, 42, 0))
    cam((0, -4.5, 1.9), (.2, 20, 4.2), 30)
def shore(): lake(True)
def room(wet=False):
    world((.02, .05, .06) if wet else (.05, .035, .03), k=.4); L = (.3, .95, .9) if wet else WARM
    wall = mat((.16, .1, .065), .8, bump=.25, scale=5); wood = mat((.09, .045, .022), .4, bump=.2, scale=7); cloth = mat((.62, .56, .47), .9, bump=.15, scale=30); dark = mat((.05, .025, .015), .45, bump=.1)
    box(0, 4, -.1, 9, 10, .1, wood, 0); box(0, 3, 3, 9, 9, .1, wall, 0)
    for a in (-1, 1): box(a * 3.6, 3, 0, .2, 9, 3, wall, 0)
    wx = -.75; W = .75; box((-3.6 + wx - W) / 2, 5, 0, wx - W + 3.6, .2, 3, wall, 0); box((3.6 + wx + W) / 2, 5, 0, 3.6 - wx - W, .2, 3, wall, 0); box(wx, 5, 0, 1.5, .2, .95, wall, 0); box(wx, 5, 2.5, 1.5, .2, .5, wall, 0)
    for i in range(33): box(-3.5 + i * .22, 4.885, 0, .012, .02, .9, dark, 0)
    box(0, 4.87, .9, 7, .05, .06, dark)
    for x in (-W, 0, W): box(wx + x, 4.95, .95, .07, .12, 1.55, dark)
    for z in (.93, 1.95, 2.47): box(wx, 4.95, z, 1.55, .12, .07, dark)
    if wet:
        box(wx, 7.5, -1, 9, .1, 6, mat((.01, .3, .34), emit=1.1, var=.6, scale=.8), 0); fm = mat((.005, .02, .03), .5, var=0)
        for x, z, k in ((-.95, 2.15, 1), (-.35, 1.5, -1), (-1.15, 1.35, .7)):
            s = .34 * abs(k); d = 1 if k > 0 else -1; o = lathe(wx + .75 + x, 5.6, z, [(0, -s), (s * .2, -s * .6), (s * .3, -s * .1), (s * .2, s * .5), (.02, s * .85), (s * .26, s * 1.15), (0, s)], fm, 14, (0, rad(90) * d, 0)); o.scale = (1, .4, 1)
        light('AREA', (wx, 5.3, 1.8), (.25, .9, .95), 170, 1.4, (wx + .4, 0, .8)); light('AREA', (0, .5, 2.9), (.2, .7, .8), 14, 3, (0, 2, 0))
    else: box(wx, 9, -1, 14, .1, 7, mat((.22, .34, .38), emit=.8, var=.3, scale=.4), 0); light('AREA', (wx, 5.4, 1.9), (.6, .8, 1), 45, 1.3, (wx + .3, 0, .8))
    n = 26 # занавески
    for a in (-1, 1):
        V = [(wx + a * (.62 + i / n * .5 + (.12 * math.sin(j / 24 * 3) if i < 13 else 0)), 4.82 + .035 * math.sin(i * 1.5), 2.62 - j * .085) for j in range(25) for i in range(n + 1)]
        mesh(V, [(j * (n + 1) + i, j * (n + 1) + i + 1, (j + 1) * (n + 1) + i + 1, (j + 1) * (n + 1) + i) for j in range(24) for i in range(n)], mat((.5, .42, .33), .95), smooth=True)
    box(0, 2.2, .72, 2.6, 1.25, .05, dark, .01); box(0, 2.2, .765, 2.7, 1.34, .012, cloth, .004); box(0, 1.53, .45, 2.7, .012, .32, cloth, .004)
    for x in (-1.15, 1.15): box(x, 1.8, 0, .08, .08, .72, dark)
    por = mat((.72, .68, .6), .25, var=0); cup(-.32, 1.95, .785, por); lathe(.42, 2.35, .78, [(0, 0), (.09, 0), (.13, .08), (.12, .17), (.05, .22), (.05, .24), (0, .27)], por); box(.1, 1.85, .782, .02, .17, .006, mat((.6, .6, .6), .2, 1), 0, (0, 0, .5)); lathe(.78, 1.95, .78, [(0, 0), (.08, .005), (.13, .03), (.125, .035), (0, .012)], por)
    for a in (-1.5, 1.6): box(a, 2.9, .45, .45, .45, .05, wood); [box(a + i * .2, 2.9 + j * .2, 0, .04, .04, .45 if j < 0 else 1.05, wood) for i in (-1, 1) for j in (-1, 1)]; box(a, 3.1, .85, .44, .03, .18, wood)
    box(.72, 4.86, 1.45, .52, .05, .66, dark, .01); box(.72, 4.83, 1.49, .44, .02, .58, mat((.45, .4, .33), .4, var=.5, scale=5), 0); fig = mat((.09, .07, .06), .6, var=0); lathe(.72, 4.815, 1.83, [(0, -.085), (.06, -.05), (.07, 0), (.055, .06), (0, .085)], fig).scale = (1, .1, 1); lathe(.72, 4.815, 1.5, [(.2, 0), (.19, .13), (.08, .22), (.04, .27)], fig).scale = (1, .05, 1)
    box(2.5, 4.55, 0, 1.3, .5, 2, wood, .02); box(2.5, 4.28, 1, 1.1, .02, .9, dark)
    sh = mat((.55, .22, .07) if not wet else (.1, .28, .28), .7); lathe(0, 2.2, 1.98, [(.3, 0), (.27, .12), (.14, .24), (.03, .27)], sh); cyl(0, 2.2, 2.2, .007, .9, dark); light('POINT', (0, 2.2, 1.98), L, 120 if not wet else 16, .06); lathe(0, 2.2, 2.0, [(0, -.03), (.05, 0), (.03, .09)], mat(L, emit=22, var=0))
    fog(.03 if wet else .015, size=(7, 7.5, 3), at=(0, 1.2, 1)); cam((0, -1.75, 1.42), (0, 5, 1.42), 26)
def under(): room(True)
def dam():
    world((0, (.12, .2, .24)), (.4, (.02, .05, .08)), k=.6); conc = mat((.2, .21, .2), .8, bump=.5, scale=.5); dark = mat((.02, .024, .028), .45, .3, .1); steel = mat((.1, .115, .125), .4, .7, .1)
    box(0, 2, -.1, 9, 9, .1, dark, 0); box(0, 2, 3, 9, 9, .1, dark, 0)
    for a in (-1, 1): box(a * 4, 2, 0, .2, 9, 3, steel, 0)
    box(0, 4.6, 0, 9, .2, .95, steel, 0); box(0, 4.6, 2.65, 9, .2, .4, steel, 0)
    for x in (-3.9, -1.5, 1.5, 3.9): box(x, 4.6, .9, .14, .2, 1.8, dark)
    box(0, 60, -6.2, 140, 120, .2, mat((.012, .035, .042), .06, bump=.5, scale=.8, var=0), 0)
    for i in range(9): box(-26 + i * 5, 24 + i * 3.2, -8, 4.9, 3, 13.5, conc, .1, (0, 0, .57)); box(-25.2 + i * 5, 22.3 + i * 3.2, -8, .9, 1.4, 12.6, conc, .1, (0, 0, .57))
    for i in range(9): light('POINT', (-24 + i * 5, 23 + i * 3.2, 6.3), WARM, 500, .15); lathe(-24 + i * 5, 23 + i * 3.2, 6.2, [(0, 0), (.22, .15), (0, .3)], mat(WARM, emit=40, var=0))
    mesh([(-90 + i * 9, 110, (-8 if k else 12 + 7 * math.sin(i * .9) + 4 * math.sin(i * 2.3))) for k in (0, 1) for i in range(21)], [(i, i + 1, i + 22, i + 21) for i in range(20)], mat((.02, .04, .045), .9))
    con = box(0, 2.5, 0, 5.6, 1, .82, steel, .03); o = box(0, 2.45, .82, 5.6, 1, .05, dark, .01, (rad(14), 0, 0))
    for i in range(170):
        x, k = random.uniform(-2.6, 2.6), random.uniform(-.38, .4); 
        if abs(x) < .5: continue
        c = random.choice([(1, .5, .12), RED, (.15, 1, .6), (.4, .8, 1)]); on = random.random() > .55; cyl(x, 2.45 + k, .875 + k * .25, .016, .02, mat(c, .3, emit=9 if on else .05, var=0))
    scr = mat((.12, .9, .75), emit=1.6, var=0); box(0, 2.72, .98, .86, .05, .52, dark, .02, (rad(-10), 0, 0)); 
    pts = [0, .05, .03, .1, .08, .2, .26, .4]; [box(-.33 + i * .094, 2.68, 1.03, .05, .02, .06 + p, scr if i < 6 else mat(RED, emit=7, var=0), 0, (rad(-10), 0, 0)) for i, p in enumerate(pts)]
    box(1.05, 4.42, 1.05, .2, .06, 1.5, mat((.7, .72, .7), .4, var=.05), .01); box(1.05, 4.38, 1.08, .07, .03, 1.05, mat(RED, emit=9, var=0), 0); [box(1.11, 4.38, 1.1 + i * .1, .05 if i % 5 else .09, .02, .008, dark, 0) for i in range(14)]
    light('POINT', (1.05, 4, 1.7), RED, 24, .1); light('AREA', (0, 1.2, 2.9), COLD, 26, 1.4, (0, 2.6, .8)); light('POINT', (3.3, 3.5, 2.7), RED, 60, .08); light('AREA', (0, 5.3, 2.3), (.5, .75, .9), 60, 3, (0, 0, .8))
    fog(.012, size=(7.8, 6.4, 3), at=(0, 1.2, 1)); cam((0, -1.6, 1.6), (0, 5, 1.52), 26)
def tower():
    world((0, (1, .42, .2)), (.5, (.35, .15, .2)), k=1.2); st = mat((.13, .11, .1), .9, bump=.8, scale=3); wd = mat((.1, .055, .03), .75, bump=.5, scale=6); rope = mat((.4, .3, .18), .95, bump=.5, scale=40)
    box(0, 2, -.1, 6, 8, .1, wd, 0)
    for i in range(20): box(-2.85 + i * .3, 2, 0, .28, 8, .03, wd, .006)
    for a in (-1, 1):
        box(a * 3, 2, 0, .4, 8, 7, st, .02)
    for x0, w in ((-2.55, 1.1), (-.95, .5), (.95, .5), (2.55, 1.1)): box(x0, 5.2, 0, w, .5, 7, st, .03)
    for x0, w in ((-1.6, .9), (0, 1.5), (1.6, .9)): box(x0, 5.2, 0, w, .5, .85, st, .03); box(x0, 5.2, 3.3, w, .5, 4, st, .03)
    for x0, r in ((-1.6, .4), (0, .7), (1.6, .4)):
        for k in range(12):
            t0 = math.pi * k / 12; xx = x0 + r * math.cos(t0 + .13) * 1.07; box(xx, 5.2, 2.55 + r * math.sin(t0 + .13) * 1.07, r * .34, .5, 1.2, st, 0)
    for y in (.6, 2.6, 4.4): box(0, y, 3.5, 6, .26, .3, wd, .02)
    for a in (-1.9, 1.9): box(a, 2.5, 3.8, .24, 6, .26, wd, .02)
    for a in (-1, 1): box(a * 2.3, 2.6, 2.6, .16, .16, 1.5, wd, .01, (0, rad(-40 * a), 0))
    for i in range(11): box(-2.1, .1 + i * .42, i * .33, 1, .34, .06, wd, .01, (0, 0, random.uniform(-.05, .05)))
    for a in (-2.6, -1.6): box(a, 2.2, 1.5, .08, 5.8, .25, wd, .01, (rad(38), 0, 0))
    cu = [(math.sin(j * .09) * .06, 3 + math.cos(j * .07) * .02, 5.5 - j * .075) for j in range(62)]
    V = [(x + .022 * math.cos(k), y + .022 * math.sin(k), z) for x, y, z in cu for k in [2 * math.pi * q / 8 for q in range(8)]]; mesh(V, [(j * 8 + i, j * 8 + (i + 1) % 8, (j + 1) * 8 + (i + 1) % 8, (j + 1) * 8 + i) for j in range(61) for i in range(8)], rope, smooth=True); lathe(*cu[-1], [(0, -.2), (.05, -.2), (.035, -.05), (.045, 0), (0, .03)], rope)
    cut = mat((.5, .36, .22), .9, var=.1)
    for r_ in range(4):
        for i in range(7): box(.8 + i * .055, 4.93, 1.7 - r_ * .2, .012, .02, .13, cut, 0, (0, random.uniform(-.1, .1), 0))
    light('SUN', (0, 0, 5), (1, .45, .2), 9, 1, (.7, -5, 2.6)); light('AREA', (0, -.8, 3), (.6, .55, .9), 14, 2, (0, 3, 1)); fog(.017, size=(5.6, 6.6, 7), at=(0, 1.6, 1)); cam((0, -1.7, 1.45), (0, 5, 1.95), 25)

def candle(x, y, z, h=.16, p=5, r=.022):
    cyl(x, y, z, r, h, mat((.75, .68, .52), .5, var=.05)); lathe(x, y, z + h + .01, [(0, 0), (.011, .018), (.006, .045), (0, .07)], mat((1, .5, .15), emit=26, var=0), 10)
    if p: light('POINT', (x, y - .02, z + h + .09), (1, .52, .22), p, .03)
def hall():
    world((.012, .018, .03), k=.5); st = mat((.1, .1, .105), .75, bump=.5, scale=3); fl = mat((.05, .05, .055), .3, bump=.08, scale=4, wet=1.1); wd = mat((.055, .03, .02), .4, bump=.3, scale=6); rug = mat((.16, .012, .02), .95, bump=.4, scale=20); gold = mat((.45, .3, .12), .35, .9, .1)
    box(0, 8, -.1, 12, 24, .1, fl, 0); box(0, 16, 0, 12, .3, 9, st, 0); box(0, 8, 8.5, 12, 24, .2, wd, 0); box(0, 5, 0, 1.7, 13, .015, rug, .004)
    for a in (-1, 1):
        box(a * 5.6, 8, 0, .3, 24, 9, st, 0)
        for y in (2, 6, 10):
            box(a * 3.6, y, 0, .85, .85, .35, st, .03); lathe(a * 3.6, y, .35, [(.36, 0), (.3, .15), (.27, .3), (.27, 5.6), (.34, 5.8), (.42, 6)], st, 28); box(a * 3.6, y, 6.3, .95, .95, .3, st, .03)
            for k in (-.16, 0, .16): candle(a * 3.05 + k, y - .3, 1.75 + (.06 if k == 0 else 0), .15, 11 if k == 0 else 0)
            box(a * 3.08, y - .3, 1.7, .5, .1, .04, gold, .01); cyl(a * 3.08, y - .3, 0, .02, 1.7, gold)
    for i in range(12): box(0, 10.4 + i * .3, i * .17, 3.4 - i * .03, .32, .17, st, .012); box(0, 10.4 + i * .3, i * .17 + .17, 1.4, .33, .012, rug, 0)
    box(0, 14.9, 0, 11, 2, 2.05, st, .02)
    for a in (-1, 1):
        box(a * 1.8, 10.3, 0, .28, .28, 1.35, wd, .03); box(a * 1.8, 12, 1.02, .12, 3.9, .1, wd, .02, (rad(29.5), 0, 0))
        for i in range(12): cyl(a * 1.8, 10.5 + i * .3, i * .17, .022, .95, wd)
        candle(a * 1.8, 10.3, 1.36, .25, 14, .035)
    box(0, 15.8, 3, 2.1, .1, 3, gold, .05); box(0, 15.73, 3.15, 1.8, .04, 2.7, mat((.03, .022, .02), .5, var=.6, scale=2), 0); f = mat((.13, .09, .075), .6, var=.3); lathe(0, 15.7, 4.75, [(0, -.3), (.17, -.2), (.22, 0), (.18, .2), (0, .32)], f).scale = (1, .1, 1); lathe(0, 15.7, 3.2, [(.62, 0), (.58, .6), (.3, 1), (.1, 1.3)], mat((.02, .015, .02), .7)).scale = (1, .05, 1); light('SPOT', (0, 12.5, 6.5), WARM, 160, .2, (0, 15.7, 4.4), 45)
    for a in (-1, 1): box(a * 3.6, 15.83, 3, 1.1, .05, 4, mat((.35, .5, .8), emit=1.3, var=.3, scale=2), 0); light('AREA', (a * 3.6, 15.5, 5.2), COLD, 260, 1.4, (a * 1.2, 5, 0)); [box(a * 3.6 + k * .36, 15.78, 3, .05, .06, 4, wd, 0) for k in (-1, 0, 1)]
    for i in range(12): t = i / 12 * 6.283; candle(.9 * math.cos(t), 6 + .9 * math.sin(t), 4.35, .14, 16 if i % 4 == 0 else 0)
    lathe(0, 6, 4.3, [(.93, 0), (.96, .03), (.86, .03), (.84, 0), (.93, 0)], gold, 48); cyl(0, 6, 4.3, .015, 4.2, gold)
    fog(.017, size=(11, 20, 8.4), at=(0, 6, 0)); cam((0, -3, 1.6), (0, 10, 2.7), 25)
def library():
    world((.02, .015, .015), k=.4); wd = mat((.07, .035, .02), .4, bump=.25, scale=6); st = mat((.13, .12, .115), .8, bump=.6, scale=4); fl = mat((.06, .03, .018), .35, bump=.15, scale=7); rug = mat((.14, .02, .025), .95, bump=.4, scale=16); gold = mat((.45, .3, .12), .35, .9, .1)
    box(0, 3, -.1, 9, 10, .1, fl, 0); box(0, 5.4, 0, 9, .2, 4.4, wd, 0); box(0, 3, 4.3, 9, 10, .1, wd, 0); box(0, 2.6, 0, 3.4, 2.6, .015, rug, .004)
    bk = [mat(c, .6, bump=.1, var=.2) for c in ((.16, .02, .02), (.03, .06, .045), (.13, .07, .03), (.03, .035, .07), (.2, .15, .09))]
    def shelf(x, y, w, rz):
        c, q = math.cos(rz), math.sin(rz); P = lambda u, v: (x + u * c - v * q, y + u * q + v * c); R = (0, 0, rz)
        for u in (-w / 2, 0, w / 2): box(*P(u, 0), 0, .07, .36, 4.1, wd, .01, R)
        for k in range(9):
            box(*P(0, 0), .1 + k * .47, w, .36, .04, wd, .005, R); u = -w / 2 + .06
            while u < w / 2 - .08:
                t = random.uniform(.03, .07); h = random.uniform(.24, .38)
                if random.random() > .1 and k < 8: box(*P(u + t / 2, -.03), .14 + k * .47, t * .95, .24, h, random.choice(bk), .005, (0, random.uniform(-.03, .06), rz))
                u += t
    shelf(-2.75, 5.1, 2.6, 0); shelf(2.75, 5.1, 2.6, 0); shelf(-4.1, 2.6, 4, rad(90)); shelf(4.1, 2.6, 4, rad(-90))
    for a in (-1, 1): box(a * 1.02, 4.95, 0, .42, .7, 1.5, st, .03)
    box(0, 4.95, 1.42, 2.46, .7, .36, st, .03); box(0, 4.85, 1.78, 2.8, .95, .1, st, .03); box(0, 5.15, 1.85, 2.1, .35, 2.5, st, .03); box(0, 5.28, 0, 1.7, .05, 1.5, mat((.01, .008, .008), .95), 0)
    for i in range(6): cyl(-.5 + i * .06, 4.8 + (i % 3) * .1, .1 + (i // 3) * .11, .055, .95, mat((.04, .02, .012), .95, bump=.8), (0, rad(84 + i * 3), random.uniform(-.2, .2)))
    for i in range(26):
        x = random.gauss(0, .24); h = max(.14, .62 - abs(x) * .9) * random.uniform(.6, 1.1); o = lathe(x, 4.9 + random.uniform(-.1, .1), .16, [(0, 0), (.05, h * .15), (.045, h * .4), (.018, h * .75), (0, h)], mat(random.choice([(1, .32, .05), (1, .5, .12), (1, .2, .03)]), emit=random.uniform(7, 15), var=0), 10); o.rotation_euler = (0, random.uniform(-.25, .25), 0)
    light('AREA', (0, 4.55, .55), (1, .4, .12), 210, .9, (0, 0, .7)); light('POINT', (0, 4.2, .5), (1, .42, .14), 45, .15)
    for x in (-1, -.8, .85, 1.05): candle(x, 4.7, 1.88, random.uniform(.12, .26), 5)
    box(0, 4.94, 2.35, 1.1, .05, 1.3, gold, .03); box(0, 4.9, 2.42, .96, .03, 1.16, mat((.05, .06, .07), .06, .9, var=.1), 0)
    lea = mat((.09, .025, .018), .4, bump=.2, scale=12)
    for a in (-1, 1):
        r = -a * .5; box(a * 1.75, 3.2, .18, .85, .8, .3, lea, .08, (0, 0, r)); box(a * 1.75 + a * .3 * abs(math.sin(r)) * 1.5, 3.2 - .3, .3, .85, .2, .95, lea, .09, (0, 0, r)); [box(a * 1.75 + k * .4 * math.cos(r), 3.2 + k * .4 * math.sin(r), .3, .16, .75, .38, lea, .07, (0, 0, r)) for k in (-1, 1)]
    fog(.016, size=(8, 7.5, 4.2), at=(0, 1.8, 0)); cam((0, -2, 1.45), (0, 5, 1.6), 27)
def woods():
    world((0, (.16, .2, .27)), (.35, (.03, .05, .1)), (.7, (.008, .012, .03)), k=.6); snow = mat((.62, .66, .74), .7, bump=.5, scale=3, var=.08); bark = mat((.022, .019, .018), .9, bump=.9, scale=5); iron = mat((.012, .012, .014), .4, .8, .2); st = mat((.1, .1, .11), .85, bump=.7, scale=3)
    from mathutils import noise
    N = 110; V = [((i / N - .5) * 60, j / N * 60 - 6, noise.fractal(Vector(((i / N - .5) * 12, j / N * 12, 1)), 1, 2, 4) * .3 + max(0, abs((i / N - .5) * 60) - 1.6) ** .7 * .16) for j in range(N) for i in range(N)]
    mesh(V, [(j * N + i, j * N + i + 1, (j + 1) * N + i + 1, (j + 1) * N + i) for j in range(N - 1) for i in range(N - 1)], snow, smooth=True)
    def limb(p, d, L, r, n):
        q = p + d * L; o = lathe(0, 0, 0, [(r, 0), (r * .68, L)], bark, 8); o.location = p; o.rotation_euler = d.to_track_quat('Z', 'Y').to_euler()
        if n:
            for _ in range(2 if n > 1 else 3): limb(p + d * L * random.uniform(.6, 1), (d + Vector((random.uniform(-.8, .8), random.uniform(-.5, .5), random.uniform(-.1, .5)))).normalized(), L * random.uniform(.5, .75), r * .6, n - 1)
    for i in range(34): a = random.choice((-1, 1)); y = random.uniform(1, 34); limb(Vector((a * random.uniform(2.6, 4 + y * .4), y, -.2)), Vector((random.uniform(-.12, .12), 0, 1)).normalized(), random.uniform(2.5, 4), random.uniform(.12, .24), 3)
    for a in (-1, 1):
        box(a * 2.1, 14, -.2, .9, .9, 4.2, st, .05); box(a * 2.1, 14, 4, 1.15, 1.15, .22, st, .04); lathe(a * 2.1, 14, 4.22, [(.3, 0), (.36, .25), (.2, .5), (0, .58)], snow); box(a * 2.1, 13.4, 2.55, .24, .24, .36, mat((1, .5, .18), emit=22, var=0), .02); box(a * 2.1, 13.4, 2.9, .34, .34, .06, iron); light('POINT', (a * 2.1, 13.1, 2.7), WARM, 330, .12)
        for i in range(8): cyl(a * (.14 + i * .2), 14 + i * .13, .1, .024, 3.5 - i * .12, iron)
        for z in (.5, 2.3): box(a * .85, 14.5, z, 1.6, .05, .06, iron, .005, (0, 0, a * .57))
    dk = mat((.02, .022, .03), .9) # замок вдали
    for x, w, h in ((-7, 3, 13), (-3.4, 5, 9), (1.5, 6, 11), (6.2, 3.4, 16), (9.5, 4, 8)): box(x, 46, 0, w, 4, h, dk, 0); mesh([(x - w / 2 - .3, 43.7, h), (x + w / 2 + .3, 43.7, h), (x + w / 2 + .3, 48.3, h), (x - w / 2 - .3, 48.3, h), (x, 46, h + w * 1.3)], [(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4)], dk)
    for x, z in ((-3.9, 6), (1, 7.5), (2.4, 7.5), (6.2, 11.5)): box(x, 43.9, z, .6, .06, 1.1, mat((1, .5, .18), emit=9, var=0), 0)
    fl = mat((.9, .93, 1), .6, emit=.35, var=0)
    for i in range(700): x, y, z = random.uniform(-7, 7), random.uniform(.8, 22), random.uniform(0, 7); r = random.uniform(.008, .02); mesh([(x - r, y, z), (x, y, z - r), (x + r, y, z), (x, y, z + r)], [(0, 1, 2, 3)], fl)
    light('SUN', (0, 0, 9), (.5, .65, 1), .5, 3, (4, -5, 7)); fog(.022, (.8, .87, 1), (60, 62, 20), (0, 25, 0)); cam((0, -4, 1.7), (0, 14, 3), 29)

for n in NAMES:
    t = time.time(); reset(); globals()[n]()
    bpy.context.scene.render.filepath = f'{OUT}/{n}.png'; bpy.ops.render.render(write_still=True); print('ГОТОВО', n, round(time.time() - t), flush=True)
