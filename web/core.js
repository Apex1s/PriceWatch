'use strict';
const PW = (() => {
  function points(rows) {return (rows||[]).filter(p=>p && /^\d{4}-\d{2}-\d{2}$/.test(p.date) && Number.isFinite(Date.parse(p.date)) && new Date(p.date).toISOString().slice(0,10)===p.date && Number.isFinite(p.value) && p.value>0).sort((a,b)=>a.date.localeCompare(b.date));}
  function ordered(events){return [...events].sort((a,b)=>Number.isFinite(+a.id)&&Number.isFinite(+b.id)?+a.id-+b.id:String(a.ts).localeCompare(String(b.ts)));}
  function worker(events,agent,running,connected){if(!connected)return 'unknown';if(!events.length)return 'idle';const last=events.at(-1),mine=events.findLast(e=>e.run===last.run&&e.agent===agent)?.status;if(!running)return mine==='error'?'error':'idle';return mine||'idle';}
  function age(date,today=new Date()){const [y,m]=date.split('-').map(Number);return today.getUTCFullYear()*12+today.getUTCMonth()-(y*12+m-1);}
  function ageText(n){return n<=0?'current month':n===1?'1 month old':n+' months old';}
  const FIELD={phosphate:{key:'phosphate',accent:'#C9A66B',deep:'#8A6A3B',label:'Phosphate rock'},nitrogen:{key:'nitrogen',accent:'#6E8FA3',deep:'#4A6676',label:'Ammonia and urea'},mixed:{key:'mixed',accent:'#9C7B5B',deep:'#6F5640',label:'NPK blend'},materials:{key:'materials',accent:'#D9B44A',deep:'#8C7124',label:'Field materials'}};
  const MARKET={energy:{key:'energy',accent:'#B5762F',deep:'#6E4518',label:'Energy'},agriculture:{key:'agriculture',accent:'#7F8C3A',deep:'#4F5A20',label:'Agriculture'},metals:{key:'metals',accent:'#6F6A75',deep:'#45414B',label:'Metals and minerals'},cork:{key:'cork',accent:'#A68A64',deep:'#6B5539',label:'Timber and fibres'}};
  const MARKETS=[['fertilizers-other','Fertilizers and other'],['licensed','Licensed (private)'],['energy','Energy'],['agriculture','Agriculture'],['metals','Metals and minerals']];
  function palette(series){const n=String(series&&series.name||'').toLowerCase().replace(/^world bank:\s*/,''),m=series&&series.market,sec=String(series&&series.section||'').toLowerCase();
    if(MARKET[m])return MARKET[m];
    if(m==='licensed'){const t=n.replace(/^[^:]*:\s*/,'');if(/\b(dap|map|tsp|ssp|phosph|rock|mga|ppa)/.test(t))return FIELD.phosphate;if(/\b(ammonia|urea|uan|nitrat|ammonium)/.test(t))return FIELD.nitrogen;return FIELD.materials;}
    if(sec==='fertilizers'){if(/^(phosphate rock|dap|tsp)\b/.test(n))return FIELD.phosphate;if(n.startsWith('urea'))return FIELD.nitrogen;return FIELD.materials;}
    if(sec==='timber'||sec==='other raw materials')return MARKET.cork;
    if(n.includes('phosphat'))return FIELD.phosphate;if(n.includes('nitrogen'))return FIELD.nitrogen;if(n.includes('mixed'))return FIELD.mixed;return FIELD.materials;}
  function stale(lastDate,today=new Date()){return typeof lastDate==='string'&&/^\d{4}-\d{2}/.test(lastDate)&&age(lastDate,today)>3;}
  function summary(series){const p=points(series&&series.points);if(!p.length)return null;const last=p.at(-1),prev=p.length>1?p.at(-2):null,from=last.date.slice(0,4)*12+ +last.date.slice(5,7)-12,year=p.filter(x=>x.date.slice(0,4)*12+ +x.date.slice(5,7)>from).map(x=>x.value);
    return {last,prev,change:prev?last.value-prev.value:null,pct:prev?(last.value-prev.value)/prev.value*100:null,low12:Math.min(...year),high12:Math.max(...year),months12:year.length,flags:Array.isArray(series.flags)?series.flags.length:0,lastFlag:Array.isArray(series.flags)&&series.flags.length?series.flags.at(-1):null};}
  function merge(events,incoming,cap=500){const seen=new Set(events.map(e=>e.id));return ordered(events.concat((incoming||[]).filter(e=>e&&!seen.has(e.id)))).slice(-cap);}
  function target(event,ids){if(!event||event.status!=='handoff')return null;const to=String(event.message||'').split('→').pop().trim().toLowerCase();return ids.includes(to)?to:null;}
  function signal(series,rule){const sum=series&&series.summary,last=points(series&&series.points).at(-1)||(sum&&sum.last?points([sum.last]).at(-1):null)||null,level=rule&&Number.isFinite(rule.level)?rule.level:null;if(level===null)return {last,level,gap:null,state:'none'};if(!last)return {last,level,gap:null,state:'below'};const direction=rule.direction==='below'?'below':'above';return {last,level,direction,gap:last.value-level,state:last.value>=level?'above':'below',hit:direction==='below'?last.value<=level:last.value>=level};}
  function link(raw){try{const u=new URL(raw);return ['https:','http:'].includes(u.protocol)?u.href:null}catch{return null}}
  // Screen 4: the weekly brief, grouped by market, from each series' summary (latest observations, never averaged across series).
  function brief(series,today=new Date()){const rows=(series||[]).filter(s=>s&&s.summary&&s.summary.last).map(s=>{const m=s.summary,last=m.last;return {id:s.id,name:s.name,unit:s.unit,market:s.market||'fertilizers-other',last,pct:m.pct,change:m.change,flagged:!!(m.lastFlag&&m.lastFlag.date===last.date),stale:stale(last.date,today),age:age(last.date,today)};});
    const groups=MARKETS.map(([key,label])=>({key,label,rows:rows.filter(r=>r.market===key)})).filter(g=>g.rows.length);
    return {groups,flagged:rows.filter(r=>r.flagged),stale:rows.filter(r=>r.stale),count:rows.length,missing:(series||[]).length-rows.length};}
  // One entry per source, by series id prefix: short name, full name, and what its numbers are.
  const TRADE='An average of what importers paid that month, from trade statistics, not a quote you can pay today.';
  const SOURCES=[['WPU','U.S. BLS Producer Price Index','U.S. Bureau of Labor Statistics, Producer Price Index','An index level, not a cash price.'],
    ['WB.','World Bank Pink Sheet','World Bank Commodity Price Data (the Pink Sheet)','A monthly reference price as the World Bank publishes it, not a quote you can pay today.'],
    ['ES.','Eurostat Comext','Eurostat, Comext (EU trade statistics)',TRADE],
    ['BR.','Brazil Comex Stat','Comex Stat, Brazil (foreign trade statistics)',TRADE],
    ['AR.','Argentina INDEC','INDEC, Argentina (foreign trade statistics)',TRADE],
    ['LIC.','your licensed files (private)','Licensed file (private)','A publisher assessment from your licensed files, not a quote you can pay today.']]
    .map(([prefix,short,full,what])=>({prefix,short,full,what}));
  function source(id){return SOURCES.find(x=>String(id||'').startsWith(x.prefix))||{prefix:'',short:'Source not recorded',full:'Source not recorded',what:'See the basis text for what this number is.'};}
  // Full citations: one entry per publisher and licence, listing the series it covers. Licensed files carry no web link.
  function citations(series){const out=new Map();for(const s of series||[]){const id=String(s&&s.id||''),lic=String(s.license||'Licence not stated'),wb=id.startsWith('WB.'),key=wb?'WB':lic;
      const publisher=source(id).full;
      if(!out.has(key))out.set(key,{publisher,license:wb?lic.split(' Underlying sources:')[0]:lic,link:link(s.source_url),series:[],underlying:new Map()});
      const c=out.get(key);c.series.push(s.name||id);if(wb){for(const u of (lic.split(' Underlying sources: ')[1]||'').split(';').map(x=>x.trim())){const k=u.replace(/\.+$/,'').toLowerCase();if(k&&k!=='not stated'&&!c.underlying.has(k))c.underlying.set(k,u.replace(/\.{2,}$/,'.').replace(/(\b\w{4,})\.$/,'$1'));}}}
    return [...out.values()].map(c=>({...c,underlying:[...c.underlying.values()].sort()}));}
  // Ops room replay (design: run replay). Play times for one run's reported events; 'step' spaces them evenly, 'real' keeps their timestamps.
  function replayPlan(events,run,mode='step',speed=1,gap=1200){const mine=ordered((events||[]).filter(e=>e&&e.run===run));if(!mine.length)return [];const t=e=>Date.parse(e.ts),t0=t(mine[0]);let prev=0;
    return mine.map((e,i)=>{let at=mode==='real'?Math.max(0,(t(e)-t0)/Math.max(1,speed)):i*gap;if(!Number.isFinite(at))at=prev;at=Math.max(prev,at);prev=at;return {event:e,at,clock:Number.isFinite(t(e)-t0)?t(e)-t0:0};});}
  // Replay state at play time `at`: events shown so far, each station's state, handoffs travelled. After the last event, stations settle as in a stopped run.
  function replayState(plan,at,ids){const shown=plan.filter(p=>p.at<=at).map(p=>p.event),done=plan.length>0&&shown.length===plan.length,states={};
    for(const id of ids){const mine=shown.filter(e=>e.agent===id),last=mine.at(-1);states[id]=!last?'idle':done?(mine.some(e=>e.status==='error')?'error':'idle'):(last.status==='handoff'?'handoff':last.status==='start'?'start':last.status==='error'?'error':'done');}
    const flows=shown.filter(e=>e.status==='handoff').map(e=>({from:e.agent,to:target(e,ids),cargo:String(e.message||'').split('→')[0].trim()})).filter(f=>f.to);
    return {shown,states,flows,done,clock:shown.length?plan[shown.length-1].clock:0,total:plan.length?plan.at(-1).clock:0};}
  // G7 I2/I4: series identity from descriptors. Unit strings that name the same unit share one chart (relabelling, never conversion).
  const UNIT_SAME={'$/mt':'usd-mt','$/t':'usd-mt','usd/t':'usd-mt','usd/mt':'usd-mt'};
  function unitKey(u){const k=String(u||'').trim().toLowerCase();return UNIT_SAME[k]||k;}
  function unitLabel(key,units){if(key==='eur/t')return 'Euros per tonne (not converted)';return key==='usd-mt'?'US dollars per metric tonne'+(units.length>1?' (written '+units.join(', ')+')':''):units[0]||'unit not stated';}
  function identity(d){d=d||{};return [d.route||d.location,d.incoterm,d.market_side,d.price_type,d.spec].filter(Boolean).join(' · ');}
  function publisher(s){const n=String(s&&s.name||'');return n.includes(':')?n.split(':')[0].trim():'';}
  function commodities(series){const out=new Map();for(const s of series||[]){const d=s&&s.descriptors;if(!d||!d.commodity)continue;
      if(!out.has(d.commodity))out.set(d.commodity,{key:d.commodity,label:d.commodity_label||d.commodity,series:[],publishers:[]});
      const c=out.get(d.commodity);c.series.push(s);const p=publisher(s);if(p&&!c.publishers.includes(p))c.publishers.push(p);}
    return [...out.values()].sort((a,b)=>b.series.length-a.series.length||a.label.localeCompare(b.label));}
  function unitGroups(series){const out=new Map();for(const s of series||[]){const k=unitKey(s.unit);if(!out.has(k))out.set(k,{key:k,units:[],series:[]});const g=out.get(k);g.series.push(s);if(s.unit&&!g.units.includes(s.unit))g.units.push(s.unit);}
    return [...out.values()].map(g=>({...g,label:unitLabel(g.key,g.units)}));}
  function catalogRow(s){const d=s&&s.descriptors||{},last=s&&s.summary&&s.summary.last;
    return {id:s.id,name:s.name||s.id,market:s.market||'fertilizers-other',commodity:d.commodity||null,commodity_label:d.commodity_label||null,where:d.route||d.location||null,
      incoterm:d.incoterm||null,side:d.market_side||null,type:d.price_type||null,spec:d.spec||null,unit:s.unit||null,approach:d.approach||null,latest:last?last.date:null};}
  function matches(row,query){const q=String(query||'').trim().toLowerCase();if(!q)return true;return q.split(/\s+/).every(w=>Object.values(row).some(v=>v!=null&&String(v).toLowerCase().includes(w)));}
  // G7 I5: quarterly or yearly values are averages of one series' own published months; a period is kept only when every month is published.
  function resample(rows,freq){const p=points(rows);if(freq!=='q'&&freq!=='y')return p;const step=freq==='q'?3:12,g=new Map();
    for(const q of p){const [y,m]=q.date.split('-').map(Number),k=Math.floor((y*12+m-1)/step);(g.get(k)||g.set(k,[]).get(k)).push(q.value);}
    return [...g].filter(([,v])=>v.length===step).sort((a,b)=>a[0]-b[0]).map(([k,v])=>{const n=k*step;return {date:`${Math.floor(n/12)}-${String(n%12+1).padStart(2,'0')}-01`,value:v.reduce((a,b)=>a+b,0)/step};});}
  function csv(rows){const risky=/^[=+\-@]/,cell=v=>{const t=v==null?'':String(v);return /[",\n\r]/.test(t)||risky.test(t)?'"'+(risky.test(t)?"'":'')+t.replace(/"/g,'""')+'"':t;};return rows.map(r=>r.map(cell).join(',')).join('\r\n')+'\r\n';}
  // Chart axes. niceTicks: round values (1, 2, 2.5 or 5 times a power of ten) inside lo..hi. monthTicks: evenly spaced months, whole years when the span is long. A year label is short, so more of them fit (maxYears).
  function niceTicks(lo,hi,n=5){if(!(hi>lo))return [lo];const raw=(hi-lo)/n,p=10**Math.floor(Math.log10(raw)),s=[1,2,2.5,5,10].find(k=>k*p>=raw*0.999)*p,out=[];for(let i=Math.ceil(lo/s-1e-9);i*s<=hi+s*1e-9;i++)out.push(+(i*s).toPrecision(12));return out;}
  function monthTicks(start,end,max=8,maxYears=max){const step=[1,2,3,6,12,24,60,120,240,480].find(k=>Math.floor(end/k)-Math.ceil(start/k)+1<=(k>=12?maxYears:max))||480,out=[];for(let n=Math.ceil(start/step)*step;n<=end;n+=step)out.push({n,year:step>=12});return out;}
  // Picker: one group per commodity that has several series, then the single series by section; fertilizers first, published prices before trade statistics.
  const FIRST=['dap','map','tsp','phosphate-rock','phosphoric-acid','ammonia','urea','sulphur','potassium-chloride','ocean-freight'];
  function pickerGroups(series){const out=new Map(),many=new Map(commodities(series).map(c=>[c.key,c.series.length])),mk=MARKETS.map(m=>m[0]);
    for(const s of series||[]){const d=s.descriptors||{},m=s.market||'fertilizers-other',own=d.commodity&&((many.get(d.commodity)||0)>1||FIRST.includes(d.commodity)),key=own?'c:'+d.commodity:'s:'+m+'|'+(s.section||'');
      if(!out.has(key))out.set(key,{key,commodity:own?d.commodity:null,label:own?d.commodity_label||d.commodity:s.section||'Other',market:m,series:[]});out.get(key).series.push(s);}
    const rank=g=>(Math.max(0,mk.indexOf(g.market)))*100+(g.commodity?(FIRST.includes(g.commodity)?FIRST.indexOf(g.commodity):20):50),src=s=>String(s.id).startsWith('WB.')?0:1;
    for(const g of out.values())g.series.sort((a,b)=>src(a)-src(b));
    return [...out.values()].sort((a,b)=>rank(a)-rank(b));}
  // Row label inside a commodity group: the terms and place (or route) that tell its series apart; the plain name elsewhere.
  function variant(s,commodity){const d=s.descriptors||{},name=String(s.name||s.id).replace(/^(U\.S\. PPI|World Bank|Eurostat|Comex Stat|INDEC): /,''),place=d.route||[d.incoterm,d.location].filter(Boolean).join(' ');
    const into=/imports? into ([A-Z][a-z]+)/.exec(name),from=/imports from (.+)$/.exec(name),label=FIRST.includes(commodity)&&place?place+(from?', from '+from[1]:into&&!place.includes(into[1])?', to '+into[1]:''):name;return {label,source:source(s.id).short};}
  // G13: which series the contract simulator can use, and in what unit. Kilogram prices are shown per tonne; currencies are never converted.
  const PER={t:['t','a tonne'],mt:['t','a tonne'],kg:['t','a tonne',1000],bbl:['bbl','a barrel'],mmbtu:['mmbtu','per mmbtu'],'troy oz':['oz','an ounce'],'cubic meter':['m³','a cubic metre']};
  function priceUnit(u){const [c,p]=String(u||'').split('/'),cur={'$':'$',usd:'$',eur:'€'}[c.trim().toLowerCase()],per=PER[String(p||'').trim().toLowerCase()];return cur&&per?{cur,per:per[0],each:per[1],factor:per[2]||1}:null;}
  function usable(s,today=new Date()){const m=s&&s.summary;return !!(m&&m.last&&priceUnit(s.unit)&&(m.count===undefined||m.count>=72)&&age(m.last.date,today)<=6);}
  return {priceUnit,usable,points,niceTicks,monthTicks,pickerGroups,variant,resample,csv,ordered,merge,target,signal,worker,link,age,ageText,palette,summary,stale,brief,citations,replayPlan,replayState,MARKETS,unitKey,unitGroups,identity,source,SOURCES,publisher,commodities,catalogRow,matches};
})();
if(typeof module!=='undefined') module.exports=PW;
