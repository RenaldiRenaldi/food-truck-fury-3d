import * as THREE from 'three';
let marketSign;
let marketLighting = null;
let crowd = null;
let activeMarketVariant = 'senja';
let crowdUntil = 0;
let crowdReaction = 'idle';
let crowdSerial = 0;
let lastAtmosphereUpdate = 0;
const stringBulbs = [];
const marketMood = {
 senja: {
  background: '#35213b', fog: '#4b3047', fogDensity: .027,
  sky: '#ffd7b7', ground: '#39334c', hemi: .84,
  key: '#ffd0a2', keyPower: 3.05, teal: '#55dfd0', tealPower: 66,
  warm: '#ff8c61', warmPower: 65, floor: '#4b3741', roughness: .78, metalness: .02,
  lantern: '#f27935', lanternPower: 1.25, bulbs: ['#ffbf69', '#ff699e', '#7effe7']
 },
 hujan: {
  background: '#111d32', fog: '#1b3048', fogDensity: .041,
  sky: '#a8c6e9', ground: '#27344a', hemi: .72,
  key: '#9ab7e4', keyPower: 2.65, teal: '#62e7f2', tealPower: 78,
  warm: '#e78d79', warmPower: 49, floor: '#3a414f', roughness: .26, metalness: .14,
  lantern: '#ea7a45', lanternPower: 1.05, bulbs: ['#9ceaff', '#74f3d8', '#ffb46e']
 },
 festival: {
  background: '#241139', fog: '#38204e', fogDensity: .022,
  sky: '#ffebce', ground: '#393152', hemi: .94,
  key: '#ffe2ae', keyPower: 3.4, teal: '#62f1d2', tealPower: 92,
  warm: '#ff9a55', warmPower: 84, floor: '#493447', roughness: .7, metalness: .06,
  lantern: '#ff8738', lanternPower: 1.65, bulbs: ['#ffcf65', '#ff5d9d', '#69f7ec']
 }
};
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
  const mat=new THREE.MeshBasicMaterial({color:i%2?'#ffce6a':'#ff6e9b',toneMapped:false});
  const bulb=new THREE.Mesh(new THREE.SphereGeometry(.055,8,6),mat);bulb.position.set(x,y-.08,-3.5);scene.add(bulb);
  stringBulbs.push({material:mat,index:i});
 }
 // Jointed pavers and brass inlays ground the fighters without painted ellipse shadows.
 for(let i=-8;i<=8;i++)box('paver-seam',[.012,.003,5],[i*.65,-.018,-.1],'#242536');
 for(let i=-3;i<=3;i++)box('paver-seam',[11,.003,.012],[0,-.017,i*.65],'#242536');
 for(const z of [-1.35,1.35])box('brass-ring-line',[7,.007,.018],[0,-.009,z],'#b58a5a',{roughness:.35,metalness:.5});
 const envScene=new THREE.Scene();envScene.background=new THREE.Color('#696275');
 // A soft studio card reflection for cookware; no claim of baked indirect illumination.
 const card=new THREE.Mesh(new THREE.PlaneGeometry(8,8),new THREE.MeshBasicMaterial({color:'#fff0d1'}));card.position.set(-3,5,2);card.lookAt(0,0,0);envScene.add(card);
 return envScene;
}

export function setMarketVariant(name, targets) {
 if(targets)marketLighting=targets;
 if(!marketMood[name]||!marketLighting)return activeMarketVariant;
 activeMarketVariant=name;
 const p=marketMood[name],{scene,hemi,keyLight,tealLight,warmLight,floorMaterial}=marketLighting;
 scene.background.set(p.background);scene.fog.color.set(p.fog);scene.fog.density=p.fogDensity;
 hemi.color.set(p.sky);hemi.groundColor.set(p.ground);hemi.intensity=p.hemi;
 keyLight.color.set(p.key);keyLight.intensity=p.keyPower;
 tealLight.color.set(p.teal);tealLight.intensity=p.tealPower;
 warmLight.color.set(p.warm);warmLight.intensity=p.warmPower;
 floorMaterial.color.set(p.floor);floorMaterial.roughness=p.roughness;floorMaterial.metalness=p.metalness;
 for(const light of marketLighting.lanterns||[]){light.material.emissive.set(p.lantern);light.userData.basePower=p.lanternPower;}
 p.bulbColors=p.bulbs.map(c=>new THREE.Color(c));
 if(crowd)crowd.rain.visible=name==='hujan';
 return activeMarketVariant;
}

