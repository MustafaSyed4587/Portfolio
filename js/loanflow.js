// Discrete-event simulation of a loan application process. Time is in working hours.
(function(root){
'use strict';
function rng(seed){let a=seed>>>0;return()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const HOURS=7.5; // working hours in a day
const BASE={
 perDay:40,incomplete:.28,clientHours:9,complex:.35,target:15,goal:.9,days:40,warm:10,
 stages:[
  {name:'Intake check',staff:2,mins:18,cv:.6,wage:29},
  {name:'Credit review',staff:3,mins:32,cv:.7,wage:36},
  {name:'Underwriting',staff:3,mins:80,cv:.8,wage:47},
  {name:'Approval and funding',staff:2,mins:20,cv:.5,wage:41}]};
const copy=c=>({...c,stages:c.stages.map(s=>({...s}))});
const normal=R=>Math.sqrt(-2*Math.log(1-R()))*Math.cos(2*Math.PI*R());
// Service time: right-skewed (lognormal), or exponential when checking against queueing theory.
function service(R,mean,cv){if(cv==='exp')return-mean*Math.log(1-R());if(!cv)return mean;const v=Math.log(1+cv*cv);return Math.exp(Math.log(mean)-v/2+Math.sqrt(v)*normal(R))}

// A small binary heap keeps the next event on top.
function heap(){const h=[],less=(a,b)=>a.t<b.t||(a.t===b.t&&a.k<b.k);return{get size(){return h.length},
 push(e){let i=h.push(e)-1;while(i&&less(h[i],h[(i-1)>>1])){const p=(i-1)>>1;[h[i],h[p]]=[h[p],h[i]];i=p}},
 pop(){const top=h[0],e=h.pop();if(h.length){h[0]=e;let i=0;for(;;){let c=2*i+1;if(c>=h.length)break;if(c+1<h.length&&less(h[c+1],h[c]))c++;if(!less(h[c],h[i]))break;[h[i],h[c]]=[h[c],h[i]];i=c}}return top}}}

/* One run. Each application draws its own luck up front from its own seed, so two staffing plans
   face exactly the same applications and any difference comes from the plan. */
function simulate(cfg,seed=1,trace){
 const S=cfg.stages,end=(cfg.warm+cfg.days)*HOURS,from=cfg.warm*HOURS,A=rng(seed*7919+17),ev=heap();let k=0;
 const at=(t,type,app,st)=>ev.push({t,k:k++,type,app,st});
 const st=S.map(s=>({free:s.staff,q:[],head:0,busy:0,wait:0,starts:0}));const done=[];let id=0;
 const arrive=t=>{const R=rng(seed*1000003+id*37),a={id:id++,in:t,incomplete:R()<cfg.incomplete,back:0,complex:R()<cfg.complex,work:S.map(s=>service(R,s.mins/60,s.cv)),client:service(R,cfg.clientHours,.7),recheck:.5};at(t,'join',a,0)};
 let next=-Math.log(1-A())*HOURS/cfg.perDay;at(next,'new');
 const log=(t,what,a,i)=>trace&&trace.push([t,what,a.id,i]);
 const start=(t,i)=>{const x=st[i];while(x.free&&x.head<x.q.length){const {a,since}=x.q[x.head++];x.free--;
   const w=a.work[i]*(i===0&&a.back?a.recheck:1),lo=Math.max(t,from),hi=Math.min(t+w,end);if(hi>lo)x.busy+=hi-lo;
   if(a.in>=from&&a.in<end){x.wait+=t-since;x.starts++}log(t,'start',a,i);at(t+w,'end',a,i)}
  if(x.head>5000){x.q=x.q.slice(x.head);x.head=0}};
 while(ev.size){const e=ev.pop(),{t,app:a,st:i}=e;
  if(e.type==='new'){arrive(t);next=t-Math.log(1-A())*HOURS/cfg.perDay;if(next<end)at(next,'new')}
  else if(e.type==='join'){log(t,'join',a,i);st[i].q.push({a,since:t});start(t,i)}
  else{st[i].free++;let to=i+1;
   if(i===0&&a.incomplete&&!a.back){a.back=1;log(t,'client',a,0);at(t+a.client,'join',a,0);start(t,i);continue}
   if(i===1&&!a.complex)to=3;
   if(to<S.length)at(t,'join',a,to);else{log(t,'done',a,i);if(a.in>=from&&a.in<end)done.push(t-a.in)}
   start(t,i)}}
 done.sort((x,y)=>x-y);const n=done.length||1;
 return{n:done.length,mean:done.reduce((s,x)=>s+x,0)/n,p90:done[Math.floor(n*.9)]||0,onTime:done.filter(x=>x<=cfg.target).length/n,times:done,
  use:st.map((x,i)=>x.busy/(S[i].staff*cfg.days*HOURS)),wait:st.map(x=>x.starts?x.wait/x.starts:0),
  cost:S.reduce((s,x)=>s+x.staff*x.wage,0)*HOURS/cfg.perDay};
}
const T95=n=>1.96+2.4/(n-1); // close to the t table from 8 runs up
function stats(a){const n=a.length,m=a.reduce((s,x)=>s+x,0)/n,v=a.reduce((s,x)=>s+(x-m)**2,0)/(n-1||1);return{mean:m,ci:n>1?T95(n)*Math.sqrt(v/n):0}}
function replicate(cfg,runs=20,seed=1){
 const r=Array.from({length:runs},(_,i)=>simulate(cfg,seed+i)),col=f=>stats(r.map(f));
 return{onTime:col(x=>x.onTime),mean:col(x=>x.mean),p90:col(x=>x.p90),cost:r[0].cost,use:cfg.stages.map((_,i)=>col(x=>x.use[i]).mean),wait:cfg.stages.map((_,i)=>col(x=>x.wait[i]).mean),times:r.flatMap(x=>x.times),n:col(x=>x.n).mean};
}
// People needed just to keep up with the work, before any waiting is considered.
const load=cfg=>cfg.stages.map((s,i)=>cfg.perDay/HOURS*s.mins/60*(i===0?1+cfg.incomplete*.5:i===2?cfg.complex:1));
// Start from the fewest people who can keep up, add whoever helps most per dollar, then drop anyone not needed.
// shortcut: a greedy search, checked against every combination in the tests; use full enumeration if stages grow.
function cheapest(cfg,runs=8,limit=16){
 const c=copy(cfg),L=load(c);c.stages.forEach((s,i)=>s.staff=Math.floor(L[i])+1);
 const score=x=>replicate(x,runs).onTime.mean,plus=(x,i,d)=>{const y=copy(x);y.stages[i].staff+=d;return y},rate=x=>x.stages.reduce((s,k)=>s+k.staff*k.wage,0);
 let best=c,now=score(c),steps=0;
 while(now<cfg.goal&&steps++<limit){const tries=c.stages.map((s,i)=>{const y=plus(best,i,1),v=score(y);return{y,v,gain:(v-now)/s.wage}}).sort((a,b)=>b.gain-a.gain);best=tries[0].y;now=tries[0].v}
 if(now<cfg.goal)return null;
 for(let again=true;again;){again=false;
  const opts=best.stages.flatMap((s,i)=>{const down=s.staff-1>L[i]?[plus(best,i,-1)]:[];return down.concat(best.stages.flatMap((q,j)=>j!==i&&q.staff-1>L[j]?[plus(plus(best,j,-1),i,1)]:[]))}).filter(y=>rate(y)<rate(best)).sort((a,b)=>rate(a)-rate(b));
  for(const y of opts)if(score(y)>=cfg.goal){best=y;again=true;break}}
 return best;
}
// Try one change at a time on the same applications.
function levers(cfg,runs=12){
 const base=replicate(cfg,runs),list=cfg.stages.map((s,i)=>{const c=copy(cfg);c.stages[i].staff++;return{name:'Add one person to '+s.name.toLowerCase(),c}});
 list.push({name:'Halve incomplete applications',c:{...copy(cfg),incomplete:cfg.incomplete/2}});
 {const c=copy(cfg),i=c.stages.map((s,j)=>base.use[j]).indexOf(Math.max(...base.use));c.stages[i].mins*=.85;list.push({name:'Make '+c.stages[i].name.toLowerCase()+' 15% faster',c})}
 return list.map(x=>{const r=replicate(x.c,runs);return{name:x.name,cfg:x.c,saved:base.mean.mean-r.mean.mean,onTime:r.onTime.mean-base.onTime.mean,cost:r.cost-base.cost}}).sort((a,b)=>b.onTime-a.onTime);
}
// Average wait in a queue with c servers, random arrivals and exponential service (Erlang C). Used only as a check.
function erlangWait(lambda,mu,c){const a=lambda/mu,r=a/c;let sum=0,f=1;for(let k=0;k<c;k++){if(k)f*=k;sum+=a**k/f}const top=a**c/(f*c)/(1-r);return top/(sum+top)/(c*mu-lambda)}
const api={HOURS,BASE,copy,simulate,replicate,stats,load,cheapest,levers,erlangWait,rng};
if(typeof module!=='undefined')module.exports=api;else root.LoanFlow=api;
})(this);
