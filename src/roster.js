// Tier 2 Rocketbox casting.  The Tier 1 files remain in assets/models/tier1-fallback
// so a failed asset load can be diagnosed without losing the verified build.
export const roster = [
 {id:'taco',name:'Taco Titan',role:'Grappler',file:'rocketbox-sports-male-01',rig:'rocketbox-sports-male-01-mixamo',color:'#ff7a1a',hp:110,speed:.92,power:1.2,ult:'EL GRANDE FEAST',fx:'feast',sequence:['throw','launch','cross','ult'],seconds:[.7,.5,.5,.95]},
 {id:'ramen',name:'Ramen Ronin',role:'Rushdown',file:'rocketbox-male-adult-01',rig:'rocketbox-male-adult-01-mixamo',color:'#2868d8',hp:95,speed:1.42,power:.92,ult:'INFERNO RAMEN',fx:'noodles',sequence:['punch','cross','dash','roundhouse','ult'],seconds:[.35,.35,.35,.65,.95]},
 {id:'kebab',name:'Kebab Knight',role:'Grill duelist',file:'rocketbox-military-male-01',rig:'rocketbox-military-male-01-mixamo',color:'#cda447',hp:105,speed:1.12,power:1.08,ult:'SKEWER STORM',fx:'skewers',sequence:['dash','frontKick','cross','ult'],seconds:[.45,.6,.65,.95]},
 {id:'dessert',name:'Dessert Duchess',role:'Frost patissier',file:'rocketbox-chef-female-01',rig:'rocketbox-chef-female-01-mixamo',color:'#f58dc1',hp:90,speed:1.25,power:1,ult:'SUGAR RUSH',fx:'sugar',sequence:['jump','punch','launch','ult'],seconds:[.65,.45,.6,.95]},
 {id:'sashimi',name:'Sashimi Sensei',role:'Precision master',file:'rocketbox-construction-male-01',rig:'rocketbox-construction-male-01-mixamo',color:'#2e86de',hp:95,speed:1.2,power:1.12,ult:'OMAKASE',fx:'water',sequence:['block','cross','frontKick','ult'],seconds:[.45,.55,.7,.95]},
 {id:'smoke',name:'Smokehouse Sam',role:'Heavy pitmaster',file:'rocketbox-male-adult-01-smoke',rig:'rocketbox-male-adult-01-mixamo',color:'#9a5a2e',hp:120,speed:.8,power:1.3,ult:'SMOKEHOUSE INFERNO',fx:'smoke',sequence:['taunt','throw','launch','ult'],seconds:[.5,.7,.5,.95]}
];
