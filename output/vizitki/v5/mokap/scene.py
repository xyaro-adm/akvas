"""Мокап визитки v5 в Blender (Cycles): обе стороны, шахматкой, на светлом камне, мягкий дневной свет.
Основа — мокап v4.1; текстуры своей концепции берутся из tex/<концепция>/ (их пишет src/build.py из печатного PDF).

    TEX=tex/makro blender -b -P scene.py -- OUT.png [ширина высота сэмплы]

Карточка — коробка 90 × 50 × 0,45 мм: сверху печатная текстура, торцы — белый картон.
Текстуры — цветопроба печатного PDF (ISO Coated v2 300 %), 32 px на мм. Бумага матовая, с лёгким рельефом волокон.
"""
import math
import os
import sys

import bmesh
import bpy

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
HERE = os.path.dirname(os.path.abspath(__file__))
TEX = os.path.abspath(os.environ.get('TEX') or os.path.join(HERE, 'tex'))
OUT = argv[0] if argv else os.path.join(HERE, 'mokap.png')
RX, RY = (int(argv[1]), int(argv[2])) if len(argv) > 2 else (2400, 1500)
SAMPLES = int(argv[3]) if len(argv) > 3 else 192
SHOT = argv[4] if len(argv) > 4 else 'all'

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.engine = 'CYCLES'
sc.cycles.device = 'CPU'
sc.cycles.samples = SAMPLES
sc.cycles.use_adaptive_sampling = True
sc.cycles.max_bounces = 6
sc.cycles.use_denoising = False          # сборка Blender без OpenImageDenoise: берём сэмплами и уменьшением кадра
sc.render.resolution_x, sc.render.resolution_y = RX, RY
sc.render.resolution_percentage = 100
sc.render.film_transparent = False
sc.view_settings.view_transform = 'Standard'     # цвета печати без сдвига; свет подобран без пересветов
sc.view_settings.exposure = 0.0
sc.render.image_settings.file_format = 'PNG'
sc.render.image_settings.color_depth = '8'
sc.unit_settings.system = 'METRIC'

CW, CH, CT = 0.090, 0.050, 0.00045


# ---------------- материалы ----------------
def node(nt, kind, **kw):
    n = nt.nodes.new(kind)
    for k, v in kw.items():
        if k in n.inputs:
            n.inputs[k].default_value = v
        else:
            setattr(n, k, v)
    return n


def paper_bump(nt, strength):
    tc = node(nt, 'ShaderNodeTexCoord')
    noise = node(nt, 'ShaderNodeTexNoise', Scale=2600.0, Detail=8.0, Roughness=0.65)
    nt.links.new(tc.outputs['Object'], noise.inputs['Vector'])
    noise2 = node(nt, 'ShaderNodeTexNoise', Scale=420.0, Detail=4.0)
    nt.links.new(tc.outputs['Object'], noise2.inputs['Vector'])
    mix = node(nt, 'ShaderNodeMath', operation='ADD')
    nt.links.new(noise.outputs['Fac'], mix.inputs[0])
    nt.links.new(noise2.outputs['Fac'], mix.inputs[1])
    bump = node(nt, 'ShaderNodeBump', Strength=strength, Distance=0.00003)
    nt.links.new(mix.outputs['Value'], bump.inputs['Height'])
    return bump


def mat_print(name, img, rough=0.58):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes['Principled BSDF']
    tex = node(nt, 'ShaderNodeTexImage')
    tex.image = bpy.data.images.load(os.path.join(TEX, img))
    tex.interpolation = 'Cubic'
    tex.extension = 'EXTEND'
    nt.links.new(tex.outputs['Color'], bsdf.inputs['Base Color'])
    bsdf.inputs['Roughness'].default_value = rough
    if 'Specular IOR Level' in bsdf.inputs:
        bsdf.inputs['Specular IOR Level'].default_value = 0.22
    if 'Sheen Weight' in bsdf.inputs:
        bsdf.inputs['Sheen Weight'].default_value = 0.15
    nt.links.new(paper_bump(nt, 0.06).outputs['Normal'], bsdf.inputs['Normal'])
    return m


def mat_edge():
    m = bpy.data.materials.new('edge')
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes['Principled BSDF']
    bsdf.inputs['Base Color'].default_value = (0.86, 0.85, 0.82, 1)
    bsdf.inputs['Roughness'].default_value = 0.92
    nt.links.new(paper_bump(nt, 0.25).outputs['Normal'], bsdf.inputs['Normal'])
    return m


