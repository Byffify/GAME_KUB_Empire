import bpy
import bmesh
import math
from mathutils import Vector

# ==============================================================================
# CONFIG & PALETTE (sRGB Hex -> Linear RGB for accurate Blender Flat/Low-poly)
# ==============================================================================
HEX_RADIUS = 1.0
HEX_HEIGHT = 0.5
HEX_GAP_SCALE = 0.97  # Slight seam between tiles for crisp board-game look

TERRAIN_COLORS = {
    "W": "#1E4D6B",  # Deep Ocean (น้ำลึก)
    "C": "#3BB2A8",  # Shallow Coastal Water (น้ำตื้น)
    "G": "#8BAE5E",  # Grass (หญ้า)
    "D": "#D6B66F",  # Desert / Sand (ทราย)
    "M": "#6E685F",  # Mountain Base (ภูเขา)
}

NATION_COLORS = {
    "red": "#C93636",     # แดง
    "blue": "#2E5EC4",    # น้ำเงิน
    "green": "#2D8A4E",   # เขียว
    "yellow": "#E0A82E",  # เหลือง
    "black": "#25272B",   # ดำ
}

# Top-surface Z offset per terrain (all tiles share the exact same mesh data)
TERRAIN_Z_OFFSET = {
    "W": -0.22,
    "C": -0.10,
    "G": 0.00,
    "D": 0.00,
    "M": 0.06,
}


def hex_to_linear_rgba(hex_str: str) -> tuple:
    """Convert #RRGGBB sRGB hex string to Blender linear RGBA tuple."""
    h = hex_str.lstrip("#")
    srgb = [int(h[i:i + 2], 16) / 255.0 for i in (0, 2, 4)]
    linear = [
        c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
        for c in srgb
    ]
    return (linear[0], linear[1], linear[2], 1.0)


# ==============================================================================
# 1. SCENE RESET & COLLECTIONS
# ==============================================================================
def clear_scene():
    """Remove all objects, orphan data-blocks, and user collections."""
    for obj in list(bpy.data.objects):
        bpy.data.objects.remove(obj, do_unlink=True)

    for block_group in (
        bpy.data.meshes,
        bpy.data.materials,
        bpy.data.curves,
        bpy.data.lights,
        bpy.data.cameras,
    ):
        for block in list(block_group):
            block_group.remove(block, do_unlink=True)

    scene_col = bpy.context.scene.collection
    for col in list(bpy.data.collections):
        if col != scene_col:
            bpy.data.collections.remove(col, do_unlink=True)


def setup_collections() -> tuple:
    """Create Assets_Master (hidden in viewport & render) and World_Map."""
    scene = bpy.context.scene
    root = scene.collection

    assets_col = bpy.data.collections.new("Assets_Master")
    world_col = bpy.data.collections.new("World_Map")

    root.children.link(assets_col)
    root.children.link(world_col)

    # Hide Assets_Master from both viewport and render
    assets_col.hide_viewport = True
    assets_col.hide_render = True
    vl_assets = bpy.context.view_layer.layer_collection.children.get("Assets_Master")
    if vl_assets:
        vl_assets.hide_viewport = True

    return assets_col, world_col


# ==============================================================================
# 2. FLAT / LOW-POLY MATERIALS
# ==============================================================================
def create_flat_material(name: str, hex_color: str, roughness: float = 0.85) -> bpy.types.Material:
    """Create a matte low-poly material compatible with Blender 3.x and 4.x."""
    mat = bpy.data.materials.new(name=name)
    rgba = hex_to_linear_rgba(hex_color)
    mat.diffuse_color = rgba
    mat.use_nodes = True

    nodes = mat.node_tree.nodes
    bsdf = nodes.get("Principled BSDF")
    if bsdf:
        bsdf.inputs["Base Color"].default_value = rgba
        bsdf.inputs["Roughness"].default_value = roughness
        if "Specular IOR Level" in bsdf.inputs:
            bsdf.inputs["Specular IOR Level"].default_value = 0.15
        elif "Specular" in bsdf.inputs:
            bsdf.inputs["Specular"].default_value = 0.15

    return mat


