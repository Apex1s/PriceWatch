const test=require('node:test'),assert=require('node:assert/strict');
const core=require('./core.js');
test('admit only actual positive observations on calendar dates; oldest first',()=>{const p=(date,value)=>({date,value});assert.deepEqual(core.points([p('2024-05-01',3),p('2024-02-30',2),p('2024-02-29',1),p('2024-04-01',0),p('2024-04-02',Infinity),p('2024-04-03','2')]),[p('2024-02-29',1),p('2024-05-01',3)])});
test('inactive, disconnected and previous-run workers do not appear busy',()=>{const ev=[{id:1,run:'a',agent:'audit',status:'start'},{id:2,run:'b',agent:'control',status:'start'}];assert.equal(core.worker(ev,'audit',true,true),'idle');assert.equal(core.worker(ev,'control',true,true),'start');assert.equal(core.worker(ev,'control',false,true),'idle');assert.equal(core.worker(ev,'control',true,false),'unknown')});
test('order events by sequence, not incoming array order',()=>assert.deepEqual(core.ordered([{id:11},{id:2}]).map(e=>e.id),[2,11]));
test('source links must be absolute HTTP(S)',()=>{assert.equal(core.link('javascript:alert(1)'),null);assert.equal(core.link('/relative'),null);assert.equal(core.link('https://example.org/data'),'https://example.org/data')});