def mat_stone():
    """Светлый травертин, как у бортика бассейна: тёплые полосы, поры, матовая поверхность."""
    m = bpy.data.materials.new('stone')
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes['Principled BSDF']
    tc = node(nt, 'ShaderNodeTexCoord')
    mapping = node(nt, 'ShaderNodeMapping')
    nt.links.new(tc.outputs['Object'], mapping.inputs['Vector'])
    mapping.inputs['Rotation'].default_value = (0, 0, math.radians(8))
    wave = node(nt, 'ShaderNodeTexWave', wave_type='BANDS', bands_direction='Y', Scale=11.0, Distortion=5.0, Detail=8.0, **{'Detail Scale': 1.6})
    nt.links.new(mapping.outputs['Vector'], wave.inputs['Vector'])
    noise = node(nt, 'ShaderNodeTexNoise', Scale=46.0, Detail=12.0, Roughness=0.68)
    nt.links.new(mapping.outputs['Vector'], noise.inputs['Vector'])
    ramp = node(nt, 'ShaderNodeValToRGB')
    ramp.color_ramp.elements[0].position = 0.25
    ramp.color_ramp.elements[0].color = (0.60, 0.555, 0.49, 1)
    ramp.color_ramp.elements[1].position = 0.85
    ramp.color_ramp.elements[1].color = (0.75, 0.705, 0.635, 1)
    mixf = node(nt, 'ShaderNodeMath', operation='MULTIPLY_ADD')
    nt.links.new(wave.outputs['Fac'], mixf.inputs[0])
    mixf.inputs[1].default_value = 0.32
    nt.links.new(noise.outputs['Fac'], mixf.inputs[2])
    nt.links.new(mixf.outputs['Value'], ramp.inputs['Fac'])
    # поры
    vor = node(nt, 'ShaderNodeTexVoronoi', Scale=260.0, Randomness=1.0)
    nt.links.new(mapping.outputs['Vector'], vor.inputs['Vector'])
    pores = node(nt, 'ShaderNodeMapRange', **{'From Min': 0.0, 'From Max': 0.09, 'To Min': 0.55, 'To Max': 1.0})
    nt.links.new(vor.outputs['Distance'], pores.inputs['Value'])
    shade = node(nt, 'ShaderNodeMix', data_type='RGBA', blend_type='MULTIPLY')
    shade.inputs['Factor'].default_value = 1.0
    nt.links.new(ramp.outputs['Color'], shade.inputs[6])
    comb = node(nt, 'ShaderNodeCombineColor')
    for i in range(3):
        nt.links.new(pores.outputs['Result'], comb.inputs[i])
    nt.links.new(comb.outputs['Color'], shade.inputs[7])
    nt.links.new(shade.outputs[2], bsdf.inputs['Base Color'])
    bsdf.inputs['Roughness'].default_value = 0.62
    bump = node(nt, 'ShaderNodeBump', Strength=0.35, Distance=0.0006)
    nt.links.new(pores.outputs['Result'], bump.inputs['Height'])
    nt.links.new(bump.outputs['Normal'], bsdf.inputs['Normal'])
    return m


# ---------------- объекты ----------------
def card(name, top_img, bot_img, edge):
    bm = bmesh.new()
    x0, x1, y0, y1 = -CW / 2, CW / 2, -CH / 2, CH / 2
    v = [bm.verts.new(p) for p in [(x0, y0, 0), (x1, y0, 0), (x1, y1, 0), (x0, y1, 0), (x0, y0, CT), (x1, y0, CT), (x1, y1, CT), (x0, y1, CT)]]
    top = bm.faces.new([v[4], v[5], v[6], v[7]]); top.material_index = 0
    bot = bm.faces.new([v[3], v[2], v[1], v[0]]); bot.material_index = 1
    for f in ([v[0], v[1], v[5], v[4]], [v[1], v[2], v[6], v[5]], [v[2], v[3], v[7], v[6]], [v[3], v[0], v[4], v[7]]):
        bm.faces.new(f).material_index = 2
    uv = bm.loops.layers.uv.new()
    for lp in top.loops:
        lp[uv].uv = ((lp.vert.co.x - x0) / CW, (lp.vert.co.y - y0) / CH)
    for lp in bot.loops:
        lp[uv].uv = ((x1 - lp.vert.co.x) / CW, (lp.vert.co.y - y0) / CH)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(ob)
    for mt in (MATS[top_img], MATS[bot_img], edge):
        ob.data.materials.append(mt)
    bev = ob.modifiers.new('bevel', 'BEVEL')
    bev.width = 0.00006
    bev.segments = 2
    bev.limit_method = 'ANGLE'
    return ob


def place(ob, x, y, rz, z=0.0, tilt=(0.0, 0.0)):
    ob.location = (x, y, z)
    ob.rotation_euler = (math.radians(tilt[0]), math.radians(tilt[1]), math.radians(rz))


IMGS = ['dark.png', 'light.png']
# синяя сторона — матовая (или soft-touch), белая — матовый картон без ламинации, под ручку
MATS = {i: mat_print(i, i, 0.60 if 'dark' in i else 0.76) for i in IMGS}
EDGE = mat_edge()

# стол
bpy.ops.mesh.primitive_plane_add(size=1.6, location=(0, 0, 0))
table = bpy.context.active_object
table.data.materials.append(mat_stone())