export function createMarketLife(scene) {
 // The raised rear walkway hides lower bodies; two side spectators serve the stalls.
 const places=[];
 for(let i=0;i<15;i++)places.push({x:-6.7+i*.96,z:-5.72,y:1.57+(i%3)*.025,scale:.82+(i%4)*.055,phase:i*1.71});
 for(const side of [-1,1])for(let i=0;i<6;i++)places.push({x:side*5.78,z:-4.65+i*.72,y:.03,scale:.84+(i%3)*.07,phase:(i+15+(side>0?6:0))*1.31});
 for(const [index,side]of [[15,-1],[21,1]])Object.assign(places[index],{x:side*4.1,z:-2.30,y:.7,scale:.84,vendor:true});
 const standing=places.filter(p=>p.y===.03);
 for(const person of standing)person.y+=.42*person.scale;
 const legs=new THREE.InstancedMesh(new THREE.CylinderGeometry(.065,.055,.42,6),new THREE.MeshStandardMaterial({color:'#283044',roughness:.9}),standing.length*2);
 legs.name='market-crowd-trousers';legs.castShadow=false;legs.receiveShadow=false;
 const legPose=new THREE.Object3D();
 standing.forEach((person,i)=>{for(let side=0;side<2;side++){legPose.position.set(person.x+(side?1:-1)*.085*person.scale,.03+.21*person.scale,person.z);legPose.scale.setScalar(person.scale);legPose.updateMatrix();legs.setMatrixAt(i*2+side,legPose.matrix);}});
 scene.add(legs);
 const body=new THREE.InstancedMesh(new THREE.CylinderGeometry(.14,.18,.48,7),new THREE.MeshStandardMaterial({color:'#d57f55',roughness:.82}),places.length);
 const head=new THREE.InstancedMesh(new THREE.SphereGeometry(.13,9,7),new THREE.MeshStandardMaterial({color:'#d8ac86',roughness:.88}),places.length);
 const armL=new THREE.InstancedMesh(new THREE.CylinderGeometry(.045,.06,.36,6),new THREE.MeshStandardMaterial({color:'#e7bd83',roughness:.84}),places.length);
 const armR=new THREE.InstancedMesh(new THREE.CylinderGeometry(.045,.06,.36,6),armL.material,places.length);
 const hair=new THREE.InstancedMesh(new THREE.SphereGeometry(.134,9,6,0,Math.PI*2,0,Math.PI*.48),new THREE.MeshStandardMaterial({color:'#302432',roughness:.95}),places.length);
 for(const [mesh,name]of [[body,'market-crowd-body'],[head,'market-crowd-head'],[armL,'market-crowd-left-arm'],[armR,'market-crowd-right-arm'],[hair,'market-crowd-hair']]){
  mesh.name=name;mesh.castShadow=false;mesh.receiveShadow=false;mesh.frustumCulled=false;scene.add(mesh);
 }
 const jackets=['#ce684f','#557b9f','#c99a4f','#7864a0','#3b9d92','#b15e79'];
 const skins=['#dca77f','#f0c5a0','#a86e52','#f1cbb1'];
 for(let i=0;i<places.length;i++){body.setColorAt(i,new THREE.Color(places[i].vendor?'#fff1d5':jackets[i%jackets.length]));head.setColorAt(i,new THREE.Color(skins[(i*3)%skins.length]));hair.setColorAt(i,new THREE.Color(places[i].vendor?'#fff1d5':i%3?'#302432':'#78513a'));}
 body.instanceMatrix.setUsage(THREE.DynamicDrawUsage);head.instanceMatrix.setUsage(THREE.DynamicDrawUsage);armL.instanceMatrix.setUsage(THREE.DynamicDrawUsage);armR.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

 // Feathered alpha eliminates the square points of the previous steam.
 const steamCanvas=document.createElement('canvas');steamCanvas.width=steamCanvas.height=64;
 const steamContext=steamCanvas.getContext('2d'),gradient=steamContext.createRadialGradient(32,32,0,32,32,32);
 gradient.addColorStop(0,'rgba(255,255,255,.65)');gradient.addColorStop(.4,'rgba(255,255,255,.32)');gradient.addColorStop(1,'rgba(255,255,255,0)');
 steamContext.fillStyle=gradient;steamContext.fillRect(0,0,64,64);
 const steamMap=new THREE.CanvasTexture(steamCanvas);
 const puffs=[];
 for(const x of [-4.08,4.08]){
  const count=24,geometry=new THREE.BufferGeometry(),positions=new Float32Array(count*3);
  geometry.setAttribute('position',new THREE.BufferAttribute(positions,3).setUsage(THREE.DynamicDrawUsage));
  const points=new THREE.Points(geometry,new THREE.PointsMaterial({color:'#f6e8dc',map:steamMap,size:.43,transparent:true,opacity:.38,depthWrite:false,sizeAttenuation:true}));
  points.name='market-stall-steam';points.frustumCulled=false;scene.add(points);puffs.push({points,positions,x});
 }
 const dropCount=112,dropGeometry=new THREE.BufferGeometry(),dropPositions=new Float32Array(dropCount*2*3);
 dropGeometry.setAttribute('position',new THREE.BufferAttribute(dropPositions,3).setUsage(THREE.DynamicDrawUsage));
 const rain=new THREE.LineSegments(dropGeometry,new THREE.LineBasicMaterial({color:'#a9d7ed',transparent:true,opacity:.28,depthWrite:false}));
 rain.name='market-rain';rain.frustumCulled=false;rain.visible=false;scene.add(rain);
 hair.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
 crowd={places,body,head,armL,armR,hair,puffs,rain,dropPositions,strength:0,serial:0};
 return crowd;
}

