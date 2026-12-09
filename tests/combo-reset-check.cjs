// Exercise the actual timeout expressions, including a negative control using
// the old reset. The browser suite separately proves ten timestamped impacts.
const fs=require('fs'),vm=require('vm'),assert=require('assert');
const source=fs.readFileSync('src/main.js','utf8').split('\n');
const player=source.find(l=>l.includes('if(combo &&'));
const rival=source.find(l=>l.includes('if(this.synergy<100&&this.combo<10&&this.stage'));
assert(player&&rival,'Both combo timeout paths must be examined');
for(const [ready,ultimateStage,expected]of [[false,-1,0],[true,-1,10],[false,0,10]]){
 const s={combo:10,ready,ultimateStage,gameTime:2,lastImpact:0};vm.runInNewContext(player,s);assert.equal(s.combo,expected);
}
for(const [synergy,combo,stage,expected]of [[0,9,-1,0],[0,10,-1,10],[100,7,-1,7],[0,7,0,7]]){
 const actor={synergy,combo,stage,lastImpact:0};vm.runInNewContext('(function(){'+rival+'}).call(actor)',{actor,gameTime:2});assert.equal(actor.combo,expected);
}
const old={combo:10,ready:true,ultimateStage:-1,gameTime:2,lastImpact:0};
vm.runInNewContext('if(combo && gameTime-lastImpact>1.1) combo=0;',old);
assert.equal(old.combo,0,'Old reset reproduces charged-combo loss');
console.log('PASS combo timeout guards: 7 cases; old-reset negative control reproduces loss');
