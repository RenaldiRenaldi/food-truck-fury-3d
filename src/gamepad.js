// Standard Gamepad API input. No synthetic keyboard events or game-state writes.
export function createGamepadInput({ fight, move, guard, attack, pause, back, changed, disconnected }) {
 const previous=new Map();
 const held=new Map();
 const slots=new Map();
 let menuScope=null;
 const actions={0:'punch',1:'roundhouse',2:'cross',3:'launch',5:'throw',6:'frontKick',7:'ult',8:'dash',10:'jump',11:'sidestep',12:'jump'};
 function clear(index){move(index,0);guard(index,false);held.delete(index);for(const entry of previous.values())if(entry.slot===index)entry.blocking=undefined;}
 function menuButtons(){
  const dialogs=[...document.querySelectorAll('dialog[open]')];
  const scope=dialogs.at(-1)||document.querySelector('#menu');
  const buttons=[...scope.querySelectorAll('button:not(:disabled)')].filter(b=>b.getClientRects().length);
  return {scope,buttons};
 }
 function navigate(direction){
  const {scope,buttons}=menuButtons();if(!buttons.length)return;
  let index=buttons.indexOf(document.activeElement);
  if(scope!==menuScope||index<0){index=direction>0?-1:0;menuScope=scope;}
  buttons[(index+direction+buttons.length)%buttons.length].focus();
 }
 function poll(){
  const pads=Array.from(navigator.getGamepads?.()||[]).filter(p=>p?.connected&&p.mapping==='standard').slice(0,2);
  const present=new Set(pads.map(p=>p.index));
  for(const id of previous.keys())if(!present.has(id)){const slot=previous.get(id).slot;clear(slot);previous.delete(id);slots.delete(id);disconnected(slot);}
  pads.forEach(pad=>{
   if(!slots.has(pad.index)){const used=new Set(slots.values());slots.set(pad.index,used.has(0)?1:0);}
   const slot=slots.get(pad.index);
   const buttons=pad.buttons.map(b=>b.pressed||b.value>.5);
   const x=pad.axes[0]||0,y=pad.axes[1]||0;
   const axis=Math.abs(x)>.22?Math.sign(x):0;
   const direction=buttons[14]?-1:buttons[15]?1:axis;
   const old=previous.get(pad.index)||{buttons:[],direction:0,slot};
   const pressed=i=>buttons[i]&&!old.buttons[i];
   if(buttons.some((b,i)=>b&&!old.buttons[i])||direction!==old.direction&&direction||Math.abs(y)>.55&&Math.abs(old.y||0)<=.55)changed(pad.id);
   if(pressed(9)){clear(slot);old.blocking=undefined;pause();}
   else if(fight()){
    old.nav=0;
    if(direction||held.get(slot)!==direction){move(slot,direction);held.set(slot,direction);}
    const blocking=!!(buttons[4]||buttons[13]||y>.55);
    if(blocking||blocking!==old.blocking)guard(slot,blocking);
    for(const [i,name]of Object.entries(actions))if(pressed(+i))attack(slot,name);
    old.blocking=blocking;
   }else{
    if(held.has(slot))clear(slot);old.blocking=undefined;
    const nav=buttons[12]||y<-.55?-1:buttons[13]||y>.55?1:direction;
    if(nav&&nav!==old.nav){navigate(nav);}
    if(pressed(0)){
     const {buttons:targets}=menuButtons();
     if(!targets.includes(document.activeElement))targets[0]?.focus();
     if(targets.includes(document.activeElement))document.activeElement.click();
    }
    if(pressed(1)||pressed(8))back();
    old.nav=nav;
   }
   previous.set(pad.index,{...old,buttons,direction,slot,y});
  });
 }
 function release(){for(const {slot}of previous.values())clear(slot);}
 window.addEventListener('blur',release);
 return {poll,release};
}
