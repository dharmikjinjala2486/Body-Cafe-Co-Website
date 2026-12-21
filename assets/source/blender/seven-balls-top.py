import bpy, math, sys
S = sys.argv[sys.argv.index("--") + 1]
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.engine = "CYCLES"; sc.cycles.samples = 128; sc.cycles.use_denoising = True
try:
    p = bpy.context.preferences.addons["cycles"].preferences; p.compute_device_type = "METAL"; p.get_devices()
    for d in p.devices: d.use = True
    sc.cycles.device = "GPU"
except Exception as e: print("cpu", e)
sc.render.film_transparent = True; sc.render.resolution_x = 2100; sc.render.resolution_y = 300
sc.render.image_settings.file_format = "PNG"; sc.render.image_settings.color_mode = "RGBA"
sc.view_settings.view_transform = "Standard"; sc.view_settings.look = "None"
def lin(h):
    h = h.lstrip("#"); c = [int(h[i:i+2], 16) / 255 for i in (0, 2, 4)]
    return [x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c] + [1]
HEX = ["#A5452F", "#A7A8AA", "#757C53", "#2D2C70", "#9AA4AD", "#23556E", "#9D9276"]
for i, hx in enumerate(HEX):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=.2, segments=96, ring_count=48, location=(i * .5, 0, 0)); bpy.ops.object.shade_smooth()
    m = bpy.data.materials.new("b%d" % i); m.use_nodes = True; nt = m.node_tree; b = nt.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = lin(hx); b.inputs["Roughness"].default_value = .9
    n = nt.nodes.new("ShaderNodeTexNoise"); n.inputs["Scale"].default_value = 260; n.inputs["Detail"].default_value = 6
    bp = nt.nodes.new("ShaderNodeBump"); bp.inputs["Strength"].default_value = .35; bp.inputs["Distance"].default_value = .004
    nt.links.new(n.outputs["Fac"], bp.inputs["Height"]); nt.links.new(bp.outputs["Normal"], b.inputs["Normal"])
    bpy.context.object.data.materials.append(m)
w = bpy.data.worlds.new("w"); sc.world = w; w.use_nodes = True; bg = w.node_tree.nodes["Background"]; bg.inputs[0].default_value = (1, .97, .93, 1); bg.inputs[1].default_value = .5
ld = bpy.data.lights.new("key", "AREA"); ld.energy = 330; ld.size = 6; lo = bpy.data.objects.new("key", ld); sc.collection.objects.link(lo); lo.location = (-1.1, 2.8, 5.2)
lo.rotation_euler = (math.radians(-26), math.radians(-24), 0)
cd = bpy.data.cameras.new("c"); cd.type = "ORTHO"; cd.ortho_scale = 3.5; co = bpy.data.objects.new("c", cd); sc.collection.objects.link(co); co.location = (1.5, 0, 6); sc.camera = co
sc.render.filepath = S + "/balls.png"; bpy.ops.render.render(write_still=True)
