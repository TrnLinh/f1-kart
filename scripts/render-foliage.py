"""Run on the separate CC0 model file, see README. No changes to the source file."""
from pathlib import Path
import bpy
from mathutils import Vector

output = Path(__file__).resolve().parents[1] / "public" / "race"
scene = bpy.data.scenes.new("Parkland foliage")
fir = Path(bpy.data.filepath).stem == "fir"
tree = bpy.data.objects["fir_sapling_medium_a_LOD0" if fir else "tree_small_02_LOD0"]
scene.collection.objects.link(tree)
scene.render.engine = "CYCLES"
scene.cycles.samples = 24
scene.cycles.max_bounces = 3
scene.cycles.transparent_max_bounces = 32
scene.cycles.use_denoising = True
scene.render.resolution_x = scene.render.resolution_y = 768
scene.render.resolution_percentage = 100
scene.render.film_transparent = True
scene.render.image_settings.file_format = "WEBP"
scene.render.image_settings.color_mode = "RGBA"
scene.render.image_settings.quality = 90
scene.render.filepath = str(output / ("fir.webp" if fir else "broadleaf.webp"))
scene.world = bpy.data.worlds.new("Sky fill")
scene.world.color = (.68, .73, .86)
scene.view_settings.view_transform = "AgX"
sun = bpy.data.lights.new("Afternoon sun", "SUN")
sun.energy = 7
sun_object = bpy.data.objects.new("Sun", sun)
sun_object.rotation_euler = (.24, -.57, .8)
scene.collection.objects.link(sun_object)
camera = bpy.data.cameras.new("Orthographic")
camera.type = "ORTHO"
camera.ortho_scale = 9.5 if fir else 5.74
scene.camera = bpy.data.objects.new("Forest", camera)
scene.collection.objects.link(scene.camera)
centre = 4.37 if fir else 2.24
scene.camera.location = (11, -4.5, centre)
scene.camera.rotation_euler = (Vector((0, 0, centre))-scene.camera.location).to_track_quat("-Z", "Y").to_euler()
bpy.ops.render.render(write_still=True, scene=scene.name)
