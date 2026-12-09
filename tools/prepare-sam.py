"""Remove the sword mesh and its corresponding outline islands before game import."""
import bpy,sys,json
from mathutils import Vector
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=sys.argv[-1])
for o in list(bpy.context.scene.objects):
 if o.type=='MESH':
  print('MESH',o.name,len(o.data.vertices))
  if o.name.endswith('.prop'):
   bpy.data.objects.remove(o,do_unlink=True)
# Outline is a duplicate shell of all clothing/props. Remove it entirely rather
# than leave an invisible sword silhouette; PBR shading supplies the contours.
for o in list(bpy.context.scene.objects):
 if o.type=='MESH' and o.name.endswith('.outline'):bpy.data.objects.remove(o,do_unlink=True)
bpy.ops.export_scene.gltf(filepath=sys.argv[-1],export_format='GLB',export_animations=False)
print('SWORD_REMOVED',sys.argv[-1])
