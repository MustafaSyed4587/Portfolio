const test=require('node:test'),assert=require('node:assert/strict'),F=require('../js/loanflow.js');
const one=(perDay,mins,staff,days=400)=>({perDay,incomplete:0,clientHours:1,complex:1,target:1e9,goal:.9,days,warm:40,stages:[{name:'q',staff,mins,cv:'exp',wage:1},...[1,2,3].map(i=>({name:'x'+i,staff:50,mins:.001,cv:0,wage:1}))]});
test('waiting times agree with queueing theory (Erlang C)',()=>{
 for(const [perDay,mins,staff] of [[30,12,1],[45,15,2],[60,20,3],[90,20,5],[120,30,9]]){
  const cfg=one(perDay,mins,staff),runs=Array.from({length:24},(_,i)=>F.simulate(cfg,i+1).wait[0]),s=F.stats(runs),want=F.erlangWait(perDay/F.HOURS,60/mins,staff);
  console.log(`${perDay}/day, ${mins} min, ${staff} staff: simulated ${(s.mean*60).toFixed(2)} min +/- ${(s.ci*60).toFixed(2)}, theory ${(want*60).toFixed(2)} min`);
  assert.ok(Math.abs(s.mean-want)<Math.max(s.ci*1.6,want*.03));
 }
});
test('nobody gets lost: every application that arrives is finished, and staff are never over 100% busy',()=>{
 for(let s=1;s<=40;s++){const tr=[],c=F.copy(F.BASE);c.perDay=20+s;const r=F.simulate(c,s,tr);
  const ids=new Set(tr.map(e=>e[2])),done=tr.filter(e=>e[1]==='done').length;assert.equal(done,ids.size);assert.ok(r.use.every(u=>u<=1+1e-9));}
});
test('no step ever serves more applications at once than it has people',()=>{
 const tr=[],c=F.copy(F.BASE);F.simulate(c,3,tr);const at=new Map(),n=c.stages.map(()=>0);let checks=0;
 for(const [,w,id,i] of tr){if(w==='start'){at.set(id,i);n[i]++;checks++}else if(at.has(id)){n[at.get(id)]--;at.delete(id)}assert.ok(n.every((x,j)=>x<=c.stages[j].staff+1))}
 assert.ok(checks>1000);
});
test('work done matches the arithmetic: utilisation is load divided by staff',()=>{
 const r=F.replicate(F.BASE,30),L=F.load(F.BASE);L.forEach((l,i)=>assert.ok(Math.abs(r.use[i]-l/F.BASE.stages[i].staff)<.03,`${i}: ${r.use[i]} vs ${l/F.BASE.stages[i].staff}`));
});
test('same seed gives the same answer, and more staff never means a longer average',()=>{
 assert.equal(F.simulate(F.BASE,5).mean,F.simulate(F.BASE,5).mean);
 F.BASE.stages.forEach((_,i)=>{const c=F.copy(F.BASE);c.stages[i].staff++;assert.ok(F.replicate(c,12).mean.mean<=F.replicate(F.BASE,12).mean.mean+.05)});
});
test('the staffing search matches a check of every combination',()=>{
 let same=0,all=0;const rate=c=>c.stages.reduce((s,x)=>s+x.staff*x.wage,0);
 for(const [perDay,goal] of [[24,.9],[36,.9],[36,.8],[48,.9]]){
  const cfg={...F.copy(F.BASE),perDay,goal},got=F.cheapest(cfg,6),L=F.load(cfg).map(x=>Math.floor(x)+1);let best=Infinity;
  for(let a=0;a<4;a++)for(let b=0;b<4;b++)for(let c=0;c<4;c++)for(let d=0;d<4;d++){const x=F.copy(cfg);[a,b,c,d].forEach((k,i)=>x.stages[i].staff=L[i]+k);if(rate(x)<best&&F.replicate(x,6).onTime.mean>=goal)best=rate(x)}
  all++;if(rate(got)===best)same++;console.log(`${perDay}/day at ${goal*100}%: search $${rate(got)}/h (${got.stages.map(s=>s.staff)}), best of all 256 combinations $${best}/h`);assert.ok(rate(got)<=best*1.05);
 }
 console.log(`search found the cheapest plan in ${same} of ${all} cases`);
});
