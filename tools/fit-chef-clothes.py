"""Build fitted, skinned chef jackets from the committed Rocketbox body surfaces.
Blender 4.2: blender -b --python tools/fit-chef-clothes.py
Input models are read from the fixed task baseline, so rebuilds never accumulate offsets.
"""
import bpy, subprocess, pathlib, json, re
from mathutils import Vector
ROOT=pathlib.Path(__file__).resolve().parents[1]
SOURCE_COMMIT='bfcbbfbc6fdf30892aeca4777bfde310578a9c2f'
def semantic(n):
 k=re.sub('[^a-z0-9]','',n.lower());k=re.sub('^(bip01|mixamorig)','',k)
 k=re.sub(r'^l(?=finger|clavicle|upperarm|forearm|hand|thigh|calf|foot|toe)','left',k);k=re.sub(r'^r(?=finger|clavicle|upperarm|forearm|hand|thigh|calf|foot|toe)','right',k)
 m=re.match(r'^(left|right)finger([0-4])([12]?)$',k)
 if m:k=m[1]+'hand'+['thumb','index','middle','ring','pinky'][int(m[2])]+str(int(m[3])+1 if m[3] else 1)
 for a,b in [('pelvis','hips'),('clavicle','shoulder'),('upperarm','arm'),('thigh','upleg'),('calf','leg'),('toe0','toebase')]:
  if k.endswith(a):k=k[:-len(a)]+b;break
 return k
