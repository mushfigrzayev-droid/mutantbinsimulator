"""
What The Bin?! — Blender 5.3.1 Modular Bin City Environment & Prop Builder
Creates reusable stylized-realistic Baku-inspired architecture, street props,
and the Garbage Truck vehicle, exporting clean GLBs into public/assets/models/.
"""

import bpy
import bmesh
import math
import os
from mathutils import Vector, Matrix

PROJECT_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
PUBLIC_MODELS = os.path.join(PROJECT_ROOT, "public", "assets", "models")
WORKING_DIR = os.path.join(PROJECT_ROOT, "blender", "working")

for sub in ("environment", "props", "vehicles"):
    os.makedirs(os.path.join(PUBLIC_MODELS, sub), exist_ok=True)
os.makedirs(WORKING_DIR, exist_ok=True)


def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.unit_settings.system = "METRIC"


def make_mat(name, color, metallic=0.1, roughness=0.6, emission=None, emission_strength=0.0):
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


def box(bm, center, size, mat_idx=0, bevel=0.0):
    mat = Matrix.Translation(Vector(center)) @ Matrix.Diagonal((size[0], size[1], size[2], 1.0))
    ret = bmesh.ops.create_cube(bm, size=1.0, matrix=mat)
    faces = list({f for v in ret["verts"] for f in v.link_faces})
    for f in faces:
        f.material_index = mat_idx
    if bevel > 0:
        edges = list({e for f in faces for e in f.edges})
        bmesh.ops.bevel(bm, geom=edges, offset=bevel, segments=2, affect="EDGES", clamp_overlap=True)


def cyl(bm, center, r1, r2, depth, segs=14, axis="Z", mat_idx=0):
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


def export_bm(name, bm, mats, rel_glb_path):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    for m in mats:
        mesh.materials.append(m)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    bpy.ops.object.select_all(action="SELECT")
    out = os.path.join(PUBLIC_MODELS, rel_glb_path)
    bpy.ops.export_scene.gltf(
        filepath=out,
        export_format="GLB",
        use_selection=True,
        export_yup=True,
        export_materials="EXPORT",
        export_normals=True,
    )
    print(f"[env_assets] Exported {rel_glb_path} ({len(mesh.polygons)} polys)")


def build_street_lamp():
    reset_scene()
    m_iron = make_mat("Lamp_Iron", (0.09, 0.10, 0.12), metallic=0.8, roughness=0.35)
    m_glass = make_mat("Lamp_Globe", (1.0, 0.90, 0.65), metallic=0.0, roughness=0.15, emission=(1.0, 0.85, 0.55), emission_strength=3.5)
    bm = bmesh.new()
    cyl(bm, (0, 0, 0.25), 0.22, 0.14, 0.5, segs=12, mat_idx=0)
    cyl(bm, (0, 0, 2.35), 0.08, 0.055, 4.1, segs=12, mat_idx=0)
    box(bm, (0, 0.45, 4.35), (0.08, 0.95, 0.08), mat_idx=0, bevel=0.01)
    cyl(bm, (0, 0.85, 4.18), 0.18, 0.14, 0.30, segs=14, mat_idx=1)
    cyl(bm, (0, 0.85, 4.37), 0.24, 0.06, 0.14, segs=14, mat_idx=0)
    export_bm("StreetLamp", bm, [m_iron, m_glass], "environment/street_lamp.glb")


def build_park_bench():
    reset_scene()
    m_wood = make_mat("Bench_Wood", (0.42, 0.24, 0.12), metallic=0.05, roughness=0.65)
    m_iron = make_mat("Bench_Iron", (0.08, 0.09, 0.10), metallic=0.75, roughness=0.4)
    bm = bmesh.new()
    for sx in (-0.82, 0.82):
        box(bm, (sx, 0.0, 0.22), (0.07, 0.52, 0.44), mat_idx=1, bevel=0.008)
        box(bm, (sx, -0.22, 0.62), (0.06, 0.07, 0.44), mat_idx=1, bevel=0.008)
    for sy in (-0.14, 0.0, 0.14):
        box(bm, (0.0, sy, 0.44), (1.92, 0.11, 0.045), mat_idx=0, bevel=0.006)
    for sz in (0.64, 0.79):
        box(bm, (0.0, -0.22, sz), (1.92, 0.045, 0.11), mat_idx=0, bevel=0.006)
    export_bm("ParkBench", bm, [m_wood, m_iron], "environment/park_bench.glb")


def build_traffic_cone():
    reset_scene()
    m_orange = make_mat("Cone_Orange", (0.96, 0.34, 0.05), metallic=0.05, roughness=0.42)
    m_white = make_mat("Cone_Stripe", (0.95, 0.95, 0.95), metallic=0.1, roughness=0.35)
    m_base = make_mat("Cone_Base", (0.10, 0.10, 0.11), metallic=0.1, roughness=0.75)
    bm = bmesh.new()
    box(bm, (0, 0, 0.03), (0.42, 0.42, 0.06), mat_idx=2, bevel=0.01)
    cyl(bm, (0, 0, 0.36), 0.15, 0.04, 0.62, segs=14, mat_idx=0)
    cyl(bm, (0, 0, 0.43), 0.125, 0.095, 0.14, segs=14, mat_idx=1)
    export_bm("TrafficCone", bm, [m_orange, m_white, m_base], "props/traffic_cone.glb")


