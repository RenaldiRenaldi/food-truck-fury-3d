// Tier 2 Rocketbox casting.  The Tier 1 files remain in assets/models/tier1-fallback
// so a failed asset load can be diagnosed without losing the verified build.
export const roster = [
 {id:'taco',name:'Taco Titan',role:'Grappler',file:'rocketbox-sports-male-01',rig:'rocketbox-sports-male-01-mixamo',color:'#ff7a1a',hp:110,speed:.92,power:1.2,ult:'EL GRANDE FEAST',fx:'feast',sequence:['punch','launch','punch','cross'],seconds:[.4,.45,.4,.55]},
 {id:'ramen',name:'Ramen Ronin',role:'Rushdown',file:'rocketbox-male-adult-01',rig:'rocketbox-male-adult-01-mixamo',color:'#2868d8',hp:95,speed:1.42,power:.92,ult:'WHIRLWIND RAMEN',fx:'noodles',sequence:['punch','launch','punch','launch'],seconds:[.4,.45,.4,.65]},
 {id:'kebab',name:'Kebab Knight',role:'Grill duelist',file:'rocketbox-military-male-01',rig:'rocketbox-military-male-01-mixamo',color:'#cda447',hp:105,speed:1.12,power:1.08,ult:'SKEWER STORM',fx:'skewers',sequence:['punch','punch','launch','punch'],seconds:[.3,.3,.3,.65]},
 {id:'dessert',name:'Dessert Duchess',role:'Frost patissier',file:'rocketbox-chef-female-01',rig:'rocketbox-chef-female-01-mixamo',color:'#f58dc1',hp:90,speed:1.25,power:1,ult:'SUGAR RUSH',fx:'sugar',sequence:['punch','cross','punch','launch'],seconds:[.3,.3,.3,.65]},
 {id:'sashimi',name:'Sashimi Sensei',role:'Precision master',file:'rocketbox-construction-male-01',rig:'rocketbox-construction-male-01-mixamo',color:'#2e86de',hp:95,speed:1.2,power:1.12,ult:'OMAKASE',fx:'water',sequence:['punch','launch','punch'],seconds:[.45,.45,.75]},
 {id:'smoke',name:'Smokehouse Sam',role:'Heavy pitmaster',file:'rocketbox-male-adult-01-smoke',rig:'rocketbox-male-adult-01-mixamo',color:'#9a5a2e',hp:120,speed:.8,power:1.3,ult:'PITMASTER BEATDOWN',fx:'smoke',sequence:['punch','cross','punch','ult'],seconds:[.4,.4,.4,.95]}
];
