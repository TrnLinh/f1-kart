"""Original Veloce 26. Run with blender -b -t 12 --python-exit-code 1 -P scripts/build-veloce.py
Add `-- --studio` for the menu photograph. Only the new scene is exported.
Coordinates here are game metres, +Z forward; Blender uses (x, -z, y).
"""
from math import cos, sin, pi, copysign, tau
from pathlib import Path
import sys
import bpy
import bmesh
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "public" / "race"
OUTPUT.mkdir(parents=True, exist_ok=True)
scene = bpy.data.scenes.new("Veloce 26")
scene.unit_settings.system = "METRIC"


def xyz(p):
    return (p[0], -p[2], p[1])


def finish(name, color, rough, metal=0, emission=0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    rgba = (*color, 1)
    bsdf.inputs["Base Color"].default_value = mat.diffuse_color = rgba
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Metallic"].default_value = metal
    if emission:
        bsdf.inputs["Emission Color"].default_value = rgba
        bsdf.inputs["Emission Strength"].default_value = emission
    return mat


paint = finish("Corsa", (.83, .013, .004), .225, .32)
white = finish("Porcelain", (.9, .93, .97), .26, .18)
carbon = finish("Carbon", (.016, .021, .029), .36, .42)
void = finish("Intakes", (.003, .004, .006), .75)
tyre = finish("Slick", (.027, .029, .034), .62)
steel = finish("Titanium", (.29, .33, .37), .24, .86)
gold = finish("Anodised", (1, .48, .044), .26, .6)
visor = finish("Visor", (.008, .13, .23), .09, .85)
signal = finish("Signal", (1, .007, .002), .26, 0, 3)


class Part:
    """Disconnected shells share one editable mesh per moving part."""
    def __init__(self):
        self.vertices, self.faces, self.surfaces = [], [], []

    def skin(self, rings, material, smooth=True, closed=False):
        n = len(rings[0])
        base = len(self.vertices)
        for ring in rings:
            self.vertices.extend(map(xyz, ring))
        for i in range(len(rings) if closed else len(rings)-1):
            a = base + i*n
            b = base + ((i+1) % len(rings))*n
            for j in range(n):
                k = (j+1) % n
                self.faces.append((a+j, a+k, b+k, b+j))
                self.surfaces.append((material, smooth))
        if not closed:
            self.faces.extend([list(range(base, base+n)), list(range(b, b+n))])
            self.surfaces.extend([(material, False)]*2)

    def publish(self, name, origin=(0, 0, 0)):
        data = bpy.data.meshes.new(name)
        data.from_pydata(self.vertices, [], self.faces)
        materials = list(dict.fromkeys(m for m, _ in self.surfaces))
        for mat in materials:
            data.materials.append(mat)
        for face, (mat, smooth) in zip(data.polygons, self.surfaces):
            face.material_index = materials.index(mat)
            face.use_smooth = smooth
        mesh = bmesh.new()
        mesh.from_mesh(data)
        bmesh.ops.recalc_face_normals(mesh, faces=mesh.faces[:])
        mesh.to_mesh(data)
        mesh.free()
        obj = bpy.data.objects.new(name, data)
        obj.location = xyz(origin)
        scene.collection.objects.link(obj)
        return obj


def power(t, e):
    return copysign(abs(t)**e, t)


def loft(material, stations, exponent=.62, count=24):
    # (longitudinal position, half-beam, bottom, top, lateral offset)
    rings = []
    for z, w, low, high, *offset in stations:
        x = offset[0] if offset else 0
        rings.append([(x+w*power(cos(t), exponent), (low+high+(high-low)*power(sin(t), exponent))/2, z)
                      for t in (i*tau/count for i in range(count))])
    part.skin(rings, material)


def panel(material, profile, x1, x2):
    part.skin([[(x, y, z) for z, y in profile] for x in (x1, x2)], material, False)


def rod(material, start, end, r, n=10):
    a, b = Vector(start), Vector(end)
    v = (b-a).normalized()
    u = v.orthogonal().normalized()*r
    w = v.cross(u)
    part.skin([[p + u*cos(i*tau/n) + w*sin(i*tau/n) for i in range(n)] for p in (a, b)], material)


def ball(material, x, y, z, rx, ry, rz):
    loft(material, [(z+rz*sin(t), rx*cos(t), y-ry*cos(t), y+ry*cos(t), x)
                    for t in (-1.56 + i*3.12/16 for i in range(17))], 1)


def wing(material, half, z, y, chord, rise, sweep, kick):
    # A cambered cross section, swept and rolled upwards toward both tips.
    foil = [(0, 0), (.07, .052), (.29, .066), (.65, .053), (1, .014),
            (.99, -.005), (.6, .004), (.2, -.022), (.03, -.024)]
    part.skin([[(span*half, y+dy*chord+rise*u+kick*span**6, z-chord*u-sweep*span**2)
                for u, dy in foil] for span in (-1, -.95, -.84, -.66, -.4, 0, .4, .66, .84, .95, 1)], material)


def numeral(x, z, y, height, side):
    # Cut-out, forward-slanting 26 on both rear endplates.
    def p(a, b):
        return (z-side*height*(a-.18*b), y+height*b)
    for i, runs in enumerate(("abged", "afgedc")):
        for key, row in zip("agd", (1, .5, 0)):
            if key in runs:
                a = i*.78
                panel(white, [p(a, row), p(a+.6, row), p(a+.6, row-.14), p(a, row-.14)], x, x+side*.004)
        for key, dx, row in zip("bcef", (.46, .46, 0, 0), (1, .5, .5, 1)):
            if key in runs:
                a = i*.78 + dx
                panel(white, [p(a, row), p(a+.14, row), p(a+.14, row-.5), p(a, row-.5)], x, x+side*.004)


part = Part()
# Floor, undercuts, gearbox and venturi tunnels
loft(carbon, [(-2.25, .59, .19, .24), (-1.8, .57, .083, .16), (-1.23, .73, .064, .125),
              (-.98, .89, .06, .124), (.53, .88, .06, .13), (.8, .62, .08, .15), (.9, .26, .1, .15)], .18)
for i in range(-4, 5):
    panel(carbon, [(-2.31, .086), (-2.27, .28), (-1.74, .137), (-1.58, .07)], i*.14-.008, i*.14+.008)
loft(carbon, [(-2.26, .1, .14, .43), (-1.79, .2, .12, .54), (-1.19, .25, .1, .55),
              (.24, .39, .082, .47), (.93, .25, .12, .49), (1.78, .18, .23, .39)], .42)
# Continuous tub, nose and longitudinal pinstripe
loft(paint, [(-1.84, .16, .26, .56), (-1.16, .32, .17, .65), (-.56, .38, .14, .74),
             (.42, .38, .12, .666), (.85, .297, .15, .63), (1.48, .21, .25, .555),
             (1.95, .14, .21, .41), (2.53, .11, .137, .25), (2.68, .075, .13, .213),
             (2.695, .028, .15, .193)], .52)
loft(white, [(.88, .044, .62, .633), (1.48, .031, .54, .56), (1.95, .026, .40, .414),
             (2.52, .018, .235, .256), (2.676, .013, .204, .218)], .35, 12)
# High airbox, sloping engine cover and central fin
loft(paint, [(-2.03, .086, .36, .547), (-1.68, .163, .25, .71), (-1.14, .194, .21, .89),
             (-.78, .24, .31, 1.032), (-.47, .232, .46, 1.16), (-.25, .156, .71, 1.21),
             (-.18, .136, .98, 1.195)], .78)
panel(carbon, [(-1.92, .54), (-1.91, .923), (-.45, 1.133), (-.4, .68)], -.018, .018)
panel(white, [(-1.922, .913), (-1.916, .944), (-.47, 1.153), (-.4, 1.12)], -.019, .019)
loft(carbon, [(-.225, .131, .974, 1.187), (-.168, .124, .989, 1.18)], .74)
loft(void, [(-.18, .114, 1, 1.172), (-.165, .107, 1.012, 1.16)], .8)
rod(paint, (0, 1.006, -.16), (0, 1.17, -.16), .012)
rod(carbon, (-.106, 1.209, -.27), (.106, 1.209, -.27), .023)

for s in (-1, 1):
    loft(paint, [(-1.46, .106, .2, .43, s*.24), (-1.06, .245, .19, .478, s*.371),
                 (-.67, .287, .19, .548, s*.477), (-.27, .285, .228, .636, s*.547),
                 (.27, .256, .3, .687, s*.576), (.48, .232, .353, .67, s*.56),
                 (.56, .204, .464, .635, s*.54)], .56)
    loft(void, [(.493, .19, .411, .63, s*.564), (.57, .183, .478, .615, s*.547)], .55)
    loft(white, [(-1.12, .027, .378, .397, s*.579), (-.69, .026, .374, .424, s*.756),
                 (-.27, .026, .374, .434, s*.826), (.26, .024, .449, .498, s*.827),
                 (.455, .016, .51, .535, s*.79)], .38, 12)
    for i in range(7):
        z = -.09 - i*.065
        rod(carbon, (s*.435, .654-i*.014, z), (s*.626, .661-i*.014, z-.06), .011, 6)
    # Floor fences, mirrors, wishbones, pushrods and driveshafts
    panel(carbon, [(-1.22, .104), (-.98, .17), (.425, .157), (.71, .295), (.44, .09)], s*.842, s*.876)
    rod(carbon, (s*.306, .58, .54), (s*.597, .783, .489), .019)
    rod(carbon, (s*.615, .649, .351), (s*.62, .78, .48), .012)
    ball(paint, s*.63, .79, .48, .118, .054, .058)
    ball(steel, s*.63, .79, .446, .099, .036, .032)
    for z in (1.58, -1.78):
        for y in (.225, .473):
            for dz in (-.37, .334):
                rod(carbon, (s*.14, y+.04, z+dz), (s*.752, y, z), .023)
        rod(steel, (s*.167, .48, z-.205), (s*.696, .183, z), .018)
        rod(carbon, (s*.147, .36, z), (s*.688, .36, z), .031)

# Cockpit tub, helmet and wraparound titanium halo
ball(carbon, 0, .676, .169, .334, .102, .49)
ball(void, 0, .716, .16, .256, .102, .406)
ball(white, 0, .873, .092, .165, .173, .187)
ball(visor, 0, .885, .158, .17, .074, .158)
ball(gold, 0, .957, .117, .153, .025, .169)
ball(paint, 0, .99, .092, .121, .062, .134)
arc = [(.322*cos(t), .977+.044*sin(t), .166+.503*sin(t)) for t in (-.74+i*4.62/30 for i in range(31))]
for a, b in zip(arc, arc[1:]):
    rod(carbon, a, b, .031)
for p in (arc[0], arc[-1]):
    rod(carbon, p, (p[0], .687, -.25), .046)
rod(carbon, (0, .625, .815), (0, 1.028, .669), .031)
rod(carbon, (0, .63, 1.101), (0, .81, 1.081), .006)

# Front and rear aero assemblies
wing(carbon, .94, 2.72, .102, .37, .023, .222, .057)
wing(paint, .911, 2.502, .156, .275, .04, .207, .079)
wing(white, .91, 2.361, .219, .225, .049, .19, .094)
wing(carbon, .863, 2.277, .273, .188, .06, .192, .095)
wing(carbon, .568, -2.052, .492, .31, .089, .033, .064)
wing(carbon, .624, -2.052, .806, .398, .093, .016, .113)
wing(paint, .637, -2.281, .933, .231, .13, .006, .041)
wing(carbon, .636, -2.405, 1.045, .11, .042, .004, .013)
for s in (-1, 1):
    panel(paint, [(2.532, .129), (2.49, .284), (2.082, .441), (1.887, .421), (1.975, .113)], s*.904, s*.935)
    for k in range(3):
        z = 2.07 + .094*k
        panel(white, [(z, .178), (z+.062, .178), (z-.015, .343), (z-.077, .343)], s*.934, s*.937)
    panel(carbon, [(-2.27, .427), (-2.03, .451), (-2.184, .872), (-2.35, .867)], s*.069, s*.107)
    panel(paint, [(-2.032, .734), (-2.04, .973), (-2.313, 1.113), (-2.536, 1.113),
                  (-2.513, .624), (-2.325, .539)], s*.616, s*.651)
    numeral(s*.65, -2.32+s*.156, .763, .225, s)
    for i in range(4):
        rod(signal, (s*.637, .668+i*.045, -2.523), (s*.637, .696+i*.045, -2.525), .012)
rod(steel, (0, .593, -1.87), (0, .584, -2.349), .073, 24)
rod(void, (0, .584, -2.345), (0, .584, -2.352), .064, 24)
for i in range(5):
    rod(signal, (-.052, .246+i*.032, -2.292), (.052, .246+i*.032, -2.292), .011, 8)
part.publish("Monocoque")


def lathe(material, profile, side, start=0, end=tau, n=56):
    rings = [[(side*x, r*cos(t), r*sin(t)) for x, r in profile]
             for t in (start+i*(end-start)/n for i in range(n+1))]
    # Profile loops are closed; the two end caps coincide on full circles.
    part.skin(rings, material)


for s in (-1, 1):
    for axle, z, w in (("Front", 1.58, .147), ("Rear", -1.78, .176)):
        part = Part()
        lathe(tyre, [(-w, .226), (-w, .313), (-w+.01, .34), (-w+.026, .356), (-w+.05, .36),
                     (w-.05, .36), (w-.026, .356), (w-.01, .34), (w, .313), (w, .226)], s)
        lathe(steel, [(-w, .196), (-w, .23), (w, .23), (w+.002, .216), (w-.056, .191)], s)
        for radius, width, color in ((.321, .006, paint), (.25, .003, white), (.235, .004, carbon)):
            lathe(color, [(w-.006, radius), (w+.001, radius), (w+.001, radius+width), (w-.006, radius+width)], s)
        for a in (0, pi):
            for i in range(9):
                t = a+i*.103
                lathe(white, [(w, .273), (w+.002, .273), (w+.002, .293), (w, .293)], s, t, t+.068, 2)
        rod(void, (-s*w, 0, 0), (s*(w-.061), 0, 0), .205, 36)
        for i in range(12):
            a = i*tau/12
            rod(carbon, (s*(w-.034), .05*cos(a), .05*sin(a)),
                (s*(w-.019), .208*cos(a+.16), .208*sin(a+.16)), .023, 6)
        rod(steel, (0, 0, 0), (s*(w-.01), 0, 0), .08, 24)
        rod(gold, (s*(w-.04), 0, 0), (s*(w+.009), 0, 0), .049, 6)
        rod(void, (s*w, 0, 0), (s*(w+.011), 0, 0), .024, 12)
        part.publish(axle + ("L" if s > 0 else "R"), (s*(.95-w-.011), .36, z))


def studio():
    # Render the same geometry as the game in a separate studio setup.
    scene.render.engine = "CYCLES"
    scene.cycles.samples = 20
    scene.cycles.use_denoising = True
    scene.cycles.max_bounces = 5
    scene.render.resolution_x, scene.render.resolution_y = 1920, 920
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "WEBP"
    scene.render.image_settings.quality = 94
    colors = {"azure": (.014, .17, .91), "ice": (.82, .86, .9),
              "jade": (.004, .65, .43), "sun": (1, .47, .004)}
    name = next((key for key in colors if f"--{key}" in sys.argv), None)
    if name:
        paint.node_tree.nodes.get("Principled BSDF").inputs["Base Color"].default_value = (*colors[name], 1)
    scene.render.filepath = str(OUTPUT / (f"studio-{name}.webp" if name else "studio.webp"))
    scene.world = bpy.data.worlds.new("Studio")
    scene.world.color = (.038, .047, .068)
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.look = "AgX - Medium High Contrast"

    def place(data, location, target):
        obj = bpy.data.objects.new(data.name, data)
        scene.collection.objects.link(obj)
        obj.location = xyz(location)
        obj.rotation_euler = (Vector(xyz(target))-obj.location).to_track_quat("-Z", "Y").to_euler()
        return obj

    def light(position, target, color, power, size, width):
        area = bpy.data.lights.new("Softbox", "AREA")
        area.shape = "RECTANGLE"
        area.energy, area.color, area.size, area.size_y = power, color, size, width
        place(area, position, target)

    floor = Part()
    floor.skin([[(x, y, z) for x, z in [(-80, -80), (-80, 80), (80, 80), (80, -80)]]
                for y in (-.101, -.001)], finish("Basalt", (.022, .027, .04), .32, .52), False)
    floor.publish("Studio floor")
    light((1, 5, .5), (0, 0, 0), (1, .94, .92), 540, 5, 2)
    light((-2, 2.4, -2), (0, .45, -.8), (.65, .78, 1), 700, 6, .35)
    light((2.8, 1.4, 3.5), (0, .34, 0), (.75, .86, 1), 220, 4, .55)
    light((1, 1.8, -4.4), (0, .4, -1), (1, .044, .017), 550, 4, .35)
    light((-3.5, .88, 1), (0, .6, .5), (1, .018, .008), 380, 5, .18)
    camera = bpy.data.cameras.new("Garage")
    camera.lens = 58
    scene.camera = place(camera, (8.6, 2.58, 5.21), (0, .55, .41))
    bpy.ops.render.render(write_still=True, scene=scene.name)


previous = bpy.context.window.scene
try:
    bpy.context.window.scene = scene
    if "--studio" in sys.argv:
        studio()
    else:
        bpy.data.libraries.write(str(ROOT / "assets" / "veloce-26.blend"), {scene}, compress=True)
        bpy.ops.export_scene.gltf(filepath=str(OUTPUT / "veloce-26.glb"), export_format="GLB",
                                  use_active_scene=True, export_yup=True, export_animations=False)
finally:
    bpy.context.window.scene = previous