def init_palette_materials() -> dict:
    """Build all terrain (W, C, G, D, M) and nation materials once."""
    mats = {}
    for code, hex_col in TERRAIN_COLORS.items():
        mats[code] = create_flat_material(f"Mat_Terrain_{code}", hex_col)
    for nation, hex_col in NATION_COLORS.items():
        mats[nation] = create_flat_material(f"Mat_Nation_{nation}", hex_col, roughness=0.7)
    return mats


# ==============================================================================
# 3. MASTER HEX TILE & LINKED DUPLICATE PLACEMENT
# ==============================================================================
def create_master_hex_tile(
    assets_col: bpy.types.Collection,
    default_mat: bpy.types.Material,
    radius: float = HEX_RADIUS,
    height: float = HEX_HEIGHT,
) -> bpy.types.Object:
    """Create one pointy-top Hex Tile mesh in Assets_Master with beveled top."""
    mesh = bpy.data.meshes.new("Hex_Tile_Master_Mesh")
    bm = bmesh.new()

    # Pointy-top vertices (top face at Z=0, bottom face at Z=-height)
    top_verts = []
    bot_verts = []
    for i in range(6):
        angle = math.radians(60 * i + 30)
        vx = radius * math.cos(angle)
        vy = radius * math.sin(angle)
        top_verts.append(bm.verts.new((vx, vy, 0.0)))
        bot_verts.append(bm.verts.new((vx, vy, -height)))

    bm.faces.new(top_verts)
    bm.faces.new(list(reversed(bot_verts)))
    for i in range(6):
        j = (i + 1) % 6
        bm.faces.new([top_verts[i], bot_verts[i], bot_verts[j], top_verts[j]])

    bm.edges.ensure_lookup_table()
    top_edges = [e for e in bm.edges if all(abs(v.co.z) < 1e-5 for v in e.verts)]
    bmesh.ops.bevel(
        bm,
        geom=top_edges,
        offset=radius * 0.03,
        segments=1,
        affect="EDGES",
        clamp_overlap=True,
    )

    bm.normal_update()
    for face in bm.faces:
        face.smooth = False  # Strict flat shading for low-poly look

    bm.to_mesh(mesh)
    bm.free()

    mesh.materials.append(default_mat)

    master_obj = bpy.data.objects.new("Hex_Tile_Master", mesh)
    assets_col.objects.link(master_obj)
    return master_obj


def axial_to_world(q: int, r: int, radius: float = HEX_RADIUS, terrain: str = "G") -> Vector:
    """Convert pointy-top axial (q, r) to Blender world XYZ (+Y North, +r South)."""
    x = radius * math.sqrt(3.0) * (q + r * 0.5)
    y = -radius * 1.5 * r
    z = TERRAIN_Z_OFFSET.get(terrain, 0.0)
    return Vector((x, y, z))


def place_linked_hex(
    master_obj: bpy.types.Object,
    world_col: bpy.types.Collection,
    q: int,
    r: int,
    terrain: str,
    materials: dict,
    radius: float = HEX_RADIUS,
    gap_scale: float = HEX_GAP_SCALE,
) -> bpy.types.Object:
    """Spawn a Hex Tile sharing master_obj.data (Linked Duplicate) with per-object material."""
    obj = bpy.data.objects.new(f"Hex_{q}_{r}_{terrain}", master_obj.data)
    obj.location = axial_to_world(q, r, radius=radius, terrain=terrain)
    obj.scale = (gap_scale, gap_scale, 1.0)

    # Link material slot to OBJECT so every tile shares the same mesh data
    obj.material_slots[0].link = "OBJECT"
    obj.material_slots[0].material = materials.get(terrain, materials["W"])

    world_col.objects.link(obj)
    return obj


