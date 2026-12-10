"""Blender render of the exported fitted costume, independent of the game loader."""
import bpy, pathlib, math, json
from mathutils import Vector
root=pathlib.Path(__file__).resolve().parents[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(root/'assets/models/rocketbox-sports-male-01.glb'))
for o in list(bpy.context.scene.objects):
 if o.type=='MESH' and not o.vertex_groups:bpy.data.objects.remove(o,do_unlink=True)
scene=bpy.context.scene;scene.render.engine='CYCLES';scene.cycles.samples=24;scene.render.resolution_percentage=100
scene.world=bpy.data.worlds.new('Studio');scene.world.use_nodes=True;scene.world.node_tree.nodes['Background'].inputs[0].default_value=(.13,.15,.18,1)
for loc,power,size in [((2,-3,4),350,4),((-2,-1,2),180,3),((0,2,3),300,3)]:
 bpy.ops.object.light_add(type='AREA',location=loc);l=bpy.context.object;l.data.energy=power;l.data.shape='DISK';l.data.size=size;l.rotation_euler=(Vector((0,0,1))-l.location).to_track_quat('-Z','Y').to_euler()
bpy.ops.object.camera_add(location=(2.1,-4,2));cam=bpy.context.object;cam.rotation_euler=(Vector((0,0,1.03))-cam.location).to_track_quat('-Z','Y').to_euler();cam.data.type='ORTHO';cam.data.ortho_scale=2.35;scene.camera=cam
for w,h in [(390,844),(844,390)]:
 scene.render.resolution_x=w;scene.render.resolution_y=h;cam.data.ortho_scale=2.45 if w<h else 4.9;scene.render.filepath=str(root/f'shots/visual-fix/blender-jacket-{w}.png');bpy.ops.render.render(write_still=True)

# Anatomical close-up in the exported rest pose; gameplay guard is reviewed separately.
arm=next(o for o in scene.objects if o.type=='ARMATURE')
# Locate the actual deformed hand, irrespective of imported local units.
hand=next(b for b in arm.pose.bones if b.name.replace(':','')=='mixamorigRightHand')
centre=arm.matrix_world@hand.head
for w,h in [(390,844),(844,390)]:
 scene.render.resolution_x=w;scene.render.resolution_y=h
 cam.location=centre+Vector((.45,-.8,.22));cam.rotation_euler=(centre-cam.location).to_track_quat('-Z','Y').to_euler();cam.data.ortho_scale=.65 if w<h else .9
 scene.render.filepath=str(root/f'shots/visual-fix/blender-rest-hand-{w}.png');bpy.ops.render.render(write_still=True)