layouts = {
    # (верх, низ, x, y, поворот, стопка): шахматкой — стопка синей стороной вверх, белая, синяя, белая у ручки
    'all': [
        ('dark.png', 'light.png', -0.051, 0.031, 4.0, 3),
        ('light.png', 'dark.png', 0.052, 0.034, -3.0, 1),
        ('dark.png', 'light.png', -0.049, -0.032, -2.5, 1),
        ('light.png', 'dark.png', 0.054, -0.029, 2.0, 1),
    ],
}
for i, (ti, bi, x, y, rz, stack) in enumerate(layouts['all']):
    for s in range(stack):
        ob = card(f'c{i}_{s}', ti, bi, EDGE)
        jx, jy, jr = [(0, 0, 0), (0.0012, -0.0009, 1.4), (-0.0008, 0.0011, -1.1), (0.0016, 0.0004, 2.2)][s]
        place(ob, x + jx, y + jy, rz + jr, z=(stack - 1 - s) * CT)


# ручка рядом с подписанной визиткой
def pen():
    body_m = bpy.data.materials.new('pen')
    body_m.use_nodes = True
    b = body_m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (0.012, 0.02, 0.06, 1)
    b.inputs['Roughness'].default_value = 0.32
    metal = bpy.data.materials.new('metal')
    metal.use_nodes = True
    mb = metal.node_tree.nodes['Principled BSDF']
    mb.inputs['Base Color'].default_value = (0.85, 0.85, 0.86, 1)
    mb.inputs['Metallic'].default_value = 1.0
    mb.inputs['Roughness'].default_value = 0.22
    parts = []
    bpy.ops.mesh.primitive_cylinder_add(vertices=48, radius=0.0047, depth=0.118, location=(0, 0, 0))
    body = bpy.context.active_object; body.data.materials.append(body_m); parts.append(body)
    bpy.ops.mesh.primitive_cone_add(vertices=48, radius1=0.0047, radius2=0.0012, depth=0.016, location=(0, 0, -0.067))
    cone = bpy.context.active_object; cone.rotation_euler = (math.pi, 0, 0); cone.data.materials.append(metal); parts.append(cone)
    bpy.ops.mesh.primitive_cylinder_add(vertices=48, radius=0.0049, depth=0.006, location=(0, 0, 0.026))
    ring = bpy.context.active_object; ring.data.materials.append(metal); parts.append(ring)
    bpy.ops.mesh.primitive_cylinder_add(vertices=48, radius=0.0046, depth=0.008, location=(0, 0, 0.063))
    cap = bpy.context.active_object; cap.data.materials.append(metal); parts.append(cap)
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0.0054, 0.045))
    clip = bpy.context.active_object; clip.scale = (0.0024, 0.0011, 0.04); clip.data.materials.append(metal); parts.append(clip)
    for p in parts:
        p.select_set(True)
        bv = p.modifiers.new('b', 'BEVEL'); bv.width = 0.0004; bv.segments = 3
        if p.type == 'MESH':
            for poly in p.data.polygons:
                poly.use_smooth = True
    bpy.context.view_layer.objects.active = body
    bpy.ops.object.join()
    ob = bpy.context.active_object
    ob.rotation_euler = (0, math.radians(90), math.radians(-7))
    ob.location = (0.040, -0.090, 0.0052)
    return ob


pen()

# свет: большое окно слева сверху + мягкая заливка
world = bpy.data.worlds.new('w')
sc.world = world
world.use_nodes = True
bg = world.node_tree.nodes['Background']
bg.inputs['Color'].default_value = (0.86, 0.89, 0.94, 1)
bg.inputs['Strength'].default_value = 0.10

bpy.ops.object.light_add(type='AREA', location=(-0.55, 0.42, 0.78))
key = bpy.context.active_object
key.data.shape = 'RECTANGLE'
key.data.size, key.data.size_y = 0.9, 0.5
key.data.energy = 11
key.data.color = (1.0, 0.975, 0.94)
key.rotation_euler = (0, 0, 0)
dirv = (-key.location.x, -key.location.y, -key.location.z)
key.rotation_mode = 'QUATERNION'
from mathutils import Vector  # noqa: E402
key.rotation_quaternion = Vector(dirv).to_track_quat('-Z', 'Y')

bpy.ops.object.light_add(type='AREA', location=(0.6, -0.5, 0.55))
fill = bpy.context.active_object
fill.data.size = 1.0
fill.data.energy = 1.6
fill.data.color = (0.92, 0.95, 1.0)
fill.rotation_mode = 'QUATERNION'
fill.rotation_quaternion = Vector((-fill.location.x, -fill.location.y, -fill.location.z)).to_track_quat('-Z', 'Y')

# камера
bpy.ops.object.camera_add(location=(0.0, -0.285, 0.405))
cam = bpy.context.active_object
sc.camera = cam
cam.data.lens = 63
cam.data.sensor_width = 36
target = Vector((0.002, -0.012, 0.0))
cam.rotation_mode = 'QUATERNION'
cam.rotation_quaternion = (target - cam.location).to_track_quat('-Z', 'Y')
cam.data.dof.use_dof = True
cam.data.dof.focus_distance = (target - cam.location).length
cam.data.dof.aperture_fstop = 5.6

sc.render.filepath = OUT
bpy.ops.render.render(write_still=True)
print('ok', OUT)
