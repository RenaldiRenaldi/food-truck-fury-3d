import * as THREE from 'three';
let marketSign;
let marketLighting = null;
let crowd = null;
let activeMarketVariant = 'senja';
let crowdUntil = 0;
let crowdReaction = 'idle';
let crowdSerial = 0;
let lastAtmosphereUpdate = 0;
const _atmoDummy=new THREE.Object3D(),_atmoUp=new THREE.Vector3(0,1,0),_atmoDir=new THREE.Vector3();
const stringBulbs = [];
const marketMood = {
 senja: {
  background: '#3a2a2c', fog: '#5e4140', fogDensity: .027,
  sky: '#ffd7b7', ground: '#9a7f76', hemi: 1.12,
  key: '#ffd0a2', keyPower: 3.05, teal: '#55dfd0', tealPower: 66,
  warm: '#ff8c61', warmPower: 65, floor: '#353944', roughness: .78, metalness: .02,
  lantern: '#f27935', lanternPower: 1.25, bulbs: ['#ffbf69', '#ff699e', '#7effe7']
 },
 hujan: {
  background: '#111d32', fog: '#1b3048', fogDensity: .041,
  sky: '#a8c6e9', ground: '#8d9cb0', hemi: 1.08,
  key: '#9ab7e4', keyPower: 2.65, teal: '#62e7f2', tealPower: 78,
  warm: '#e78d79', warmPower: 49, floor: '#303a48', roughness: .26, metalness: .14,
  lantern: '#ea7a45', lanternPower: 1.05, bulbs: ['#9ceaff', '#74f3d8', '#ffb46e']
 },
 festival: {
  background: '#241139', fog: '#38204e', fogDensity: .022,
  sky: '#ffebce', ground: '#a595ad', hemi: 1.15,
  key: '#ffe2ae', keyPower: 3.4, teal: '#62f1d2', tealPower: 92,
  warm: '#ff9a55', warmPower: 84, floor: '#373744', roughness: .7, metalness: .06,
  lantern: '#ff8738', lanternPower: 1.65, bulbs: ['#ffcf65', '#ff5d9d', '#69f7ec']
 }
};
// Keep the decorative background placard inside the camera's safe horizontal
// frame as the fight travels. This changes scenery only, never the fight camera.
export function frameMarketSign(camera){
 if(!marketSign)return;
 marketSign.scale.setScalar(1);marketSign.position.set(0,1.95,-3.4);camera.updateMatrixWorld(true);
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
// World units are metres: adults 1.55–1.75, counters .95, stools .43,
// canopies 2.35, paper lanterns .40, road 11.8 across, shophouse storeys 2.8.
export function upgradeMarket(scene,box,lanterns=[]) {
 const sign=(text,x,y,z,color,w=2.5)=>{
  const c=document.createElement('canvas');c.width=1024;c.height=256;const g=c.getContext('2d');
  g.fillStyle='#18202b';g.fillRect(0,0,1024,256);g.strokeStyle=color;g.lineWidth=9;g.strokeRect(15,15,994,226);
  g.fillStyle=color;g.font='900 76px sans-serif';g.textAlign='center';g.fillText(text,512,153,940);
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;
  const m=new THREE.Mesh(new THREE.PlaneGeometry(w,w/4),new THREE.MeshBasicMaterial({map:t}));m.position.set(x,y,z);scene.add(m);return m;
 };
 marketSign=sign('NIGHT MARKET',0,2.05,-3.4,'#ffbc79',2.1);
 sign('FOOD FESTIVAL',-4.2,2.68,-8.2,'#e5cba0',1.9);
 // Fine aggregate is baked once, with no visible paver grid or arena ring.
 const asphalt=document.createElement('canvas');asphalt.width=asphalt.height=512;
 const ctx=asphalt.getContext('2d');ctx.fillStyle='#90959b';ctx.fillRect(0,0,512,512);
 let seed=711;const random=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
 for(let i=0;i<32000;i++){const v=110+Math.floor(random()*65);ctx.fillStyle=`rgb(${v},${v},${v})`;ctx.fillRect(random()*512,random()*512,1+random(),1+random());}
 const roadTexture=new THREE.CanvasTexture(asphalt);roadTexture.colorSpace=THREE.SRGBColorSpace;roadTexture.wrapS=roadTexture.wrapT=THREE.RepeatWrapping;roadTexture.repeat.set(10,7.5);roadTexture.anisotropy=4;
 const floor=scene.getObjectByName('night-market-asphalt');floor.material.map=roadTexture;floor.material.needsUpdate=true;
 for(const x of [-5.9,5.9]){
  box('concrete-pavement',[2.5,.14,34],[x+(x<0?-1.3:1.3),.045,-8],'#77787d');
  box('raised-curb',[.16,.17,34],[x,.06,-8],'#a0a19d');
  box('road-edge-paint',[.09,.006,34],[x+(x<0?.28:-.28),-.015,-8],'#dbd5b6');
 }
 for(let z=-22;z<8;z+=3.2)box('worn-centre-dash',[.12,.006,1.55],[0,-.014,z],'#d4c6a1');
 for(const x of [-5.2,5.2]){
  box('drain-grate',[.65,.012,.28],[x,.139,-3.73],'#353f48');
  for(let j=0;j<7;j++)box('drain-slot',[.035,.014,.24],[x-.25+j*.08,.148,-3.73],'#161d26');
 }
 const cylinder=(name,r,h,x,y,z,color,segments=12)=>{
  const m=new THREE.Mesh(new THREE.CylinderGeometry(r,r,h,segments),new THREE.MeshStandardMaterial({color,roughness:.68}));m.name=name;m.position.set(x,y,z);scene.add(m);return m;
 };
 const wire=(name,points,color='#242b38')=>{const m=new THREE.Line(new THREE.BufferGeometry().setFromPoints(points),new THREE.LineBasicMaterial({color}));m.name=name;scene.add(m);};
 // Separate narrow shophouses leave the sky visible above an irregular roofline.
 const facades=['#5b7479','#896c61','#717c69','#6b6681','#8a795e','#496b70'];
 for(const side of [-1,1])for(let i=0;i<5;i++){
  const x=side*(7.6+i*.12),z=-5.8-i*3.8,h=5.6+(i%3)*.32;
  box('shophouse',[3.35,h,3.65],[x,h/2,z],facades[(i+(side>0?2:0))%6]);
  box('roof-coping',[3.5,.14,3.8],[x,h+.07,z],'#a09a90');
  box('shop-roller-shutter',[2.6,2,.06],[x,1.15,z+1.85],'#39464c');
  for(let j=0;j<8;j++)box('shutter-slat',[2.58,.025,.04],[x,.35+j*.23,z+1.89],'#657076');
  for(const wx of [-.83,.83])for(const y of [3.1,4.65]){
   box('window-frame',[.98,1.10,.10],[x+wx,y,z+1.86],'#253544');
   box('window-glass',[.78,.92,.04],[x+wx,y,z+1.93],(i+Math.floor(y))%3?'#b19b6b':'#405b70');
   box('window-mullion',[.045,.94,.05],[x+wx,y,z+1.96],'#34414a');
  }
  box('balcony-slab',[3.15,.12,.55],[x,2.48,z+2.05],'#a69c87');
  box('balcony-rail',[3.1,.055,.055],[x,2.94,z+2.28],'#283d49');
  for(let j=0;j<8;j++)box('balcony-picket',[.035,.46,.035],[x-1.4+j*.4,2.71,z+2.28],'#283d49');
  for(const y of [3.1,4.65])for(const dz of [-1.05,1.05]){
   box('street-facing-window-frame',[.10,1.10,.98],[x-side*1.71,y,z+dz],'#253544');
   box('street-facing-window-glass',[.04,.92,.78],[x-side*1.78,y,z+dz],i%3?'#b19b6b':'#405b70');
   box('street-facing-window-mullion',[.05,.94,.045],[x-side*1.81,y,z+dz],'#34414a');
  }
  box('street-facing-floor-band',[.12,.12,3.65],[x-side*1.73,2.5,z],'#a69c87');
  sign(['TEA HOUSE','COFFEE SHOP','GROCERY','NIGHT KITCHEN'][i%4],x,2.05,z+1.98,'#e3c28a',2.2);
 }
 const cart=(x,z,index)=>{
  const red=index%2===0,color=red?'#b9553d':'#287f7c';
  box('street-cart-body',[2.15,.70,.94],[x,.65,z],color,{roughness:.6});
  box('cart-counter',[2.35,.09,1.12],[x,1.02,z+.05],'#acb9b5',{metalness:.6,roughness:.34});
  box('cart-service-interior',[1.92,.65,.08],[x,1.43,z-.40],'#233340');
  for(const dx of [-.82,.82]){
   const wheel=cylinder('cart-wheel',.21,.13,x+dx,.27,z+.46,'#252735');wheel.rotation.x=Math.PI/2;
   cylinder('tent-upright',.032,2.28,x+dx,1.29,z-.35,'#c1b395');
  }
  // Two sloping fabric roof halves form a real tent silhouette.
  for(const dz of [-1,1]){
   const roof=box('fabric-canopy',[2.65,.055,.87],[x,2.40,z+dz*.38],color);roof.rotation.x=dz*.26;
   box('striped-valance',[2.65,.18,.05],[x,2.19,z+dz*.80],color);
   for(let j=0;j<9;j++)box('canopy-trim',[.14,.18,.057],[x-1.16+j*.29,2.19,z+dz*.80],'#e8dbb5');
  }
  sign(['CHICKEN SATAY','HOT NOODLES','GRILLED TAKO','FRESH ICE'][index%4],x,1.84,z+.50,'#ffe2a6',1.45);
  for(let j=0;j<3;j++){
   cylinder('food-bowl',.105,.09,x-.57+j*.43,1.105,z+.28,'#efe1bf');
   cylinder('bowl-food',.083,.016,x-.57+j*.43,1.16,z+.28,'#c28b45');
  }
  cylinder('stock-pot',.20,.26,x+.70,1.20,z-.08,'#a3acb0');
  cylinder('pot-lid',.22,.035,x+.70,1.35,z-.08,'#bdc7c9');
  // Ribbed round paper lantern, 38 cm tall, dark caps and tassel.
  const lx=x-1.02,ly=1.88,lz=z+.69;
  const lamp=new THREE.Mesh(new THREE.SphereGeometry(.20,14,12),new THREE.MeshStandardMaterial({color:'#ed9e52',emissive:'#f27935',emissiveIntensity:1.25,roughness:.7}));lamp.scale.set(1,1.12,1);lamp.position.set(lx,ly,lz);lamp.name='paper-lantern';scene.add(lamp);lanterns.push(lamp);
  for(const dy of [-.21,.21])cylinder('lantern-cap',.075,.04,lx,ly+dy,lz,'#533f36');
  for(const dy of [-.12,0,.12]){const r=Math.sqrt(.20**2-(dy/1.12)**2);const ring=new THREE.Mesh(new THREE.TorusGeometry(r,.009,4,20),new THREE.MeshStandardMaterial({color:'#9a5c39',roughness:.8}));ring.rotation.x=Math.PI/2;ring.position.set(lx,ly+dy,lz);scene.add(ring);}
  wire('lantern-hanger',[new THREE.Vector3(lx,2.22,lz),new THREE.Vector3(lx,ly+.23,lz)]);
  cylinder('lantern-tassel',.014,.14,lx,ly-.31,lz,'#b65835',6);
 };
 // Rows on both flanks, turning away along the street rather than one rear wall.
 for(const side of [-1,1])for(let i=0;i<5;i++)cart(side*(4.6+i*.10),-4.8-i*3.5,(side<0?0:1)+i*2);

 const stool=(x,z,color)=>{
  box('plastic-stool-seat',[.35,.07,.34],[x,.46,z],color,{roughness:.58});
  for(const dx of [-.12,.12])for(const dz of [-.12,.12])box('plastic-stool-leg',[.045,.37,.045],[x+dx,.24,z+dz],color);
  box('stool-foot-brace',[.28,.03,.03],[x,.18,z+.12],color);
 };
 for(const side of [-1,1])for(let i=0;i<3;i++)stool(side*(3.35+(i%2)*.48),-4.25-i*2.7,i%2?'#479888':'#c66554');
 // Arena dressing: crates, barrels, A-frame menu boards, neon under-canopy
 // strips and rain-slick puddles give the street depth without new shadows.
 for(const side of [-1,1])for(let i=0;i<4;i++){
  const x=side*(3.55+(i%2)*.55),z=-3.4-i*3.1;
  box('wooden-crate',[.52,.42,.52],[x,.21,z],i%2?'#8a6a4a':'#77563c',{roughness:.85});
  box('crate-slat',[.54,.07,.54],[x,.34,z],'#5d4630');
  const barrel=cylinder('oil-barrel',.24,.62,x+side*.62,.31,z-.5,['#31556b','#7a3b34','#3f6b57','#6b5a31'][i%4],14);
  cylinder('barrel-rim',.25,.04,x+side*.62,.55,z-.5,'#2c2f36',14);
 }
 for(const side of [-1,1]){
  const board=box('a-frame-menu',[.62,.85,.05],[side*2.95,.43,-2.55],'#26313d');board.rotation.x=-.18;board.rotation.y=side*-.35;
  sign(side<0?'MENU':'SPECIAL',side*2.95,.52,-2.50,'#ffd98a',.55);
  const strip=box('neon-canopy-strip',[2.5,.035,.035],[side*4.6,2.02,-4.05],side<0?'#ff6e9b':'#69e7d8');strip.material=new THREE.MeshBasicMaterial({color:side<0?'#ff6e9b':'#69e7d8',toneMapped:false});
 }
 for(const [x,z,r] of [[-1.8,-1.6,.85],[2.1,-2.4,1.05],[.4,-4.6,1.3],[-2.6,-5.8,.9]]){
  const puddle=new THREE.Mesh(new THREE.CircleGeometry(r,24),new THREE.MeshBasicMaterial({color:'#5d7d99',transparent:true,opacity:.20,depthWrite:false}));
  puddle.rotation.x=-Math.PI/2;puddle.position.set(x,-.008,z);puddle.scale.y=.45;puddle.name='rain-puddle';scene.add(puddle);
 }
 // Distant skyline silhouettes close the street vista.
 for(let i=0;i<9;i++){const h=3.4+((i*37)%5)*.85;box('distant-skyline',[2.6,h,1],[-11+i*2.75,h/2,-24],'#232c42');}
 // Utility poles, cross-street festoons and service cables at plausible heights.
 for(const x of [-6.2,6.2]){
  cylinder('street-utility-pole',.065,3.25,x,1.625,-3.6,'#59616c');
  box('pole-foot',[.20,.18,.20],[x,.09,-3.6],'#70777b');
 }
 for(let row=0;row<3;row++){
  const z=-5.4-row*4.3,points=[];
  for(let j=0;j<=36;j++){const x=-9+j*.5;points.push(new THREE.Vector3(x,2.95+row*.16-.35*(1-(x/9)**2),z));}
  wire('overhead-festoon-cable',points);
  for(let j=0;j<19;j++){
   const x=-8.55+j*.95,y=2.95+row*.16-.35*(1-(x/9)**2);
   const mat=new THREE.MeshBasicMaterial({color:j%2?'#ffce6a':'#ff6e9b',toneMapped:false});
   const bulb=new THREE.Mesh(new THREE.SphereGeometry(.047,8,6),mat);bulb.position.set(x,y-.10,z);scene.add(bulb);stringBulbs.push({material:mat,index:j+row});
   wire('bulb-drop',[new THREE.Vector3(x,y,z),new THREE.Vector3(x,y-.07,z)]);
  }
 }
 wire('overhead-utility-cable',[new THREE.Vector3(-14,5.7,-8),new THREE.Vector3(0,5.0,-8),new THREE.Vector3(14,5.7,-8)]);
 // Larger paper globes hang above the street between the small festoon bulbs.
 for(let row=0;row<3;row++)for(let j=0;j<7;j++){
  const x=-4.8+j*1.6,z=-7.5-row*4.3,y=2.78+row*.16;
  const color=['#e6ad4f','#c96a60','#709d96','#bd86b3'][j%4];
  const lamp=new THREE.Mesh(new THREE.SphereGeometry(.20,14,12),new THREE.MeshStandardMaterial({color,emissive:color,emissiveIntensity:.65,roughness:.8}));
  lamp.scale.y=1.12;lamp.position.set(x,y,z);lamp.name='overhead-paper-lantern';scene.add(lamp);lanterns.push(lamp);
  wire('paper-lantern-cable',[new THREE.Vector3(x,y+.22,z),new THREE.Vector3(x,3.02+row*.16,z)]);
  for(const dy of [-.21,.21])cylinder('paper-lantern-cap',.075,.035,x,y+dy,z,'#5b4535');
  for(const dy of [-.12,0,.12]){const r=Math.sqrt(.20**2-(dy/1.12)**2),ring=new THREE.Mesh(new THREE.TorusGeometry(r,.008,4,18),new THREE.MeshStandardMaterial({color:'#77593d'}));ring.rotation.x=Math.PI/2;ring.position.set(x,y+dy,z);scene.add(ring);}
 }
 const envScene=new THREE.Scene();envScene.background=new THREE.Color('#696275');
 const card=new THREE.Mesh(new THREE.PlaneGeometry(8,8),new THREE.MeshBasicMaterial({color:'#fff0d1'}));card.position.set(-3,5,2);card.lookAt(0,0,0);envScene.add(card);
 return envScene;
}

// A fixed, seeded sky panorama: dusk-lit cloud banks stay in world space as
// the camera moves. One background sample, no transparent cloud-card layers.
const marketSkies = new Map();
function marketSky(mood) {
 if(marketSkies.has(mood))return marketSkies.get(mood);
 const c=document.createElement('canvas');c.width=2048;c.height=1024;
 const g=c.getContext('2d'),rain=mood==='hujan',night=mood==='festival';
 let seed=47219;const random=()=>((seed=(seed*1664525+1013904223)>>>0)/4294967296);
 const gradient=g.createLinearGradient(0,0,0,1024);
 for(const [stop,color]of (rain?[[0,'#101e38'],[.42,'#273750'],[.49,'#657082'],[.54,'#887d85'],[1,'#343448']]:night?[[0,'#101a3c'],[.43,'#202e59'],[.48,'#51466c'],[.53,'#a86a80'],[.57,'#d99384'],[1,'#443148']]:[[0,'#16233f'],[.30,'#2f3d61'],[.36,'#6d4452'],[.40,'#8f4351'],[.43,'#b2545c'],[.46,'#d97168'],[.49,'#ef9270'],[.53,'#ffb184'],[.58,'#f6a97e'],[.64,'#e39a7a'],[1,'#4a3430']])){gradient.addColorStop(stop,color);}
 g.fillStyle=gradient;g.fillRect(0,0,c.width,c.height);
 // Stars sit behind clouds; rain intentionally hides the celestial layer.
 if(!rain)for(let i=0;i<(night?460:235);i++){
  const x=random()*2048,y=360+random()*140,r=.35+random()*.45;
  g.fillStyle=`rgba(255,240,214,${(.25+random()*.55)*(1-(y-360)/250)})`;g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill();
 }
 // Warm horizon wash keeps the low sky from reading as flat violet.
 const glow=g.createLinearGradient(0,405,0,525);
 glow.addColorStop(0,rain?'rgba(120,140,165,0)':night?'rgba(200,120,130,0)':'rgba(255,170,125,0)');
 glow.addColorStop(.7,rain?'rgba(150,165,185,.20)':night?'rgba(220,140,145,.28)':'rgba(255,175,130,.38)');
 glow.addColorStop(1,rain?'rgba(90,105,125,.10)':night?'rgba(110,70,95,.10)':'rgba(150,80,95,.10)');
 g.fillStyle=glow;g.fillRect(0,405,2048,120);
 // Concentrate low cloud banks at 4–14 degrees elevation: the fight camera
 // sees this narrow panorama band above the street, not the zenith.
 for(let i=0;i<(rain?68:night?48:0);i++){
  const x=i<6?[1300,1390,1480,1610,1690,1780][i]:random()*2248-100,y=i<6?[432,420,408,428,414,426][i]:392+random()*74,w=i<6?150+random()*60:80+random()*150,h=i<6?20+random()*8:(night?8:12)+random()*(night?13:20);
  const cloud=g.createLinearGradient(0,y-h,0,y+h);
  cloud.addColorStop(0,rain?'#5a6678':night?'#4a4368':'#e7b2b8');
  cloud.addColorStop(.5,rain?'#8d99a8':night?'#8a6f92':'#f6c9cc');
  cloud.addColorStop(.75,rain?'#b3bbc5':night?'#c98fa2':'#ffdcda');
  cloud.addColorStop(.92,rain?'#d3d7dc':night?'#e8b0b2':'#ffe9e2');
  cloud.addColorStop(1,rain?'#e2e4e6':night?'#ffd4bc':'#fff4e8');
  g.globalAlpha=rain?.75:.95;g.fillStyle=cloud;g.beginPath();g.moveTo(x-w/2,y+h*.3);
  g.bezierCurveTo(x-w*.6,y-h*.1,x-w*.3,y-h*.4,x-w*.26,y-h*.25);
  g.bezierCurveTo(x-w*.24,y-h*1.4,x-w*.02,y-h*1.5,x+w*.06,y-h*.65);
  g.bezierCurveTo(x+w*.22,y-h*1.15,x+w*.34,y-h*.5,x+w*.32,y-h*.12);
  g.bezierCurveTo(x+w*.62,y-h*.35,x+w*.57,y+h*.4,x+w*.4,y+h*.5);
  g.bezierCurveTo(x+w*.1,y+h*.9,x-w*.3,y+h*.55,x-w/2,y+h*.3);g.fill();
 }
 if(!rain&&!night){
  // Dusk cloud banks with crisp edges, drawn inside the band the fight camera
  // actually sees (v .47-.58, canvas y 430-543): a flat shaded base, a pink
  // body and a lit crown, so they read as clouds rather than a brighter sky.
  const bank=(x,y,w,h)=>{
   const base=y+h*.30,puffs=[[-.34,.06,.26,.40],[-.16,-.22,.25,.58],[.02,-.34,.22,.66],[.21,-.16,.24,.50],[.38,.02,.18,.34]];
   const layer=(dy,scale,color)=>{
    g.fillStyle=color;g.beginPath();
    for(const [dx,py,rx,ry] of puffs)g.ellipse(x+dx*w,base+py*h+dy,Math.max(1,rx*w*scale),Math.max(1,ry*h*scale),0,0,Math.PI*2);
    g.rect(x-w*.5,base+dy-h*.05,w,h*.05);g.fill();
   };
   layer(h*.11,1,'#a85b68');
   layer(h*.02,1,'#dc8f95');
   layer(-h*.10,.82,'#f4bfbc');
   layer(-h*.20,.55,'#ffe6da');
  };
  const banks=[[1365,456,170,22],[1580,438,200,26],[1730,460,120,16]];
  for(let x=90;x<2048;x+=260+random()*160)banks.push([x,432+random()*30,130+random()*90,16+random()*8]);
  for(const [x,y,w,h] of banks.sort((a,b)=>a[1]-b[1]))bank(x,y,w,h);
 }
 g.globalAlpha=1;
 if(!rain){
  // The crescent is cut out on its own transparent layer, preserving the sky.
  const moon=document.createElement('canvas');moon.width=moon.height=100;const m=moon.getContext('2d');
  m.fillStyle='#fff1c8';m.beginPath();m.arc(48,50,25,0,Math.PI*2);m.fill();
  m.globalCompositeOperation='destination-out';m.beginPath();m.arc(38,42,24,0,Math.PI*2);m.fill();
  g.shadowColor='#ffdbaf';g.shadowBlur=12;g.drawImage(moon,1465,448,32,32);g.shadowBlur=0;
 }
 // Two continuous ridges sit behind the distant street and shophouses.
 // Seeded asymmetric peaks avoid a repetitive sawtooth horizon. The dusk
 // ridge stays low enough that the cloud bank reads above it in the fight
 // camera band (the camera only sees roughly 10 degrees above the horizon).
 for(let layer=0;layer<2;layer++){
  g.fillStyle=rain?(layer?'#34394b':'#54596b'):night?(layer?'#292c46':'#4c4563'):(layer?'#2a2130':'#453248');
  g.beginPath();g.moveTo(0,610);
  for(let x=0;x<=2048;x+=16){
   const y=((rain||night)?500:548)+layer*14-((rain||night)?38:96)*Math.pow(.5+.5*Math.sin(x*.018+layer*2),3)-((rain||night)?18:34)*Math.pow(.5+.5*Math.sin(x*.037+1),5);
   g.lineTo(x,y);
  }
  g.lineTo(2048,650);g.lineTo(0,650);g.closePath();g.fill();
 }
 const texture=new THREE.CanvasTexture(c);texture.colorSpace=THREE.SRGBColorSpace;
 marketSkies.set(mood,texture);return texture;
}

export function setMarketVariant(name, targets) {
 if(targets)marketLighting=targets;
 if(!marketMood[name]||!marketLighting)return activeMarketVariant;
 activeMarketVariant=name;
 const p=marketMood[name],{scene,hemi,keyLight,tealLight,warmLight,floorMaterial}=marketLighting;
 scene.background=new THREE.Color(p.background);
 let sky=scene.getObjectByName('market-sky');
 if(!sky){sky=new THREE.Mesh(new THREE.SphereGeometry(45,32,16),new THREE.MeshBasicMaterial({side:THREE.BackSide,depthWrite:false,fog:false}));sky.name='market-sky';sky.renderOrder=-100;scene.add(sky);}
 sky.material.map=marketSky(name);sky.material.needsUpdate=true;scene.fog.color.set(p.fog);scene.fog.density=p.fogDensity;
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
 // Full-height visitors stand on the pavement, separated from the fight lane.
 const places=[];
 for(const side of [-1,1])for(let i=0;i<8;i++)places.push({x:side*(3.10+(i%2)*.50),z:-3.9-Math.floor(i/2)*2.3,y:0,scale:1.30+(i%4)*.045,phase:(i+(side>0?8:0))*1.71});
 for(const side of [-1,1])for(let i=0;i<3;i++)places.push({x:side*(5.85+(i%2)*.43),z:-3.8-i*3.5,y:0,scale:1.33+(i%3)*.05,phase:(i+16)*1.31});
 for(const side of [-1,1])places.push({x:side*4.6,z:-5.35,y:0,scale:1.40,phase:side+25,vendor:true});
 for(let i=0;i<3;i++)places.push({x:-1.2+i*1.2,z:-11.2-i*2.4,y:0,scale:1.35,phase:i*3.1,walker:true});
 for(const person of places)person.y+=.42*person.scale;
 const legs=new THREE.InstancedMesh(new THREE.CylinderGeometry(.065,.055,.42,6),new THREE.MeshStandardMaterial({color:'#ffffff',roughness:.9}),places.length*2);
 legs.name='market-crowd-trousers';legs.castShadow=false;legs.receiveShadow=false;legs.frustumCulled=false;legs.instanceMatrix.setUsage(THREE.DynamicDrawUsage);scene.add(legs);
 const body=new THREE.InstancedMesh(new THREE.CylinderGeometry(.14,.18,.48,7),new THREE.MeshStandardMaterial({color:'#ffffff',roughness:.82}),places.length);
 const head=new THREE.InstancedMesh(new THREE.SphereGeometry(.13,9,7),new THREE.MeshStandardMaterial({color:'#ffffff',roughness:.88}),places.length);
 const armL=new THREE.InstancedMesh(new THREE.CylinderGeometry(.045,.06,.36,6),new THREE.MeshStandardMaterial({color:'#ffffff',roughness:.84}),places.length);
 const armR=new THREE.InstancedMesh(new THREE.CylinderGeometry(.045,.06,.36,6),armL.material,places.length);
 const hair=new THREE.InstancedMesh(new THREE.SphereGeometry(.134,9,6,0,Math.PI*2,0,Math.PI*.44),new THREE.MeshStandardMaterial({color:'#ffffff',roughness:.95}),places.length);
 for(const [mesh,name]of [[body,'market-crowd-body'],[head,'market-crowd-head'],[armL,'market-crowd-left-arm'],[armR,'market-crowd-right-arm'],[hair,'market-crowd-hair']]){
  mesh.name=name;mesh.castShadow=false;mesh.receiveShadow=false;mesh.frustumCulled=false;scene.add(mesh);
 }
 // Shared transparent facial decal: eyes with highlights, brows and a curved smile.
 // One instanced draw for all faces; no external assets or per-person materials.
 const faceCanvas=document.createElement('canvas');faceCanvas.width=faceCanvas.height=128;
 const faceInk=faceCanvas.getContext('2d');faceInk.fillStyle='#221419';
 // Big friendly eyes with a catchlight survive at arena distance.
 for(const x of [35,93]){faceInk.beginPath();faceInk.ellipse(x,46,10,13,0,0,Math.PI*2);faceInk.fill();faceInk.fillRect(x-12,23,23,5);}
 faceInk.fillStyle='#fff8e8';for(const x of [37,95]){faceInk.beginPath();faceInk.arc(x,42,3.6,0,Math.PI*2);faceInk.fill();}
 // Rosy cheeks and one broad open smile read as a face, not a blank disc.
 faceInk.fillStyle='rgba(226,120,110,.55)';for(const x of [22,106]){faceInk.beginPath();faceInk.arc(x,72,9,0,Math.PI*2);faceInk.fill();}
 faceInk.fillStyle='#5b2a2a';faceInk.beginPath();faceInk.arc(64,66,31,.18,Math.PI-.18);faceInk.lineTo(64,66);faceInk.fill();
 faceInk.fillStyle='#fff1e0';faceInk.beginPath();faceInk.arc(64,66,26,.22,Math.PI-.22);faceInk.lineTo(64,66);faceInk.fill();
 const faceMap=new THREE.CanvasTexture(faceCanvas);faceMap.colorSpace=THREE.SRGBColorSpace;
 const face=new THREE.InstancedMesh(new THREE.PlaneGeometry(.225,.205),new THREE.MeshBasicMaterial({map:faceMap,transparent:true,depthWrite:false}),places.length);face.material.toneMapped=false;
 const brim=new THREE.InstancedMesh(new THREE.CylinderGeometry(.18,.18,.025,10),new THREE.MeshStandardMaterial({color:'#ffffff',roughness:.85}),places.length);
 const jackets=['#ee8767','#78abd9','#efca75','#b499db','#67c6b0','#db85ac','#eee3cd'];
 const skins=['#dca77f','#f0c5a0','#a86e52','#f1cbb1','#80503e'];
 const pants=['#bba17c','#7898b6','#b0b6ad','#9580a8','#597e77','#d9c8a4'];
 for(let i=0;i<places.length;i++){
  const person=places[i],skin=skins[(i*3)%skins.length];
  person.idle=i%5;person.hat=person.vendor||i%4===0;person.shorts=i%3===0;
  body.setColorAt(i,new THREE.Color(person.vendor?'#fff1d5':jackets[i%jackets.length]));
  for(const mesh of [head,armL,armR])mesh.setColorAt(i,new THREE.Color(skin));
  for(let l=0;l<2;l++)legs.setColorAt(i*2+l,new THREE.Color(person.shorts?skin:pants[i%pants.length]));
  const hairColor=person.hat?jackets[(i+2)%jackets.length]:['#302432','#78513a','#c7a16b','#594136'][i%4];
  hair.setColorAt(i,new THREE.Color(person.vendor?'#fff1d5':hairColor));brim.setColorAt(i,new THREE.Color(hairColor));
 }
 for(const [mesh,name]of [[face,'market-crowd-smiling-face'],[brim,'market-crowd-hat-brim']]){mesh.name=name;mesh.frustumCulled=false;scene.add(mesh);}
 for(const mesh of [body,head,armL,armR,hair,face,brim])mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

 // Feathered alpha eliminates the square points of the previous steam.
 const steamCanvas=document.createElement('canvas');steamCanvas.width=steamCanvas.height=64;
 const steamContext=steamCanvas.getContext('2d'),gradient=steamContext.createRadialGradient(32,32,0,32,32,32);
 gradient.addColorStop(0,'rgba(255,255,255,.65)');gradient.addColorStop(.4,'rgba(255,255,255,.32)');gradient.addColorStop(1,'rgba(255,255,255,0)');
 steamContext.fillStyle=gradient;steamContext.fillRect(0,0,64,64);
 const steamMap=new THREE.CanvasTexture(steamCanvas);
 const puffs=[];
 for(const x of [-4.6,4.6]){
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
 crowd={places,legs,body,head,armL,armR,hair,face,brim,puffs,rain,dropPositions,strength:0,serial:0};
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
 const dummy=_atmoDummy,up=_atmoUp,direction=_atmoDir;dummy.quaternion.identity();dummy.rotation.set(0,0,0);
 for(let i=0;i<crowd.places.length;i++){
  const person=crowd.places[i],phase=person.phase;
  // Each visitor has a different spontaneous cheer window and idle verb.
  // Events amplify that activity; they are never required to start it.
  const cycle=(time+phase*2.7)%(7.4+(i%5)*.83);
  const spontaneous=cycle<1.5?Math.sin(cycle/1.5*Math.PI)*.65:0;
  const cheer=Math.max(crowd.strength*(.72+(i%4)*.09),spontaneous);
  const tempo=1.6+(i%5)*.29,sway=Math.sin(time*tempo+phase)*(.035+(i%3)*.014);
  const hop=(person.idle===3||cheer>.7)?Math.max(0,Math.sin(time*(4.5+i%3)+phase))*(.035+cheer*.14):0;
  const bob=Math.sin(time*(tempo*1.27)+phase)*.012+hop;
  const lean=Math.sin(time*tempo+phase)*(.055+(i%3)*.02);
  const travel=person.walker?Math.sin(time*.23+phase)*2.35:0,px=person.x+sway+travel;
  for(let leg=0;leg<2;leg++){
   const stride=person.walker?Math.sin(time*4.2+phase+leg*Math.PI)*.24:0;
   dummy.position.set(px+(leg?1:-1)*.085*person.scale,person.y-.21*person.scale+Math.max(0,stride)*.08+hop,person.z+stride);
   dummy.rotation.set(stride*.5,0,0);dummy.scale.setScalar(person.scale);dummy.updateMatrix();crowd.legs.setMatrixAt(i*2+leg,dummy.matrix);
  }
  dummy.position.set(px,person.y+.24*person.scale+bob,person.z);dummy.rotation.set(0,0,lean);dummy.scale.setScalar(person.scale);dummy.updateMatrix();crowd.body.setMatrixAt(i,dummy.matrix);
  const yaw=person.idle===4?Math.sin(time*.9+phase)*.55:Math.sin(time*.6+phase)*.12;
  dummy.position.set(px-lean*.36,person.y+.63*person.scale+bob,person.z);dummy.rotation.set(0,yaw,lean);dummy.updateMatrix();crowd.head.setMatrixAt(i,dummy.matrix);
  dummy.translateZ(.142*person.scale);dummy.updateMatrix();crowd.face.setMatrixAt(i,dummy.matrix);
  dummy.translateZ(-.142*person.scale);dummy.translateY((person.hat?.10:.035)*person.scale);
  dummy.scale.set(person.scale*(i%3===1?1.12:1),person.scale*(person.hat?1.25:i%3===1?1.45:.85),person.scale);dummy.updateMatrix();crowd.hair.setMatrixAt(i,dummy.matrix);
  dummy.scale.setScalar(person.hat?person.scale:0);dummy.updateMatrix();crowd.brim.setMatrixAt(i,dummy.matrix);
  for(let armIndex=0;armIndex<2;armIndex++){
   const side=armIndex===0?-1:1,mesh=armIndex===0?crowd.armL:crowd.armR;
   const wave=Math.sin(time*(tempo+1.1)+phase+armIndex*1.9),second=Math.sin(time*(tempo*.79)+phase*1.7+armIndex*2.3);
   // Every visitor keeps a different idle verb, and none parks an arm in a
   // stiff horizontal T-pose: arms hang, point forward or reach up.
   let rise=-.78+wave*.10,spread=.26+second*.08,forward=.06+.05*wave;
   const idle=person.idle;
   if(idle===0){rise=armIndex===0?-.62+wave*.08:-.24+wave*.24;spread=.34;forward=.14+.12*wave;} // hip + loose wave
   else if(idle===1){rise=.28+wave*.12;spread=-.34;forward=.86+wave*.06;} // clap in front
   else if(idle===2){rise=armIndex===i%2?1.02+wave*.16:-.58;spread=armIndex===i%2?.26:.38;forward=armIndex===i%2?.20:.10;} // one arm up
   else if(idle===3){rise=.70+wave*.20;spread=.48+second*.14;forward=.24;} // both arms up, bouncing
   else {rise=armIndex===0?.10+wave*.12:-.70;spread=armIndex===0?.20:.38;forward=armIndex===0?.80:.08;} // point and talk
   if(person.vendor){rise=-.46+wave*.14;spread=.32;forward=.54;} // wipe the counter
   if(person.walker){rise=-.72+wave*.08;spread=.22;forward=armIndex?.30:-.30;} // walk swing
   if(cheer>.05){
    const clap=idle===1;
    rise=THREE.MathUtils.lerp(rise,clap?.52+wave*.16:1.06+wave*.22,cheer);
    spread=THREE.MathUtils.lerp(spread,clap?-.10:.40+second*.18,cheer);
    forward=THREE.MathUtils.lerp(forward,clap?.92:.14+wave*.10,cheer);
   }
   direction.set(side*spread,rise,forward);
   // Never leave a visitor's arm parked horizontally sideways: push the
   // remaining near-horizontal arms up into a wave or down to the hip.
   if(Math.abs(direction.y)<.32&&Math.abs(direction.z)<.50)direction.y=direction.y<0?-.34:.34;
   direction.normalize();dummy.position.set(px+side*.14*person.scale-lean*.18+direction.x*.17*person.scale,person.y+.45*person.scale+bob+direction.y*.17*person.scale,person.z+direction.z*.17);
   dummy.quaternion.setFromUnitVectors(up,direction);dummy.scale.setScalar(person.scale);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);
  }
 }
 crowd.legs.instanceMatrix.needsUpdate=true;crowd.body.instanceMatrix.needsUpdate=true;crowd.head.instanceMatrix.needsUpdate=true;crowd.armL.instanceMatrix.needsUpdate=true;crowd.armR.instanceMatrix.needsUpdate=true;crowd.hair.instanceMatrix.needsUpdate=true;crowd.face.instanceMatrix.needsUpdate=true;crowd.brim.instanceMatrix.needsUpdate=true;
 for(const puff of crowd.puffs){
  for(let i=0;i<24;i++){
   const phase=(time*.32+i/24)%1,angle=i*2.399+time*.7;
   puff.positions[i*3]=puff.x+Math.cos(angle)*(.035+phase*.12);
   puff.positions[i*3+1]=1.36+phase*.75;
   puff.positions[i*3+2]=-4.88+Math.sin(angle)*(.025+phase*.08);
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
