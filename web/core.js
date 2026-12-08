'use strict';
const PW = (() => {
  function points(rows) {return (rows||[]).filter(p=>p && /^\d{4}-\d{2}-\d{2}$/.test(p.date) && Number.isFinite(Date.parse(p.date)) && new Date(p.date).toISOString().slice(0,10)===p.date && Number.isFinite(p.value) && p.value>0).sort((a,b)=>a.date.localeCompare(b.date));}
  function ordered(events){return [...events].sort((a,b)=>Number.isFinite(+a.id)&&Number.isFinite(+b.id)?+a.id-+b.id:String(a.ts).localeCompare(String(b.ts)));}
  function worker(events,agent,running,connected){if(!connected)return 'unknown';if(!events.length)return 'idle';const last=events.at(-1),mine=events.findLast(e=>e.run===last.run&&e.agent===agent)?.status;if(!running)return mine==='error'?'error':'idle';return mine||'idle';}
  function age(date,today=new Date()){const [y,m]=date.split('-').map(Number);return today.getUTCFullYear()*12+today.getUTCMonth()-(y*12+m-1);}
  function ageText(n){return n<=0?'current month':n===1?'1 month old':n+' months old';}
  function link(raw){try{const u=new URL(raw);return ['https:','http:'].includes(u.protocol)?u.href:null}catch{return null}}
  return {points,ordered,worker,link,age,ageText};
})();
if(typeof module!=='undefined') module.exports=PW;
