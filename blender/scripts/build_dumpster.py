"""
What The Bin?! — Blender 5.3.1 Procedural Player Dumpster Builder
Generates a clean, game-ready, stylized-realistic 4-wheeled municipal dumpster
with proper pivot points, PBR materials, UV maps, and exact node hierarchy:

DumpsterRoot
  Body
  LidPivot
    Lid
  Wheel_FL
  Wheel_FR
  Wheel_RL
  Wheel_RR
  EffectsRoot
  ItemSocket
  CameraTarget

World units: meters (1 BU = 1m).
Blender +Y = Front (exports to Three.js -Z with glTF Y-up).
Ground contact at Z = 0.0.
"""

import bpy
import bmesh
import math
import os
from mathutils import Vector, Matrix

PROJECT_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
WORKING_BLEND = os.path.join(PROJECT_ROOT, "blender", "working", "dumpster_working.blend")
EXPORT_GLB_PUBLIC = os.path.join(PROJECT_ROOT, "public", "assets", "models", "player", "dumpster.glb")
EXPORT_GLB_BACKUP = os.path.join(PROJECT_ROOT, "blender", "exports", "dumpster.glb")

os.makedirs(os.path.dirname(WORKING_BLEND), exist_ok=True)
os.makedirs(os.path.dirname(EXPORT_GLB_PUBLIC), exist_ok=True)
os.makedirs(os.path.dirname(EXPORT_GLB_BACKUP), exist_ok=True)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.unit_settings.system = "METRIC"
    bpy.context.scene.unit_settings.scale_length = 1.0


def make_pbr_mat(name, base_color, metallic=0.2, roughness=0.45, emission=None, emission_strength=0.0):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*base_color, 1.0)
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    if emission is not None and emission_strength > 0.0:
        if "Emission Color" in bsdf.inputs:
            bsdf.inputs["Emission Color"].default_value = (*emission, 1.0)
            bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


def add_box(bm, center, size, mat_index=0, bevel=0.0):
    mat = Matrix.Translation(Vector(center)) @ Matrix.Diagonal((size[0], size[1], size[2], 1.0))
    ret = bmesh.ops.create_cube(bm, size=1.0, matrix=mat)
    verts = ret["verts"]
    faces = list({f for v in verts for f in v.link_faces})
    for f in faces:
        f.material_index = mat_index
    if bevel > 0.0:
        edges = list({e for f in faces for e in f.edges})
        bmesh.ops.bevel(bm, geom=edges, offset=bevel, segments=2, affect="EDGES", clamp_overlap=True)
    return verts


def add_cylinder(bm, center, radius, depth, segments=16, axis="X", mat_index=0):
    if axis == "X":
        rot = Matrix.Rotation(math.pi / 2.0, 4, "Y")
    elif axis == "Y":
        rot = Matrix.Rotation(math.pi / 2.0, 4, "X")
    else:
        rot = Matrix.Identity(4)
    mat = Matrix.Translation(Vector(center)) @ rot
    ret = bmesh.ops.create_cone(
        bm,
        cap_ends=True,
        cap_tris=False,
        segments=segments,
        radius1=radius,
        radius2=radius,
        depth=depth,
        matrix=mat,
    )
    verts = ret["verts"]
    for v in verts:
        for f in v.link_faces:
            f.material_index = mat_index
            f.smooth = True
    return verts


def finalize_mesh_obj(name, bm, materials, parent=None, location=(0.0, 0.0, 0.0)):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()

    for m in materials:
        mesh.materials.append(m)

    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.location = Vector(location)
    if parent is not None:
        obj.parent = parent

    # Generate clean box-projected UVs
    uv_layer = mesh.uv_layers.new(name="UVMap")
    mesh.uv_layers.active = uv_layer
    for poly in mesh.polygons:
        n = poly.normal
        ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
        for li in poly.loop_indices:
            co = mesh.vertices[mesh.loops[li].vertex_index].co
            if az >= ax and az >= ay:
                uv_layer.data[li].uv = (co.x * 0.5 + 0.5, co.y * 0.5 + 0.5)
            elif ax >= ay and ax >= az:
                uv_layer.data[li].uv = (co.y * 0.5 + 0.5, co.z * 0.5 + 0.5)
            else:
                uv_layer.data[li].uv = (co.x * 0.5 + 0.5, co.z * 0.5 + 0.5)

    mesh.update()
    return obj


