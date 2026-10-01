"""Run inside Blender via scripts/blender-mcp.py. Adds a separate asset scene.

Never clears a scene, removes objects, changes the user's active scene, or
overwrites an existing .blend. Blender (x, -z, y) exports to glTF (x, y, z).
"""
import json
import math
from pathlib import Path

import bpy
from mathutils.geometry import tessellate_polygon
from mathutils import Vector

root = Path(__file__).resolve().parents[1]
data = json.loads((root / "src/track/data/spa-2026.json").read_text())
landmarks = json.loads((root / "src/track/data/spa-landmarks.json").read_text())
blend_path = root / "assets/spa-2026-detail-v2.blend"
glb_path = root / "src/track/data/spa-landmarks-detail-v2.glb"
if blend_path.exists() or glb_path.exists():
    raise RuntimeError("Asset outputs already exist; choose new output names to preserve them.")
blend_path.parent.mkdir(parents=True, exist_ok=True)
original_scene = bpy.context.scene
scene = bpy.data.scenes.get("Spa 2026 — trackside detail v2") or bpy.data.scenes.new("Spa 2026 — trackside detail v2")
scene.unit_settings.system = "METRIC"
scene.unit_settings.scale_length = 1
scene["horizontal_crs"] = "EPSG:3812"
scene["vertical_crs"] = "EPSG:5710"
scene["origin"] = json.dumps(data["coordinates"])
scene["sources"] = json.dumps(data["sources"])
geography = scene.collection.children.get("Spa — road and measured terrain reference")
if geography is None:
    geography = bpy.data.collections.new("Spa — road and measured terrain reference")
    scene.collection.children.link(geography)
asset_collection = scene.collection.children.get("Spa — mapped landmarks")
if asset_collection is None:
    asset_collection = bpy.data.collections.new("Spa — mapped landmarks")
    scene.collection.children.link(asset_collection)


def material(name, color, roughness=0.8):
    name = "Spa detail v2 — " + name
    mat = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    mat.use_nodes = True
    node = mat.node_tree.nodes.get("Principled BSDF")
    node.inputs["Base Color"].default_value = color
    node.inputs["Roughness"].default_value = roughness
    return mat


def mesh(name, vertices, faces, mat, collection):
    existing = collection.objects.get(name)
    if existing is not None:
        return existing
    geometry = bpy.data.meshes.new(name)
    geometry.from_pydata([(x, -z, y) for x, y, z in vertices], [], faces)
    geometry.update()
    obj = bpy.data.objects.new(name, geometry)
    collection.objects.link(obj)
    obj.data.materials.append(mat)
    return obj


def add_box(vertices, faces, x, z, bottom, height, width, depth, tx=1, tz=0):
    """Append a box along an XZ direction, keeping batches in a single mesh."""
    nx, nz = -tz, tx
    offset = len(vertices)
    for y in [bottom, bottom+height]:
        for dx, dz in [(-width/2,-depth/2), (width/2,-depth/2),
                       (width/2,depth/2), (-width/2,depth/2)]:
            vertices.append((x+tx*dx+nx*dz, y, z+tz*dx+nz*dz))
    faces += [tuple(offset+j for j in f) for f in
              [(0,1,2,3), (4,7,6,5), (0,4,5,1), (1,5,6,2), (2,6,7,3), (3,7,4,0)]]


field = data["terrain"]
cols, rows = field["columns"], field["rows"]
vertices = [(field["minX"] + c*field["cellSize"], field["heights"][r*cols+c] - 0.15,
             field["minZ"] + r*field["cellSize"]) for r in range(rows) for c in range(cols)]
faces = [(r*cols+c, (r+1)*cols+c, (r+1)*cols+c+1, r*cols+c+1)
         for r in range(rows-1) for c in range(cols-1)]
terrain = mesh("SPW MNT — 10m samples from 0.5m data", vertices, faces,
               material("Spa terrain", (1, 1, 1, 1)), geography)
image = bpy.data.images.load(str(root / "src/track/data/spa-ortho-2026.jpg"), check_existing=True)
image.pack()
nodes = terrain.data.materials[0].node_tree.nodes
tex = nodes.new("ShaderNodeTexImage")
tex.image = image
terrain.data.materials[0].node_tree.links.new(tex.outputs["Color"], nodes.get("Principled BSDF").inputs["Base Color"])
uv = terrain.data.uv_layers.new(name="SPW geographic imagery")
minx, minz, maxx, maxz = data["imagery"]["bounds"]
for face in terrain.data.polygons:
    for loop_i in face.loop_indices:
        x, y, z = vertices[terrain.data.loops[loop_i].vertex_index]
        uv.data[loop_i].uv = ((x-minx)/(maxx-minx), 1-(z-minz)/(maxz-minz))

road_points = data["points"]
road_vertices = []
for i, p in enumerate(road_points):
    prev, following = road_points[(i-1) % len(road_points)], road_points[(i+1) % len(road_points)]
    dx, dz = following[0]-prev[0], following[2]-prev[2]
    length = math.hypot(dx, dz)
    for side in [-1, 1]:
        road_vertices.append((p[0] - dz/length*6*side, p[1], p[2] + dx/length*6*side))
