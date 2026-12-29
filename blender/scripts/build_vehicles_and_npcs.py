"""
What The Bin?! — Blender 5.3.1 Realistic Vehicles & Urban Foliage Builder
Generates high-craft sculpted GLB vehicles (Baku TX4 Purple Taxi, Modern City Sedan,
Municipal Delivery Van) with separate spinning wheel nodes, sculpted hoods, cabins,
bumpers, grilles, side mirrors, headlights, taillights, and detailed layered urban trees.
"""

import bpy
import bmesh
import math
import os
from mathutils import Vector, Matrix

PROJECT_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
PUBLIC_MODELS = os.path.join(PROJECT_ROOT, "public", "assets", "models")

for sub in ("vehicles", "environment"):
    os.makedirs(os.path.join(PUBLIC_MODELS, sub), exist_ok=True)


def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.unit_settings.system = "METRIC"


def make_mat(name, color, metallic=0.1, roughness=0.5, emission=None, emission_strength=0.0):
    m = bpy.data.materials.new(name=name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    if emission is not None and emission_strength > 0.0 and "Emission Color" in bsdf.inputs:
        bsdf.inputs["Emission Color"].default_value = (*emission, 1.0)
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    return m


def add_box(bm, center, size, mat_idx=0, bevel=0.0, taper_top=1.0, taper_y_top=1.0):
    ret = bmesh.ops.create_cube(bm, size=1.0)
    verts = ret["verts"]
    for v in verts:
        if v.co.z > 0:
            v.co.x *= taper_top
            v.co.y *= taper_y_top
        v.co.x = v.co.x * size[0] + center[0]
        v.co.y = v.co.y * size[1] + center[1]
        v.co.z = v.co.z * size[2] + center[2]
    faces = list({f for v in verts for f in v.link_faces})
    for f in faces:
        f.material_index = mat_idx
    if bevel > 0:
        edges = list({e for f in faces for e in f.edges})
        bmesh.ops.bevel(bm, geom=edges, offset=bevel, segments=2, affect="EDGES", clamp_overlap=True)
    return verts


def add_cyl(bm, center, r1, r2, depth, segs=18, axis="Z", mat_idx=0):
    if axis == "X":
        rot = Matrix.Rotation(math.pi / 2.0, 4, "Y")
    elif axis == "Y":
        rot = Matrix.Rotation(math.pi / 2.0, 4, "X")
    else:
        rot = Matrix.Identity(4)
    mat = Matrix.Translation(Vector(center)) @ rot
    ret = bmesh.ops.create_cone(
        bm, cap_ends=True, cap_tris=False, segments=segs, radius1=r1, radius2=r2, depth=depth, matrix=mat
    )
    for v in ret["verts"]:
        for f in v.link_faces:
            f.material_index = mat_idx
            f.smooth = True


def finalize_obj(name, bm, mats, parent=None, location=(0, 0, 0)):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    for m in mats:
        mesh.materials.append(m)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.location = Vector(location)
    if parent is not None:
        obj.parent = parent
    return obj


def build_wheel_obj(name, parent, loc, radius, width, m_tire, m_alloy, m_brake):
    bm = bmesh.new()
    # Tire
    add_cyl(bm, (0, 0, 0), radius, radius, width, segs=22, axis="X", mat_idx=0)
    # Recessed alloy rim
    add_cyl(bm, (0, 0, 0), radius * 0.64, radius * 0.64, width * 1.03, segs=18, axis="X", mat_idx=1)
    # Center hub cap
    add_cyl(bm, (0, 0, 0), radius * 0.22, radius * 0.22, width * 1.08, segs=12, axis="X", mat_idx=2)
    # 5 alloy spokes
    for k in range(5):
        a = k * (2 * math.pi / 5)
        sy = math.cos(a) * radius * 0.36
        sz = math.sin(a) * radius * 0.36
        add_box(bm, (0, sy, sz), (width * 1.05, radius * 0.14, radius * 0.38), mat_idx=1)
    return finalize_obj(name, bm, [m_tire, m_alloy, m_brake], parent=parent, location=loc)


def export_all(rel_path):
    bpy.ops.object.select_all(action="SELECT")
    out = os.path.join(PUBLIC_MODELS, rel_path)
    bpy.ops.export_scene.gltf(
        filepath=out,
        export_format="GLB",
        use_selection=True,
        export_yup=True,
        export_materials="EXPORT",
        export_normals=True,
    )
    polys = sum(len(o.data.polygons) for o in bpy.data.objects if o.type == "MESH")
    print(f"[realistic_assets] Exported {rel_path} ({polys} polys)")


def build_sedan(rel_path, paint_color, is_baku_taxi=False):
    reset_scene()
    m_paint = make_mat("Car_Paint", paint_color, metallic=0.62, roughness=0.22)
    m_glass = make_mat("Car_Glass", (0.08, 0.14, 0.20), metallic=0.88, roughness=0.08)
    m_trim = make_mat("Car_Trim", (0.09, 0.10, 0.11), metallic=0.25, roughness=0.58)
    m_chrome = make_mat("Car_Chrome", (0.82, 0.85, 0.88), metallic=0.95, roughness=0.14)
    m_head = make_mat("Car_Headlight", (1.0, 0.98, 0.90), metallic=0.0, roughness=0.1, emission=(1.0, 0.96, 0.84), emission_strength=3.6)
    m_tail = make_mat("Car_Taillight", (0.95, 0.10, 0.12), metallic=0.0, roughness=0.15, emission=(1.0, 0.12, 0.12), emission_strength=2.8)
    m_taxi = make_mat("Car_TaxiSign", (1.0, 0.82, 0.08), metallic=0.1, roughness=0.25, emission=(1.0, 0.78, 0.05), emission_strength=2.2)
    m_tire = make_mat("Car_Tire", (0.06, 0.06, 0.065), metallic=0.04, roughness=0.86)
    m_alloy = make_mat("Car_Alloy", (0.76, 0.79, 0.83), metallic=0.9, roughness=0.22)

    mats = [m_paint, m_glass, m_trim, m_chrome, m_head, m_tail, m_taxi]

    root = bpy.data.objects.new("VehicleRoot", None)
    bpy.context.collection.objects.link(root)

    bm = bmesh.new()
    # Front faces +Y in Blender -> -Z in Three.js
    # Lower chassis skirt
    add_box(bm, (0, 0.0, 0.42), (1.84, 4.22, 0.28), mat_idx=2, bevel=0.04)
    # Main sculpted body beltline
    add_box(bm, (0, 0.0, 0.72), (1.88, 4.30, 0.48), mat_idx=0, bevel=0.09, taper_top=0.95, taper_y_top=0.97)
    # Tapered front hood
    hood_h = 0.24 if is_baku_taxi else 0.16
    add_box(bm, (0, 1.42, 0.96), (1.68, 1.32, hood_h), mat_idx=0, bevel=0.06, taper_top=0.88, taper_y_top=0.86)
    # Rear trunk deck
    add_box(bm, (0, -1.56, 0.96), (1.72, 1.05, 0.18), mat_idx=0, bevel=0.06, taper_top=0.90, taper_y_top=0.88)

    # Greenhouse / Cabin (taller & boxy-classic for Baku TX4 taxi, sleek for modern sedan!)
    cab_h = 0.72 if is_baku_taxi else 0.56
    cab_z = 0.96 + cab_h * 0.5
    cab_len = 2.25 if is_baku_taxi else 2.15
    taper_y = 0.80 if is_baku_taxi else 0.68
    add_box(bm, (0, -0.10, cab_z), (1.62, cab_len, cab_h), mat_idx=0, bevel=0.07, taper_top=0.84, taper_y_top=taper_y)

    # Recessed Windshield & Rear glass + Side windows (slightly proud dark glass volume)
    add_box(bm, (0, -0.10, cab_z - 0.02), (1.65, cab_len * 0.84, cab_h * 0.72), mat_idx=1, bevel=0.03, taper_top=0.86, taper_y_top=0.82)
    add_box(bm, (0, -0.10, cab_z - 0.02), (1.42, cab_len * 1.01, cab_h * 0.72), mat_idx=1, bevel=0.03, taper_top=0.84, taper_y_top=taper_y)

    # Front chrome radiator grille
    add_box(bm, (0, 2.16, 0.68), (0.86, 0.08, 0.30), mat_idx=3, bevel=0.015)
    add_box(bm, (0, 2.19, 0.68), (0.76, 0.04, 0.22), mat_idx=2)
    # Front & rear bumpers
    add_box(bm, (0, 2.18, 0.42), (1.88, 0.16, 0.20), mat_idx=2, bevel=0.03)
    add_box(bm, (0, -2.18, 0.44), (1.88, 0.16, 0.22), mat_idx=2, bevel=0.03)
    # License plates
    add_box(bm, (0, 2.24, 0.44), (0.48, 0.03, 0.12), mat_idx=3)
    add_box(bm, (0, -2.24, 0.64), (0.48, 0.03, 0.12), mat_idx=3)

    # Headlights & Taillights
    for sx in (-0.66, 0.66):
        if is_baku_taxi:
            add_cyl(bm, (sx, 2.15, 0.74), 0.12, 0.12, 0.08, segs=14, axis="Y", mat_idx=4)
        else:
            add_box(bm, (sx, 2.14, 0.74), (0.34, 0.10, 0.15), mat_idx=4, bevel=0.02)
        add_box(bm, (sx, -2.15, 0.78), (0.38, 0.09, 0.16), mat_idx=5, bevel=0.02)
        # Side mirrors
        add_box(bm, (sx * 1.48, 0.66, 1.06), (0.18, 0.12, 0.11), mat_idx=0, bevel=0.02)
        # Wheel well flares
        for wy in (1.32, -1.32):
            add_box(bm, (sx * 1.40, wy, 0.48), (0.10, 0.80, 0.26), mat_idx=2, bevel=0.02)

    # Iconic Baku Taxi roof beacon
    if is_baku_taxi:
        add_box(bm, (0, 0.42, cab_z + cab_h * 0.5 + 0.09), (0.58, 0.22, 0.16), mat_idx=6, bevel=0.03)

    finalize_obj("CarBody", bm, mats, parent=root)

    # 4 Spinning Wheel Objects
    wheel_coords = [
        ("Wheel_FL", (-0.90, 1.32, 0.34)),
        ("Wheel_FR", (0.90, 1.32, 0.34)),
        ("Wheel_RL", (-0.90, -1.32, 0.34)),
        ("Wheel_RR", (0.90, -1.32, 0.34)),
    ]
    for wname, wloc in wheel_coords:
        build_wheel_obj(wname, root, wloc, 0.34, 0.24, m_tire, m_alloy, m_trim)

    export_all(rel_path)


def build_realistic_tree(rel_path):
    reset_scene()
    m_bark = make_mat("Tree_Bark", (0.32, 0.22, 0.14), metallic=0.0, roughness=0.92)
    m_leaf1 = make_mat("Tree_LeafDark", (0.16, 0.38, 0.18), metallic=0.0, roughness=0.78)
    m_leaf2 = make_mat("Tree_LeafLight", (0.26, 0.52, 0.22), metallic=0.0, roughness=0.72)

    bm = bmesh.new()
    # Tapered trunk with root flare
    add_cyl(bm, (0, 0, 0.35), 0.34, 0.22, 0.7, segs=10, mat_idx=0)
    add_cyl(bm, (0, 0, 1.65), 0.22, 0.14, 2.0, segs=10, mat_idx=0)
    # 3 spreading branches
    for ang, bx, by in ((0.4, 0.45, 0.25), (2.5, -0.42, 0.30), (4.5, 0.10, -0.48)):
        mat = Matrix.Translation(Vector((bx, by, 2.8))) @ Matrix.Rotation(0.55, 4, Vector((-by, bx, 0)).normalized())
        ret = bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=8, radius1=0.11, radius2=0.05, depth=1.3, matrix=mat)
        for v in ret["verts"]:
            for f in v.link_faces:
                f.material_index = 0

    # Organic layered canopy clusters (icospheres!)
    clusters = [
        ((0.0, 0.0, 4.35), 1.45, 1),
        ((0.95, 0.55, 3.65), 1.15, 2),
        ((-0.90, 0.60, 3.75), 1.10, 1),
        ((0.35, -0.95, 3.55), 1.12, 2),
        ((-0.65, -0.75, 3.85), 1.00, 2),
        ((0.15, 0.25, 5.15), 0.98, 2),
    ]
    for pos, rad, mi in clusters:
        ret = bmesh.ops.create_icosphere(bm, subdivisions=2, radius=rad, matrix=Matrix.Translation(Vector(pos)))
        for v in ret["verts"]:
            # Organic foliage displacement
            n = 1.0 + 0.14 * math.sin(v.co.x * 4.3 + v.co.y * 3.7 + v.co.z * 5.1)
            v.co = Vector(pos) + (v.co - Vector(pos)) * n
            for f in v.link_faces:
                f.material_index = mi
                f.smooth = False

    finalize_obj("UrbanTree", bm, [m_bark, m_leaf1, m_leaf2])
    export_all(rel_path)


if __name__ == "__main__":
    build_sedan("vehicles/baku_taxi.glb", (0.36, 0.11, 0.44), is_baku_taxi=True)
    build_sedan("vehicles/sedan.glb", (0.85, 0.87, 0.90), is_baku_taxi=False)
    build_realistic_tree("environment/urban_tree.glb")
    print("[realistic_assets] All realistic vehicles & foliage exported.")
