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
sc.render.film_transparent = True; sc.render.resolution_x = sc.render.resolution_y = 1500
sc.render.image_settings.file_format = "PNG"; sc.render.image_settings.color_mode = "RGBA"
sc.view_settings.view_transform = "Standard"; sc.view_settings.look = "None"
def lin(h):
    h = h.lstrip("#"); c = [int(h[i:i+2], 16) / 255 for i in (0, 2, 4)]
    return [x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c] + [1]
def mat(name, hexc, rough=.82, bump=.0):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = lin(hexc); b.inputs["Roughness"].default_value = rough
    if bump:
        n = nt.nodes.new("ShaderNodeTexNoise"); n.inputs["Scale"].default_value = 260; n.inputs["Detail"].default_value = 6
        bp = nt.nodes.new("ShaderNodeBump"); bp.inputs["Strength"].default_value = bump; bp.inputs["Distance"].default_value = .004
        nt.links.new(n.outputs["Fac"], bp.inputs["Height"]); nt.links.new(bp.outputs["Normal"], b.inputs["Normal"])
    return m
def lathe(name, prof, m):
    me = bpy.data.meshes.new(name); me.from_pydata([(r, 0, z) for r, z in prof], [(i, i + 1) for i in range(len(prof) - 1)], [])
    o = bpy.data.objects.new(name, me); sc.collection.objects.link(o)
    s = o.modifiers.new("s", "SCREW"); s.steps = s.render_steps = 200; s.use_merge_vertices = True; s.use_smooth_shade = True; s.axis = "Z"
    o.data.materials.append(m); return o
RUST, CREAM = mat("rust", "#A5452F", .8, .25), mat("cream", "#F6F1E6", .55)
# saucer: rust body, cream well
lathe("saucer", [(0, .0), (.62, .0), (.9, .05), (.985, .085), (1.0, .1), (.985, .112), (.80, .075), (.78, .07), (0, .07)], RUST)
lathe("well", [(0, .072), (.775, .072), (.80, .0765)], CREAM)
# cup: rust shell with lip, cream bowl
R, H, D = .545, .56, .40
lathe("shell", [(0, .072), (.26, .072), (.30, .10)] + [(.30 + (R - .30) * math.sin(t * math.pi / 2 / 12) ** .8, .10 + (H - .10) * (t / 12) ** 1.35) for t in range(1, 13)] + [(R - .008, H + .006), (R - .028, H)], RUST)
lathe("bowl", [((R - .028) * math.cos(t * math.pi / 2 / 24), H - D * math.sin(t * math.pi / 2 / 24)) for t in range(25)], CREAM)
bpy.ops.mesh.primitive_torus_add(major_radius=.15, minor_radius=.047, major_segments=96, minor_segments=32)
h = bpy.context.object; a = math.radians(-32); h.rotation_euler = (math.pi / 2, 0, a); h.location = ((R + .135) * math.cos(a), (R + .135) * math.sin(a), .36); h.data.materials.append(RUST)
bpy.ops.object.shade_smooth()
# the seven: one on top in the middle, six round it
HEX = ["#A5452F", "#A7A8AA", "#757C53", "#2D2C70", "#9AA4AD", "#23556E", "#9D9276"]
r, d, z = .168, .322, .385; balls = []
for i, hx in enumerate(HEX):
    if i == 0: loc = (0, 0, z + math.sqrt((2 * r) ** 2 - d * d) + .01)
    else:
        an = math.radians((i - 1) * 60 - 90); loc = (d * math.cos(an), -d * math.sin(an), z)
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r, segments=96, ring_count=48, location=loc); bpy.ops.object.shade_smooth()
    o = bpy.context.object; o.data.materials.append(mat("b%d" % i, hx, .9, .35)); balls.append(o)
    print("BALL", i, round(loc[0], 4), round(loc[1], 4))
bpy.ops.mesh.primitive_plane_add(size=12, location=(0, 0, 0)); bpy.context.object.is_shadow_catcher = True
w = bpy.data.worlds.new("w"); sc.world = w; w.use_nodes = True; bg = w.node_tree.nodes["Background"]; bg.inputs[0].default_value = (1, .97, .93, 1); bg.inputs[1].default_value = .56
ld = bpy.data.lights.new("key", "AREA"); ld.energy = 215; ld.size = 3.2; lo = bpy.data.objects.new("key", ld); sc.collection.objects.link(lo); lo.location = (-2.6, 2.8, 5.2)
lo.rotation_euler = (math.radians(-26), math.radians(-24), 0)
cd = bpy.data.cameras.new("c"); cd.type = "ORTHO"; cd.ortho_scale = 2.78; co = bpy.data.objects.new("c", cd); sc.collection.objects.link(co); co.location = (.05, -.05, 6); sc.camera = co
print("CAM", cd.ortho_scale, co.location[:2])
sc.render.filepath = S + "/seven.png"; bpy.ops.render.render(write_still=True)
for b in balls: b.hide_render = True
sc.render.filepath = S + "/empty.png"; bpy.ops.render.render(write_still=True)