export function reactMarketCrowd(kind='hit') {
 if(!crowd)return null;
 const now=performance.now(),duration=kind==='victory'?6500:kind==='ko'?6000:2600;
 crowdUntil=now+duration;crowdReaction=kind;crowd.serial=++crowdSerial;
 return {kind,serial:crowdSerial,until:crowdUntil};
}

export function marketMoodState() {
 return {variant:activeMarketVariant,crowdCount:crowd?.places.length||0,crowdCheering:!!crowd&&crowd.strength>.15,crowdReaction,crowdReactionSerial:crowdSerial,rain:activeMarketVariant==='hujan'};
}

export function updateMarketAtmosphere(timeSeconds, celebrating=false) {
 if(!crowd)return;
 const now=performance.now();if(now-lastAtmosphereUpdate<33)return;lastAtmosphereUpdate=now;
 const time=timeSeconds||0,p=marketMood[activeMarketVariant];
 const remaining=Math.max(0,crowdUntil-now);crowd.strength=celebrating?1:THREE.MathUtils.clamp(remaining/(crowdReaction==='hit'?800:1200),0,1);
 const dummy=new THREE.Object3D(),up=new THREE.Vector3(0,1,0),direction=new THREE.Vector3();
 for(let i=0;i<crowd.places.length;i++){
  const person=crowd.places[i],phase=person.phase,cheer=crowd.strength;
  const tempo=1.6+(i%5)*.29,sway=Math.sin(time*tempo+phase)*(.055+(i%3)*.018);
  const bob=Math.sin(time*(tempo*1.27)+phase)*(.026+(i%4)*.009)+Math.abs(Math.sin(time*(7.5+i%4)+phase))*cheer*.15;
  const lean=Math.sin(time*tempo+phase)*(.09+(i%3)*.025),px=person.x+sway;
  dummy.position.set(px,person.y+.24*person.scale+bob,person.z);dummy.rotation.set(0,0,lean);dummy.scale.setScalar(person.scale);dummy.updateMatrix();crowd.body.setMatrixAt(i,dummy.matrix);
  dummy.position.set(px-lean*.36,person.y+.63*person.scale+bob,person.z);dummy.updateMatrix();crowd.head.setMatrixAt(i,dummy.matrix);
  dummy.position.y+=.025*person.scale;dummy.updateMatrix();crowd.hair.setMatrixAt(i,dummy.matrix);
  for(let armIndex=0;armIndex<2;armIndex++){
   const side=armIndex===0?-1:1,mesh=armIndex===0?crowd.armL:crowd.armR;
   const wave=Math.sin(time*(tempo+1.1)+phase+armIndex*1.9);
   const idleRise=person.vendor?-.22+wave*.2:-.64+wave*.32;
   const rise=THREE.MathUtils.lerp(idleRise,1.0+wave*.18,cheer),spread=THREE.MathUtils.lerp(.5+wave*.22,.45+wave*.2,cheer);
   direction.set(side*spread,rise,.09*wave).normalize();dummy.position.set(px+side*.14*person.scale-lean*.18+direction.x*.17*person.scale,person.y+.45*person.scale+bob+direction.y*.17*person.scale,person.z+direction.z*.17);
   dummy.quaternion.setFromUnitVectors(up,direction);dummy.scale.setScalar(person.scale);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);
  }
 }
 crowd.body.instanceMatrix.needsUpdate=true;crowd.head.instanceMatrix.needsUpdate=true;crowd.armL.instanceMatrix.needsUpdate=true;crowd.armR.instanceMatrix.needsUpdate=true;crowd.hair.instanceMatrix.needsUpdate=true;
 for(const puff of crowd.puffs){
  for(let i=0;i<24;i++){
   const phase=(time*.32+i/24)%1,angle=i*2.399+time*.7;
   puff.positions[i*3]=puff.x+Math.cos(angle)*(.035+phase*.12);
   puff.positions[i*3+1]=1.76+phase*1.05;
   puff.positions[i*3+2]=-2.23+Math.sin(angle)*(.025+phase*.08);
  }
  puff.points.geometry.attributes.position.needsUpdate=true;
 }
 if(activeMarketVariant==='hujan'){
  const a=crowd.rain.geometry.attributes.position,array=a.array;
  for(let i=0;i<112;i++){
   const baseX=((i*37)%113)/112*16-8,baseZ=((i*53)%109)/109*8-5;
   const y=1.35+((((i*47)%101)/101*5.8-(time*7.8)%5.8)+5.8)%5.8;
   const n=i*6,slant=.11;
   array[n]=baseX;array[n+1]=y;array[n+2]=baseZ;
   array[n+3]=baseX+slant;array[n+4]=y-.24;array[n+5]=baseZ;
  }
  a.needsUpdate=true;
 }
 const bulbs=marketMood[activeMarketVariant].bulbColors||p.bulbs.map(c=>new THREE.Color(c));
 for(const bulb of stringBulbs){
  const color=bulbs[bulb.index%bulbs.length],pulse=.83+.17*Math.sin(time*2.1+bulb.index*1.7);
  bulb.material.color.copy(color).multiplyScalar(pulse);
 }
 for(let i=0;i<(marketLighting.lanterns||[]).length;i++)marketLighting.lanterns[i].material.emissiveIntensity=p.lanternPower*(.92+.08*Math.sin(time*1.7+i*1.6));
}