def build_barrel():
    reset_scene()
    m_drum = make_mat("Barrel_Metal", (0.15, 0.38, 0.68), metallic=0.65, roughness=0.42)
    m_band = make_mat("Barrel_Band", (0.85, 0.85, 0.88), metallic=0.7, roughness=0.35)
    bm = bmesh.new()
    cyl(bm, (0, 0, 0.46), 0.29, 0.29, 0.92, segs=18, mat_idx=0)
    for bz in (0.16, 0.46, 0.76):
        cyl(bm, (0, 0, bz), 0.305, 0.305, 0.05, segs=18, mat_idx=1)
    export_bm("Barrel", bm, [m_drum, m_band], "props/barrel.glb")


def build_crate():
    reset_scene()
    m_wood = make_mat("Crate_Wood", (0.58, 0.39, 0.20), metallic=0.02, roughness=0.78)
    m_frame = make_mat("Crate_Frame", (0.44, 0.28, 0.14), metallic=0.02, roughness=0.75)
    bm = bmesh.new()
    box(bm, (0, 0, 0.35), (0.66, 0.66, 0.66), mat_idx=0)
    for x in (-0.33, 0.33):
        for y in (-0.33, 0.33):
            box(bm, (x, y, 0.35), (0.08, 0.08, 0.72), mat_idx=1)
    for z in (0.04, 0.66):
        box(bm, (0, -0.33, z), (0.72, 0.08, 0.08), mat_idx=1)
        box(bm, (0, 0.33, z), (0.72, 0.08, 0.08), mat_idx=1)
        box(bm, (-0.33, 0, z), (0.08, 0.72, 0.08), mat_idx=1)
        box(bm, (0.33, 0, z), (0.08, 0.72, 0.08), mat_idx=1)
    export_bm("Crate", bm, [m_wood, m_frame], "props/crate.glb")


def build_garbage_truck():
    reset_scene()
    m_cab = make_mat("Truck_Cab", (0.94, 0.52, 0.08), metallic=0.35, roughness=0.38)
    m_body = make_mat("Truck_Compactor", (0.86, 0.88, 0.84), metallic=0.25, roughness=0.48)
    m_dark = make_mat("Truck_Chassis", (0.11, 0.12, 0.14), metallic=0.5, roughness=0.55)
    m_glass = make_mat("Truck_Glass", (0.14, 0.24, 0.32), metallic=0.85, roughness=0.12)
    m_beacon = make_mat("Truck_Beacon", (1.0, 0.65, 0.05), metallic=0.1, roughness=0.2, emission=(1.0, 0.55, 0.0), emission_strength=4.0)
    m_headlight = make_mat("Truck_Headlight", (1.0, 0.98, 0.88), metallic=0.0, roughness=0.15, emission=(1.0, 0.96, 0.8), emission_strength=3.5)

    bm = bmesh.new()
    # Heavy chassis frame
    box(bm, (0, 0.0, 0.68), (2.2, 7.0, 0.35), mat_idx=2, bevel=0.03)
    # Front cab (+Y is front -> exports to Three.js -Z)
    box(bm, (0, 2.35, 1.85), (2.35, 2.05, 2.05), mat_idx=0, bevel=0.08)
    # Windshield
    box(bm, (0, 3.36, 2.15), (2.05, 0.08, 0.88), mat_idx=3)
    # Headlights
    for hx in (-0.82, 0.82):
        box(bm, (hx, 3.39, 1.18), (0.36, 0.08, 0.22), mat_idx=5)
    # Front bumper
    box(bm, (0, 3.48, 0.80), (2.42, 0.22, 0.34), mat_idx=2, bevel=0.02)
    # Roof amber warning beacon
    cyl(bm, (0, 2.55, 3.02), 0.18, 0.16, 0.28, segs=12, mat_idx=4)
    # Compactor tank body
    box(bm, (0, -0.75, 2.05), (2.42, 3.85, 2.35), mat_idx=1, bevel=0.06)
    # Hazard orange stripe on compactor
    box(bm, (0, -0.75, 1.65), (2.46, 3.60, 0.30), mat_idx=0)
    # Rear hydraulic hopper mouth
    box(bm, (0, -3.10, 1.70), (2.32, 1.15, 1.85), mat_idx=2, bevel=0.05)
    # 6 heavy tires
    for wx in (-1.12, 1.12):
        for wy in (2.30, -1.25, -2.40):
            cyl(bm, (wx, wy, 0.54), 0.54, 0.54, 0.36, segs=18, axis="X", mat_idx=2)
    export_bm("GarbageTruck", bm, [m_cab, m_body, m_dark, m_glass, m_beacon, m_headlight], "vehicles/garbage_truck.glb")


if __name__ == "__main__":
    build_street_lamp()
    build_park_bench()
    build_traffic_cone()
    build_barrel()
    build_crate()
    build_garbage_truck()
    print("[env_assets] All modular Blender assets exported successfully.")