COLORS={'sports-male-01':(0.63,0.105,0.028,1),'male-adult-01':(.84,.88,.93,1),'male-adult-01-smoke':(.19,.075,.029,1),'military-male-01':(.035,.045,.064,1),'chef-female-01':(.69,.24,.43,1),'construction-male-01':(.65,.80,.88,1)}
report=[]
for name,color in COLORS.items():
 bpy.ops.wm.read_factory_settings(use_empty=True)
 rel='assets/models/rocketbox-'+name+'.glb'
 src=pathlib.Path('/tmp/chef-input.glb');src.write_bytes(subprocess.check_output(['git','show',SOURCE_COMMIT+':'+rel],cwd=ROOT))
 bpy.ops.import_scene.gltf(filepath=str(src))
 body=max((o for o in bpy.context.scene.objects if o.type=='MESH' and o.vertex_groups),key=lambda o:len(o.data.vertices))
 # Skin weights, including each elbow/shoulder blend, are copied exactly.
 groups={g.index:g.name for g in body.vertex_groups}
 def cloth_weight(v):
  return sum(g.weight for g in v.groups if any(s in groups[g.group] for s in ['Spine','UpperArm','Clavicle']))
 keep=[p for p in body.data.polygons if all(cloth_weight(body.data.vertices[i])>.55 for i in p.vertices)]
 verts=sorted({i for p in keep for i in p.vertices});remap={v:i for i,v in enumerate(verts)}
 # A surface shell 4mm from the body, never a chest-bone panel.
 scale=body.matrix_world.to_scale();offset=.004/max(abs(x) for x in scale)
 mesh=bpy.data.meshes.new('Tailored jacket surface');mesh.from_pydata([body.data.vertices[i].co+body.data.vertices[i].normal*offset for i in verts],[],[[remap[i] for i in p.vertices] for p in keep]);mesh.update()
 jacket=bpy.data.objects.new('Chef jacket • weighted surface',mesh);bpy.context.collection.objects.link(jacket);jacket.parent=body.parent;jacket.matrix_parent_inverse=body.matrix_parent_inverse.copy();jacket.matrix_basis=body.matrix_basis.copy()
 for group in body.vertex_groups:jacket.vertex_groups.new(name=group.name)
 for old,new in remap.items():
  for g in body.data.vertices[old].groups:jacket.vertex_groups[g.group].add([new],g.weight,'REPLACE')
 for mod in body.modifiers:
  if mod.type=='ARMATURE':m=jacket.modifiers.new('Same body skeleton','ARMATURE');m.object=mod.object
 mat=bpy.data.materials.new('Chef woven jacket');mat.diffuse_color=color;mat.use_nodes=True;bs=mat.node_tree.nodes.get('Principled BSDF');bs.inputs['Base Color'].default_value=color;bs.inputs['Roughness'].default_value=.88;jacket.data.materials.append(mat)
 for p in mesh.polygons:p.use_smooth=True
 # Thicken the garment inward, leaving a natural cuff/hem edge.
 solid=jacket.modifiers.new('Cloth hem thickness','SOLIDIFY');solid.thickness=.0015/max(abs(x) for x in scale);solid.offset=-1
 # Remove the unrelated unweighted helper primitive present in the source GLBs.
 for o in list(bpy.context.scene.objects):
  if o.type=='MESH' and not o.vertex_groups:bpy.data.objects.remove(o,do_unlink=True)
 # Use the supplied Mixamo armature, fitted to the proven native anatomy.
 # Keep its hierarchy/names; replace the distorted donor mesh with the original body.
 native=next(o for o in bpy.context.scene.objects if o.type=='ARMATURE')
 native_map={semantic(b.name):b for b in native.data.bones}
 native_world={semantic(b.name):native.matrix_world@b.matrix_local for b in native.data.bones}
 original_objects=set(bpy.context.scene.objects)
 rig_name=name.replace('-smoke','')
 bpy.ops.import_scene.fbx(filepath=str(ROOT/f'assets/models/rigged/rocketbox-{rig_name}-mixamo.fbx'))
 donor=next(o for o in bpy.context.scene.objects if o not in original_objects and o.type=='ARMATURE')
 for o in list(bpy.context.scene.objects):
  if o not in original_objects and o!=donor:bpy.data.objects.remove(o,do_unlink=True)
 donor.matrix_world=native.matrix_world.copy()
 bpy.context.view_layer.objects.active=donor;donor.select_set(True);bpy.ops.object.mode_set(mode='EDIT')
 mapping={}
 for b in donor.data.edit_bones:
  key=semantic(b.name)
  if key not in native_map:continue
  old=native_map[key];b.use_connect=False;b.matrix=old.matrix_local.copy()
  # glTF's imported display-tail lengths are not anatomical. Use the next joint.
  children=[c for c in old.children if semantic(c.name) in {semantic(x.name) for x in donor.data.edit_bones}]
  length=(children[0].head_local-old.head_local).length if children else 2
  b.length=max(.5,min(length,45));mapping[key]=b.name
 # Some supplied autorigs omit ring/pinky joints. Retain the native human
 # fingers by adding their corresponding Mixamo joints to the donor hierarchy.
 for key,old in native_map.items():
  finger=re.match(r'^(left|right)hand(thumb|index|middle|ring|pinky)([123])$',key)
  if not finger or key in mapping:continue
  side,digit,joint=finger.groups();n='mixamorig:'+side.capitalize()+'Hand'+digit.capitalize()+joint
  b=donor.data.edit_bones.new(n);b.matrix=old.matrix_local.copy();b.length=2;mapping[key]=n
 for key,n in mapping.items():
  old=native_map[key]
  if old.parent and semantic(old.parent.name) in mapping:
   donor.data.edit_bones[n].parent=donor.data.edit_bones[mapping[semantic(old.parent.name)]]
 bpy.ops.object.mode_set(mode='OBJECT')
 donor.animation_data_clear()
 for b in donor.pose.bones:b.matrix_basis.identity()
 bpy.context.view_layer.update()
 max_rest_delta=0
 for o in list(original_objects):
  if o.type!='MESH' or not o.vertex_groups:continue
  before=[o.matrix_world@v.co for v in o.data.vertices]
  weights=[]
  for v in o.data.vertices:
   w={}
   for g in v.groups:
    key=semantic(o.vertex_groups[g.group].name);dest=mapping.get(key,mapping['head']);w[dest]=w.get(dest,0)+g.weight
   weights.append(w)
  world=o.matrix_world.copy();o.parent=donor;o.matrix_parent_inverse=donor.matrix_world.inverted();o.matrix_world=world
  o.vertex_groups.clear()
  for n in mapping.values():o.vertex_groups.new(name=n)
  for i,w in enumerate(weights):
   total=sum(w.values()) or 1
   for n,value in w.items():o.vertex_groups[n].add([i],value/total,'REPLACE')
  for mod in o.modifiers:
   if mod.type=='ARMATURE':mod.object=donor
  bpy.context.view_layer.update()
  max_rest_delta=max(max_rest_delta,max(((o.matrix_world@v.co)-before[i]).length for i,v in enumerate(o.data.vertices)))
 assert max_rest_delta<1e-6, f'Rest geometry moved: {max_rest_delta}'
 bpy.data.objects.remove(native,do_unlink=True)
 bpy.ops.export_scene.gltf(filepath=str(ROOT/rel),export_format='GLB',export_animations=False)
 report.append({'model':rel,'jacketVertices':len(verts),'jacketFaces':len(keep),'offsetMetres':.004,'weights':'native anatomical weights transferred semantically to fitted imported Mixamo armature','mappedMixamoJoints':len(mapping),'maxRawTransformVertexDelta':max_rest_delta})
print(json.dumps(report,indent=2))
(ROOT/'shots/visual-fix/clothing-build.json').write_text(json.dumps(report,indent=2))