def make_empty(name, parent=None, location=(0.0, 0.0, 0.0)):
    emp = bpy.data.objects.new(name, None)
    emp.empty_display_type = "PLAIN_AXES"
    emp.empty_display_size = 0.25
    bpy.context.collection.objects.link(emp)
    emp.location = Vector(location)
    if parent is not None:
        emp.parent = parent
    return emp


def build_dumpster():
    clear_scene()

    # Shared PBR Materials
    mat_body = make_pbr_mat("Dumpster_Paint", (0.11, 0.37, 0.21), metallic=0.32, roughness=0.44)
    mat_body_dark = make_pbr_mat("Dumpster_Interior", (0.045, 0.06, 0.055), metallic=0.25, roughness=0.72)
    mat_steel = make_pbr_mat("Dumpster_Steel", (0.28, 0.30, 0.32), metallic=0.82, roughness=0.35)
    mat_lid = make_pbr_mat("Dumpster_Lid", (0.07, 0.08, 0.09), metallic=0.10, roughness=0.52)
    mat_rubber = make_pbr_mat("Dumpster_Rubber", (0.05, 0.05, 0.055), metallic=0.05, roughness=0.82)
    mat_hazard = make_pbr_mat("Dumpster_Hazard", (0.95, 0.62, 0.08), metallic=0.15, roughness=0.38)
    mat_mutant = make_pbr_mat(
        "Dumpster_MutantGlow",
        (0.55, 0.98, 0.16),
        metallic=0.05,
        roughness=0.20,
        emission=(0.77, 1.0, 0.24),
        emission_strength=2.6,
    )
    mat_eye_white = make_pbr_mat(
        "Dumpster_AccentBadge",
        (0.92, 0.94, 0.92),
        metallic=0.1,
        roughness=0.35,
    )

    body_mats = [mat_body, mat_body_dark, mat_steel, mat_hazard, mat_mutant, mat_eye_white]
    lid_mats = [mat_lid, mat_steel, mat_mutant]
    wheel_mats = [mat_rubber, mat_steel]

    # Root empty at ground center
    root = make_empty("DumpsterRoot", location=(0.0, 0.0, 0.0))

    # ---------------------------------------------------------
    # 1. BODY (hollow-top tapered municipal dumpster tub)
    # Height spans Z = 0.22 (above caster plates) to Z = 1.12 (rim)
    # Front is +Y (y = +0.46), Back is -Y (y = -0.46)
    # Width is X in [-0.60, +0.60]
    # ---------------------------------------------------------
    bm = bmesh.new()

    # Floor slab
    add_box(bm, (0.0, 0.0, 0.25), (1.16, 0.88, 0.07), mat_index=0, bevel=0.01)
    # Dark interior floor
    add_box(bm, (0.0, 0.0, 0.295), (1.06, 0.78, 0.025), mat_index=1)

    # Outer walls (4 walls forming hollow cavity!)
    # Front wall (+Y, slightly lower front lip for authentic dumpster silhouette)
    add_box(bm, (0.0, 0.435, 0.66), (1.20, 0.06, 0.82), mat_index=0, bevel=0.01)
    # Back wall (-Y, taller up to hinge at z=1.12)
    add_box(bm, (0.0, -0.435, 0.695), (1.20, 0.06, 0.89), mat_index=0, bevel=0.01)
    # Left wall (-X)
    add_box(bm, (-0.57, 0.0, 0.68), (0.06, 0.90, 0.86), mat_index=0, bevel=0.01)
    # Right wall (+X)
    add_box(bm, (0.57, 0.0, 0.68), (0.06, 0.90, 0.86), mat_index=0, bevel=0.01)

    # Interior dark lining panels
    add_box(bm, (0.0, 0.40, 0.66), (1.08, 0.015, 0.74), mat_index=1)
    add_box(bm, (0.0, -0.40, 0.68), (1.08, 0.015, 0.80), mat_index=1)
    add_box(bm, (-0.535, 0.0, 0.67), (0.015, 0.80, 0.76), mat_index=1)
    add_box(bm, (0.535, 0.0, 0.67), (0.015, 0.80, 0.76), mat_index=1)

    # Top rolled steel rim collar
    add_box(bm, (0.0, 0.455, 1.075), (1.26, 0.085, 0.055), mat_index=0, bevel=0.012)
    add_box(bm, (0.0, -0.455, 1.135), (1.26, 0.085, 0.055), mat_index=0, bevel=0.012)
    add_box(bm, (-0.595, 0.0, 1.105), (0.085, 0.95, 0.055), mat_index=0, bevel=0.012)
    add_box(bm, (0.595, 0.0, 1.105), (0.085, 0.95, 0.055), mat_index=0, bevel=0.012)

    # Vertical structural reinforcement ribs on front and back
    for rx in (-0.42, -0.14, 0.14, 0.42):
        add_box(bm, (rx, 0.47, 0.66), (0.055, 0.03, 0.74), mat_index=0, bevel=0.008)
        add_box(bm, (rx, -0.47, 0.69), (0.055, 0.03, 0.78), mat_index=0, bevel=0.008)

    # Side forklift / truck-lift pockets (iconic dumpster detail!)
    for sx in (-0.635, 0.635):
        add_box(bm, (sx, 0.0, 0.64), (0.085, 0.56, 0.14), mat_index=2, bevel=0.01)
        # Side bumper bar
        add_box(bm, (sx * 0.96, 0.0, 0.34), (0.04, 0.84, 0.06), mat_index=2, bevel=0.008)
        # Grab handles near top corners
        add_cylinder(bm, (sx * 1.01, 0.32, 0.96), 0.018, 0.14, segments=10, axis="Y", mat_index=2)
        add_cylinder(bm, (sx * 1.01, -0.32, 0.96), 0.018, 0.14, segments=10, axis="Y", mat_index=2)

    # Front reflective hazard chevron strip & bin number badge ("047")
    for hx in (-0.46, 0.46):
        add_box(bm, (hx, 0.482, 0.92), (0.16, 0.012, 0.055), mat_index=3)
    add_box(bm, (0.0, 0.482, 0.88), (0.38, 0.012, 0.15), mat_index=5, bevel=0.004)
    # Subtle glowing mutant chemical drip / ooze streak from the lid seam!
    add_box(bm, (0.28, 0.484, 0.96), (0.055, 0.014, 0.16), mat_index=4, bevel=0.005)
    add_box(bm, (0.24, 0.484, 0.99), (0.035, 0.014, 0.09), mat_index=4, bevel=0.004)
    add_box(bm, (-0.31, 0.484, 0.98), (0.04, 0.014, 0.11), mat_index=4, bevel=0.004)
    # Glowing puddle inside the dumpster floor (Experiment 047!)
    add_cylinder(bm, (0.08, 0.04, 0.312), 0.24, 0.012, segments=16, axis="Z", mat_index=4)

    # Rear steel hinge brackets on the body
    for hx in (-0.36, 0.36):
        add_box(bm, (hx, -0.49, 1.13), (0.09, 0.06, 0.07), mat_index=2, bevel=0.006)
    add_cylinder(bm, (0.0, -0.49, 1.14), 0.02, 0.92, segments=12, axis="X", mat_index=2)

    # Caster mounting plates under floor
    for cx in (-0.46, 0.46):
        for cy in (-0.33, 0.33):
            add_box(bm, (cx, cy, 0.205), (0.14, 0.14, 0.025), mat_index=2)

    finalize_mesh_obj("Body", bm, body_mats, parent=root)

    # ---------------------------------------------------------
    # 2. LID PIVOT & HINGED LID
    # Pivot sits cleanly at rear hinge axle: (0, -0.47, 1.14)
    # Local lid extends from y = 0.0 (hinge) to y = +0.97 (front lip)
    # ---------------------------------------------------------
    lid_pivot = make_empty("LidPivot", parent=root, location=(0.0, -0.47, 1.14))

    bm_lid = bmesh.new()
    # Main slightly-sloped domed lid slab
    add_box(bm_lid, (0.0, 0.475, 0.035), (1.28, 0.98, 0.055), mat_index=0, bevel=0.015)
    # Raised domed top panel
    add_box(bm_lid, (0.0, 0.475, 0.072), (1.14, 0.82, 0.04), mat_index=0, bevel=0.015)
    # Molded structural ridges across top of lid
    for lx in (-0.38, -0.13, 0.13, 0.38):
        add_box(bm_lid, (lx, 0.475, 0.095), (0.07, 0.72, 0.022), mat_index=0, bevel=0.006)
    # Front overhang grab lip (for comedic mouth-chomping look!)
    add_box(bm_lid, (0.0, 0.965, 0.005), (1.26, 0.055, 0.085), mat_index=0, bevel=0.012)
    # Front steel handle bar
    add_box(bm_lid, (0.0, 0.995, 0.015), (0.34, 0.03, 0.025), mat_index=1, bevel=0.005)
    # Rear hinge straps
    for hx in (-0.36, 0.36):
        add_box(bm_lid, (hx, 0.04, 0.02), (0.07, 0.12, 0.045), mat_index=1, bevel=0.005)
    # Mutant chemical splash spot on lid corner
    add_cylinder(bm_lid, (0.28, 0.74, 0.096), 0.085, 0.01, segments=12, axis="Z", mat_index=2)

    finalize_mesh_obj("Lid", bm_lid, lid_mats, parent=lid_pivot, location=(0.0, 0.0, 0.0))

    # ---------------------------------------------------------
    # 3. FOUR CASTER WHEELS (centered at wheel axle for crisp rotation!)
    # Wheel radius = 0.11m -> center at Z = 0.11m touches Z = 0.0 ground
    # ---------------------------------------------------------
    wheel_specs = [
        ("Wheel_FL", (-0.46, 0.33, 0.11)),
        ("Wheel_FR", (0.46, 0.33, 0.11)),
        ("Wheel_RL", (-0.46, -0.33, 0.11)),
        ("Wheel_RR", (0.46, -0.33, 0.11)),
    ]
    for wname, wloc in wheel_specs:
        bm_w = bmesh.new()
        # Rubber tire cylinder (axis along X so rotating local X rolls forward/back!)
        add_cylinder(bm_w, (0.0, 0.0, 0.0), 0.11, 0.068, segments=20, axis="X", mat_index=0)
        # Inner steel rim
        add_cylinder(bm_w, (0.0, 0.0, 0.0), 0.062, 0.074, segments=16, axis="X", mat_index=1)
        # Axle nut caps
        add_cylinder(bm_w, (0.0, 0.0, 0.0), 0.024, 0.092, segments=10, axis="X", mat_index=1)
        # Tread lugs (so wheel spin is unmistakably visible when driving!)
        for k in range(6):
            ang = k * (math.pi / 3.0)
            ty = math.cos(ang) * 0.106
            tz = math.sin(ang) * 0.106
            add_box(bm_w, (0.0, ty, tz), (0.066, 0.018, 0.018), mat_index=1)
        finalize_mesh_obj(wname, bm_w, wheel_mats, parent=root, location=wloc)

    # ---------------------------------------------------------
    # 4. GAMEPLAY SOCKETS
    # ---------------------------------------------------------
    make_empty("EffectsRoot", parent=root, location=(0.0, 0.0, 0.55))
    make_empty("ItemSocket", parent=root, location=(0.0, 0.05, 0.92))
    make_empty("CameraTarget", parent=root, location=(0.0, 0.0, 0.88))

    # Save working .blend file
    bpy.ops.wm.save_as_mainfile(filepath=WORKING_BLEND)

    # Select hierarchy & export clean GLB
    bpy.ops.object.select_all(action="SELECT")
    for out_path in (EXPORT_GLB_PUBLIC, EXPORT_GLB_BACKUP):
        bpy.ops.export_scene.gltf(
            filepath=out_path,
            export_format="GLB",
            use_selection=True,
            export_yup=True,
            export_apply=False,
            export_materials="EXPORT",
            export_normals=True,
            export_texcoords=True,
        )

    # Print summary stats
    total_verts = sum(len(o.data.vertices) for o in bpy.data.objects if o.type == "MESH")
    total_polys = sum(len(o.data.polygons) for o in bpy.data.objects if o.type == "MESH")
    print(f"[build_dumpster] Exported {EXPORT_GLB_PUBLIC}")
    print(f"[build_dumpster] Objects: {[o.name for o in bpy.data.objects]}")
    print(f"[build_dumpster] Total Vertices: {total_verts}, Polygons: {total_polys}")


if __name__ == "__main__":
    build_dumpster()
