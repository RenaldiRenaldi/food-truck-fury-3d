import * as THREE from 'three';
let marketSign;
// Keep the decorative background placard inside the camera's safe horizontal
// frame as the fight travels. This changes scenery only, never the fight camera.
export function frameMarketSign(camera){
 if(!marketSign)return;
 marketSign.scale.setScalar(1);marketSign.position.set(0,2.05,-3.4);camera.updateMatrixWorld(true);
 const project=x=>new THREE.Vector3(x,marketSign.position.y,marketSign.position.z).project(camera);
 const left=project(-1.05),right=project(1.05),centre=project(0);
 const half=(right.x-left.x)/2,safe=.92-half;
 const desired=THREE.MathUtils.clamp(centre.x,-Math.max(0,safe),Math.max(0,safe));
 if(Math.abs(desired-centre.x)<1e-5)return;
 const near=new THREE.Vector3(desired,centre.y,-1).unproject(camera);
 const far=new THREE.Vector3(desired,centre.y,1).unproject(camera);
 const t=(marketSign.position.z-near.z)/(far.z-near.z);
 marketSign.position.x=near.x+(far.x-near.x)*t;
}
// Place the real arena sign in the title's reserved world window.
export function frameMenuSign(camera,tall){
 if(!marketSign)return;
 camera.updateMatrixWorld(true);
 const ndc=new THREE.Vector3(tall?0:.48,tall?.39:.64,.5).unproject(camera);
 const ray=ndc.sub(camera.position);const t=(-3.4-camera.position.z)/ray.z;
 marketSign.position.copy(camera.position).addScaledVector(ray,t);
 marketSign.scale.setScalar(tall?1.32:1.5);
}
export function upgradeMarket(scene,box) {
 scene.background=new THREE.Color('#1a1033');scene.fog=new THREE.FogExp2('#271b39',.027);
 const sign=(text,x,y,z,color,w=2.5)=>{
  const c=document.createElement('canvas');c.width=1024;c.height=256;const g=c.getContext('2d');
  g.fillStyle='#131725';g.fillRect(0,0,1024,256);g.strokeStyle=color;g.lineWidth=12;g.strokeRect(15,15,994,226);
  // One crisp glyph layer: a blurred copy behind small neon lettering reads
  // like overlapping text after the canvas is minified on a phone.
  g.fillStyle=color;g.font='900 76px sans-serif';g.textAlign='center';g.fillText(text,512,153);
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;
  const m=new THREE.Mesh(new THREE.PlaneGeometry(w,w/4),new THREE.MeshBasicMaterial({map:t}));m.position.set(x,y,z);scene.add(m);return m;
 };
 marketSign=sign('NEON NIGHT MARKET',0,2.05,-3.4,'#ff4ca0',2.1);
 sign('TACO • GRILL',-4.1,2,-2.6,'#ffb340',2.3);sign('RAMEN • 24H',4.1,2,-2.6,'#43ffe0',2.1);
 // Corrugated truck panels, wheel wells, service windows, counters and readable menus.
 for(const side of [-1,1]){
  const x=side*4.1;
  box('food-truck-body',[2.8,1.4,1.3],[x,.78,-3.1],side<0?'#b94a2a':'#216975',{roughness:.48,metalness:.25});
  box('service-window',[2,.62,.06],[x,1.18,-2.4],'#101d29',{roughness:.36,metalness:.3});
  box('polished-counter',[2.95,.09,.8],[x,.88,-2.2],'#a5b6b9',{roughness:.28,metalness:.65});
  for(const wx of [-.9,.9]){
   const wheel=new THREE.Mesh(new THREE.CylinderGeometry(.3,.3,.2,16),new THREE.MeshStandardMaterial({color:'#171621',roughness:.95}));wheel.rotation.x=Math.PI/2;wheel.position.set(x+wx,.28,-2.48);scene.add(wheel);
   box('truck-wheel-hub',[.13,.13,.05],[x+wx,.28,-2.36],'#87959d',{metalness:.6});
  }
  for(let i=0;i<7;i++)box('awning-stripe',[.39,.025,1.4],[x-1.17+i*.39,1.68,-3],i%2?'#fff1ce':side<0?'#df6745':'#36a69e');
  for(let i=0;i<4;i++){
   const bowl=new THREE.Mesh(new THREE.SphereGeometry(.12,12,6,0,Math.PI*2,0,Math.PI/2),new THREE.MeshStandardMaterial({color:'#efe1c2',roughness:.4}));bowl.rotation.x=Math.PI;bowl.position.set(x-.7+i*.45,1.03,-2.15);scene.add(bowl);
  }
  sign('FRESH  /  HOT',x,.52,-2.39,'#ffe4a1',1.3);
 }
 // String lights in a catenary silhouette, with bulbs rather than extra dynamic lights.
 const points=[];for(let i=0;i<=32;i++){const x=-7+i*14/32;points.push(new THREE.Vector3(x,3.7-.5*(1-(x/7)**2),-3.5));}
 scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(points),new THREE.LineBasicMaterial({color:'#574357'})));
 for(let i=0;i<17;i++){
  const x=-6.8+i*.85,y=3.7-.5*(1-(x/7)**2);
  const bulb=new THREE.Mesh(new THREE.SphereGeometry(.055,8,6),new THREE.MeshBasicMaterial({color:i%2?'#ffce6a':'#ff6e9b'}));bulb.position.set(x,y-.08,-3.5);scene.add(bulb);
 }
 // Jointed pavers and brass inlays ground the fighters without painted ellipse shadows.
 for(let i=-8;i<=8;i++)box('paver-seam',[.012,.003,5],[i*.65,-.018,-.1],'#242536');
 for(let i=-3;i<=3;i++)box('paver-seam',[11,.003,.012],[0,-.017,i*.65],'#242536');
 for(const z of [-1.35,1.35])box('brass-ring-line',[7,.007,.018],[0,-.009,z],'#b58a5a',{roughness:.35,metalness:.5});
 // Background vendors stay behind the counters, leaving the combat lane clear.
 for(let i=0;i<9;i++){
  const x=-5.2+i*1.3;
  box('vendor-jacket',[.28,.5,.2],[x,1.55,-4.45],['#885455','#536c8f','#bc894d'][i%3]);
  const h=new THREE.Mesh(new THREE.SphereGeometry(.13,8,6),new THREE.MeshStandardMaterial({color:'#d7aa82',roughness:.8}));h.position.set(x,1.94,-4.45);scene.add(h);
 }
 const envScene=new THREE.Scene();envScene.background=new THREE.Color('#696275');
 // A soft studio card reflection for cookware; no claim of baked indirect illumination.
 const card=new THREE.Mesh(new THREE.PlaneGeometry(8,8),new THREE.MeshBasicMaterial({color:'#fff0d1'}));card.position.set(-3,5,2);card.lookAt(0,0,0);envScene.add(card);
 return envScene;
}
