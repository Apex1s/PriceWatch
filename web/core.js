'use strict';
const PW = (() => {
  function points(rows) {return (rows||[]).filter(p=>p && /^\d{4}-\d{2}-\d{2}$/.test(p.date) && Number.isFinite(Date.parse(p.date)) && new Date(p.date).toISOString().slice(0,10)===p.date && Number.isFinite(p.value) && p.value>0).sort((a,b)=>a.date.localeCompare(b.date));}
  function ordered(events){return [...events].sort((a,b)=>Number.isFinite(+a.id)&&Number.isFinite(+b.id)?+a.id-+b.id:String(a.ts).localeCompare(String(b.ts)));}
  function worker(events,agent,running,connected){if(!connected)return 'unknown';if(!events.length)return 'idle';const last=events.at(-1),mine=events.findLast(e=>e.run===last.run&&e.agent===agent)?.status;if(!running)return mine==='error'?'error':'idle';return mine||'idle';}
  function age(date,today=new Date()){const [y,m]=date.split('-').map(Number);return today.getUTCFullYear()*12+today.getUTCMonth()-(y*12+m-1);}
  function ageText(n){return n<=0?'current month':n===1?'1 month old':n+' months old';}
  const FIELD={phosphate:{key:'phosphate',accent:'#C9A66B',deep:'#8A6A3B',label:'Phosphate rock'},nitrogen:{key:'nitrogen',accent:'#6E8FA3',deep:'#4A6676',label:'Ammonia and urea'},mixed:{key:'mixed',accent:'#9C7B5B',deep:'#6F5640',label:'NPK blend'},materials:{key:'materials',accent:'#D9B44A',deep:'#8C7124',label:'Field materials'}};
  function palette(series){const n=String(series&&series.name||'').toLowerCase();if(n.includes('phosphat'))return FIELD.phosphate;if(n.includes('nitrogen'))return FIELD.nitrogen;if(n.includes('mixed'))return FIELD.mixed;return FIELD.materials;}
  function summary(series){const p=points(series&&series.points);if(!p.length)return null;const last=p.at(-1),prev=p.length>1?p.at(-2):null,year=p.slice(-12).map(x=>x.value);
    return {last,prev,change:prev?last.value-prev.value:null,pct:prev?(last.value-prev.value)/prev.value*100:null,low12:Math.min(...year),high12:Math.max(...year),months12:year.length,flags:Array.isArray(series.flags)?series.flags.length:0,lastFlag:Array.isArray(series.flags)&&series.flags.length?series.flags.at(-1):null};}
  function merge(events,incoming,cap=500){const seen=new Set(events.map(e=>e.id));return ordered(events.concat((incoming||[]).filter(e=>e&&!seen.has(e.id)))).slice(-cap);}
  function target(event,ids){if(!event||event.status!=='handoff')return null;const to=String(event.message||'').split('→').pop().trim().toLowerCase();return ids.includes(to)?to:null;}
  function signal(series,rule){const last=points(series&&series.points).at(-1)||null,level=rule&&Number.isFinite(rule.level)?rule.level:null;if(level===null)return {last,level,gap:null,state:'none'};if(!last)return {last,level,gap:null,state:'below'};return {last,level,gap:last.value-level,state:last.value>=level?'above':'below'};}
  function link(raw){try{const u=new URL(raw);return ['https:','http:'].includes(u.protocol)?u.href:null}catch{return null}}
  return {points,ordered,merge,target,signal,worker,link,age,ageText,palette,summary};
})();
if(typeof module!=='undefined') module.exports=PW;