road_faces = [(2*i, 2*i+1, 2*((i+1) % len(road_points))+1, 2*((i+1) % len(road_points)))
              for i in range(len(road_points))]
mesh("Spa centerline ribbon — approximate 12m width", road_vertices, road_faces,
     material("Spa asphalt", (0.12, 0.13, 0.14, 1)), geography)


def ground(x, z):
    c = max(0, min(cols-1, (x-field["minX"])/field["cellSize"]))
    r = max(0, min(rows-1, (z-field["minZ"])/field["cellSize"]))
    ci, ri = min(cols-2, int(c)), min(rows-2, int(r))
    u, v = c-ci, r-ri
    heights = field["heights"]
    a = heights[ri*cols+ci]*(1-u) + heights[ri*cols+ci+1]*u
    b = heights[(ri+1)*cols+ci]*(1-u) + heights[(ri+1)*cols+ci+1]*u
    return a*(1-v) + b*v


wall_mat = material("Spa pit facade — concrete", (0.54, 0.56, 0.57, 1))
glass_mat = material("Spa pit facade — glazing", (0.1, 0.18, 0.23, 1), 0.3)
seat_mat = material("Raidillon terraces", (0.30, 0.35, 0.37, 1))
origin = data["coordinates"]
for landmark in landmarks["landmarks"]:
    footprint = [(762725+px-origin["originEasting"], origin["originNorthing"]-(627684-py))
                 for px, py in landmark["roofPixels"]]
    area = sum(a[0]*b[1]-b[0]*a[1] for a,b in zip(footprint, footprint[1:]+footprint[:1]))
    if area > 0:
        footprint.reverse()  # Upward roof normals and outward wall normals.
    center = [sum(v[j] for v in footprint)/len(footprint) for j in range(2)]
    base = ground(*center)
    top = base + landmark["height"]
    roof_mat = material(landmark["name"] + " roof", tuple(landmark["roofColor"]))
    vectors = [Vector((x, 0, z)) for x, z in footprint]
    triangles = tessellate_polygon([vectors])
    triangle_indices = [tuple(v if isinstance(v, int) else next(i for i, p in enumerate(vectors) if (v-p).length < 0.0001)
                              for v in triangle) for triangle in triangles]
    # Closed roof slab and walls follow the digitized polygon.
    roof = [(x, top, z) for x, z in footprint] + [(x, top-0.4, z) for x, z in footprint]
    n = len(footprint)
    roof_faces = triangle_indices + [tuple(i+n for i in reversed(t)) for t in triangle_indices]
    roof_faces += [(i, (i+1)%n, (i+1)%n+n, i+n) for i in range(n)]
    obj = mesh(landmark["name"] + " — roof", roof, roof_faces, roof_mat, asset_collection)
    obj["source"] = landmarks["sourceUrl"]
    obj["height_status"] = "estimated; not a survey"
    if landmark["kind"] == "pits":
        walls = [(x, ground(x,z)-0.4, z) for x,z in footprint] + [(x, top-0.4, z) for x,z in footprint]
        mesh("Pit building — walls", walls,
             [(i, (i+1)%n, (i+1)%n+n, i+n) for i in range(n)], wall_mat, asset_collection)
        # A continuous upper glazing band; facade detail is an estimate.
        band = [(x, top-3.5, z) for x,z in footprint] + [(x, top-0.8, z) for x,z in footprint]
        mesh("Pit building — upper glazing", band,
             [(i, (i+1)%n, (i+1)%n+n, i+n) for i in range(n)], glass_mat, asset_collection)
        garage_v, garage_f, trim_v, trim_f = [], [], [], []
        sill_v, sill_f = [], []
        for a,b in zip(footprint, footprint[1:]+footprint[:1]):
            length = math.dist(a,b)
            tx, tz = (b[0]-a[0])/length, (b[1]-a[1])/length
            nx, nz = -tz, tx
            if length < 60:
                continue
            bays = round(length/8)
            for bay in range(bays):
                fraction = (bay+0.5)/bays
                x, z = a[0]+(b[0]-a[0])*fraction, a[1]+(b[1]-a[1])*fraction
                floor = ground(x,z)
                add_box(garage_v, garage_f, x+nx*0.06, z+nz*0.06, floor+0.1,
                        3.6, length/bays-0.65, 0.12, tx, tz)
                # Slim piers, a shallow entrance canopy and upper window frames.
                add_box(trim_v, trim_f, x+nx*0.2, z+nz*0.2, floor+3.9,
                        0.15, length/bays, 1.35, tx, tz)
                for step in [-0.5, 0, 0.5]:
                    wx, wz = x+tx*step*length/bays, z+tz*step*length/bays
                    add_box(trim_v, trim_f, wx+nx*0.09, wz+nz*0.09, top-3.55,
                            2.8, 0.12, 0.18, tx, tz)
                add_box(trim_v, trim_f, x+nx*0.12, z+nz*0.12, top-2.15,
                        0.1, length/bays, 0.2, tx, tz)
                add_box(sill_v, sill_f, x+nx*0.18, z+nz*0.18, top-3.7,
                        0.22, length/bays, 0.35, tx, tz)
                # Garage-door slats remain visible without raster textures.
                for row in range(6):
                    add_box(trim_v, trim_f, x+nx*0.14, z+nz*0.14, floor+0.4+row*0.5,
                            0.035, length/bays-0.75, 0.025, tx, tz)
        mesh("Pit building — garage doors", garage_v, garage_f,
             material("Garage doors", (0.11,0.15,0.16,1), 0.6), asset_collection)
        mesh("Pit building — facade frames and canopies", trim_v, trim_f,
             material("Facade aluminium", (0.5,0.55,0.54,1), 0.5), asset_collection)
        mesh("Pit building — window sills", sill_v, sill_f,
             material("Window sills", (0.72,0.73,0.68,1)), asset_collection)
    else:
        # Roof support ribs and stepped seating between the two roof edges.
        half = n//2
        seating_vertices, seating_faces = [], []
        support_v, support_f, chair_v, chair_f = [], [], [], []
        for k in range(half-1):
            a, b = footprint[k], footprint[k+1]
            d, c = footprint[n-1-k], footprint[n-2-k]
            for edge_a, edge_b in [(a,b),(d,c)]:
                length = math.dist(edge_a, edge_b)
                tx, tz = (edge_b[0]-edge_a[0])/length, (edge_b[1]-edge_a[1])/length
                for column in range(math.ceil(length/14)+1):
                    f = column/math.ceil(length/14)
                    x, z = edge_a[0]+(edge_b[0]-edge_a[0])*f, edge_a[1]+(edge_b[1]-edge_a[1])*f
                    floor = ground(x,z)
                    add_box(support_v, support_f, x, z, floor, top-floor-0.4, 0.32, 0.32)
                add_box(support_v, support_f, (edge_a[0]+edge_b[0])/2, (edge_a[1]+edge_b[1])/2,
                        top-0.9, 0.4, length, 0.3, tx, tz)
            for row in range(8):
                fraction = row/8
                next_fraction = (row+1)/8
                outline = [tuple(a[j]+(d[j]-a[j])*fraction for j in range(2)),
                           tuple(b[j]+(c[j]-b[j])*fraction for j in range(2)),
                           tuple(b[j]+(c[j]-b[j])*next_fraction for j in range(2)),
                           tuple(a[j]+(d[j]-a[j])*next_fraction for j in range(2))]
                offset = len(seating_vertices)
                seating_vertices += [(x, base+1+row*0.8, z) for x,z in outline]
                seating_faces.append(tuple(offset+j for j in range(4)))
                # Vertical risers turn the original floating strips into steps.
                offset = len(seating_vertices)
                seating_vertices += [(outline[0][0],base+0.2+row*0.8,outline[0][1]),
                                     (outline[1][0],base+0.2+row*0.8,outline[1][1]),
                                     (outline[1][0],base+1+row*0.8,outline[1][1]),
                                     (outline[0][0],base+1+row*0.8,outline[0][1])]
                seating_faces.append(tuple(offset+j for j in range(4)))
                start = [(outline[0][j]+outline[3][j])/2 for j in range(2)]
                end = [(outline[1][j]+outline[2][j])/2 for j in range(2)]
                length = math.dist(start,end)
                tx, tz = (end[0]-start[0])/length, (end[1]-start[1])/length
                for chair in range(max(1, int(length/1.15))):
                    f = (chair+0.5)/max(1,int(length/1.15))
                    x, z = start[0]+(end[0]-start[0])*f, start[1]+(end[1]-start[1])*f
                    add_box(chair_v, chair_f, x, z, base+1+row*0.8, 0.42, 0.5, 0.48, tx, tz)
        mesh("Raidillon — seating tiers", seating_vertices, seating_faces, seat_mat, asset_collection)
        mesh("Raidillon — roof supports and beams", support_v, support_f,
             material("Grandstand steel", (0.55,0.58,0.57,1), 0.5), asset_collection)
        mesh("Raidillon — individual seats", chair_v, chair_f,
             material("Grandstand seats", (0.38,0.44,0.43,1), 0.8), asset_collection)

# Export only the landmark collection; terrain and gameplay road are built
# from the same baked data in Three.js, avoiding a duplicate GLB road.
try:
    with bpy.context.temp_override(scene=scene, view_layer=scene.view_layers[0]):
        for obj in asset_collection.objects:
            obj.select_set(True, view_layer=scene.view_layers[0])
        bpy.ops.export_scene.gltf(filepath=str(glb_path), export_format="GLB",
            use_selection=True, use_active_scene=True, export_yup=True)
finally:
    # The exporter can assign window.scene even inside a context override.
    bpy.context.window.scene = original_scene
bpy.data.libraries.write(str(blend_path), {scene}, path_remap="RELATIVE", fake_user=True, compress=True)
result = {"scene": scene.name, "objects": len(scene.objects), "blend": str(blend_path),
          "glb": str(glb_path), "glb_bytes": glb_path.stat().st_size,
          "original_scene": original_scene.name, "active_scene_unchanged": bpy.context.scene == original_scene}
