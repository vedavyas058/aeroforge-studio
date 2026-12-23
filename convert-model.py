"""Static vehicle interchange. Only open trusted, self-contained Blender files."""
import bpy
import sys

src, dest = sys.argv[-2:]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.use_scripts_auto_execute = False
if src.endswith(".glb"):
    bpy.ops.import_scene.gltf(filepath=src)
    if not any(o.type == "MESH" for o in bpy.context.scene.objects):
        raise ValueError("Empty build")
    bpy.ops.file.pack_all()
    # Preserve the embedded attribution when editing in Blender.
    for obj in bpy.context.scene.objects:
        if isinstance(obj.get("attribution"), str):
            bpy.data.texts.new("AeroForge credits").write(obj["attribution"])
            break
    bpy.ops.wm.save_as_mainfile(filepath=dest, compress=False, check_existing=False)
else:
    bpy.ops.wm.open_mainfile(filepath=src, load_ui=False, use_scripts=False)
    if bpy.data.libraries:
        raise ValueError("Make linked collections local first")
    for image in bpy.data.images:
        if image.source in {"FILE", "TILED", "SEQUENCE", "MOVIE"} and not image.packed_file:
            image.filepath_raw = ""
    bpy.context.view_layer.update()
    bpy.ops.export_scene.gltf(filepath=dest, export_format="GLB", use_visible=True,
                              export_apply=True, export_cameras=False, export_lights=False,
                              export_animations=False, export_skins=False, export_morph=False,
                              export_extras=False, export_yup=True)