# ==============================================================================
# 4. COMPACT MAP PARSER & BUILDER
# ==============================================================================
def parse_map(
    map_data: str,
    default_ocean: bool = True,
    grid_size: tuple = None,
    padding: int = 1,
) -> dict:
    """
    Parse compact map string into {(q, r): (terrain, prop)}.

    Format per token (separated by spaces, newlines, or ';'):
        "q,r:terrain" or "q,r:terrain:prop"
    Example:
        "0,0:G:tree 1,0:D:city_red"

    When default_ocean=True, fills all unspecified cells inside a rectangular
    board (odd-r offset bounds) with deep ocean ('W').
    `grid_size` can be (col_min, col_max, row_min, row_max) or (width, height)
    centered near (0, 0). If None, bounds are inferred from map_data + padding.
    """
    tiles = {}
    for line in map_data.splitlines():
        line = line.split("#", 1)[0].strip()
        if not line:
            continue
        for token in line.replace(";", " ").split():
            parts = token.split(":")
            q_str, r_str = parts[0].split(",")
            q, r = int(q_str), int(r_str)
            terrain = parts[1].upper() if len(parts) > 1 and parts[1] else "G"
            prop = parts[2] if len(parts) > 2 and parts[2] else None
            tiles[(q, r)] = (terrain, prop)

    if not default_ocean:
        return tiles

    # Determine rectangular board bounds in odd-r offset coordinates
    if grid_size is None:
        if not tiles:
            return tiles
        cols = [q + (r >> 1) for q, r in tiles]
        rows = [r for _, r in tiles]
        c_min, c_max = min(cols) - padding, max(cols) + padding
        r_min, r_max = min(rows) - padding, max(rows) + padding
    elif len(grid_size) == 2:
        w, h = grid_size
        c_min, c_max = -(w // 2), w - 1 - (w // 2)
        r_min, r_max = -(h // 2), h - 1 - (h // 2)
    else:
        c_min, c_max, r_min, r_max = grid_size

    for r in range(r_min, r_max + 1):
        shift = r >> 1
        for col in range(c_min, c_max + 1):
            q = col - shift
            if (q, r) not in tiles:
                tiles[(q, r)] = ("W", None)

    return tiles


def build_map(parsed_tiles: dict, master_obj: bpy.types.Object, world_col: bpy.types.Collection, materials: dict) -> list:
    """Place all hex tiles in World_Map and return prop spawn descriptors for Part 2."""
    prop_spawns = []
    for (q, r), (terrain, prop) in parsed_tiles.items():
        tile_obj = place_linked_hex(master_obj, world_col, q, r, terrain, materials)
        if prop:
            prop_spawns.append({
                "q": q,
                "r": r,
                "terrain": terrain,
                "prop": prop,
                "location": tile_obj.location.copy(),
            })
    return prop_spawns


# ==============================================================================
# DEMO / ENTRYPOINT
# ==============================================================================
SAMPLE_MAP = """
-1,-1:C  0,-1:C  1,-1:C  2,-1:C
-2,0:C  -1,0:G:tree  0,0:G:city_red  1,0:M  2,0:D:city_yellow  3,0:C
-2,1:C  -1,1:G  0,1:G:tree  1,1:D  2,1:D:palm  3,1:C
-1,2:C   0,2:G:city_green  1,2:C  2,2:C
"""


def main():
    clear_scene()
    assets_col, world_col = setup_collections()
    materials = init_palette_materials()
    master_hex = create_master_hex_tile(assets_col, materials["W"])

    parsed = parse_map(SAMPLE_MAP, default_ocean=True, padding=2)
    props = build_map(parsed, master_hex, world_col, materials)

    print(f"[HexMap Part 1] Built {len(parsed)} linked hex tiles, queued {len(props)} props.")


if __name__ == "__main__":
    main()
