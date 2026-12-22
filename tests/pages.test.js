// Checks that the older project pages do what their descriptions say. The code is read straight from each page.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('fs'),path=require('path');
const code=(page,until,names)=>{const s=fs.readFileSync(path.join(__dirname,'..',page),'utf8').match(/<script>([\s\S]*?)<\/script>/g).map(x=>x.slice(8,-9)).find(x=>x.includes(until));return new Function('document',s.slice(0,s.indexOf(until))+';return{'+names+'}')({getElementById:()=>({})})};

const P=code('pipeda.html','var LBL=','P,analyze,sentences'),all=fs.readFileSync(path.join(__dirname,'../pipeda.html'),'utf8');
const sample=n=>JSON.parse(all.match(new RegExp('var '+n+'=("(?:[^"\\\\]|\\\\.)*")'))[1]),status=(t,n)=>P.analyze(t)[n-1].status;
test('PIPEDA: 10 principles and 30 signals; weak sample meets 0, stronger sample meets 10',()=>{
 assert.equal(P.P.length,10);assert.equal(P.P.flatMap(p=>p.sig).length,30);
 const met=t=>P.analyze(t).filter(r=>r.status==='ok').length;assert.equal(met(sample('WEAK')),0);assert.equal(met(sample('STRONG')),10);
});
test('PIPEDA: a denial is not evidence, but a promise worded with "not" still is',()=>{
 for(const [t,n] of [['We do not ask for your consent.',3],['You cannot withdraw consent.',3],['We do not encrypt or protect your data.',7],['We don’t respond to complaints.',10],['We will not provide access to your personal information.',9],['We never delete your records.',5]]){const r=P.analyze(t)[n-1];assert.equal(r.status,'miss',t);assert.equal(r.no.length,1,t)}
 for(const [t,n] of [['We will not use it for a new purpose without your consent.',3],['We never sell or share personal information.',5],['We do not collect more than we need.',4],['We will not proceed until we obtain consent.',3]]){const r=P.analyze(t)[n-1];assert.notEqual(r.status,'miss',t);assert.equal(r.no.length,0,t)}
});
test('PIPEDA: accuracy also looks for checking details and reporting changes',()=>{assert.equal(P.analyze('We verify your contact details each year.')[5].hits,1);assert.equal(P.analyze('Please tell us if your address changes.')[5].hits,1)});
test('PIPEDA: lines wrapped by copy and paste stay one sentence; bullets split',()=>{assert.equal(P.sentences('We ask for your\nconsent first.').length,1);assert.equal(P.sentences('We collect:\n- names\n- emails').length,3)});

const A=code('aipolicy.html','function render(){','Q,evalAns,policy'); const good=[[1],[0],[0],[0],[0],[0],[0],[0],[0]];
test('AI policy: nine questions cover the nine principles, and the draft has nine sections',()=>{
 assert.equal(A.Q.length,9);assert.equal(new Set(A.Q.flatMap(q=>q.p.split('; '))).size,9);assert.equal((A.policy(good).match(/^\d\. /gm)||[]).length,9);
});
test('AI policy: sensitive data always rates High, and good answers rate Low',()=>{assert.equal(A.evalAns(good).L,'Low');const x=good.map(a=>[...a]);x[1]=[3];assert.equal(A.evalAns(x).L,'High')});
test('AI policy: every question can change the draft',()=>{const base=A.policy(good);A.Q.forEach((q,i)=>{const seen=new Set(q.o.map((_,j)=>{const x=good.map(a=>[...a]);x[i]=[j];return A.policy(x)}));assert.ok(seen.size>1,q.t)});assert.doesNotThrow(()=>A.policy(A.Q.map(()=>[])));assert.ok(!/undefined/.test(base))});

const C=code('chip8.html','function hx(','Chip8,ROMS');const run=(bytes,n=bytes.length/2,q={})=>{const c=new C.Chip8();c.load(bytes);Object.assign(c.q,q);for(let i=0;i<n;i++)c.step();return c};
test('CHIP-8: arithmetic sets the carry and borrow flags',()=>{
 let c=run([0x60,200,0x61,100,0x80,0x14]);assert.deepEqual([c.V[0],c.V[15]],[44,1]);
 c=run([0x60,5,0x61,9,0x80,0x15]);assert.deepEqual([c.V[0],c.V[15]],[252,0]);
 c=run([0x60,5,0x61,9,0x80,0x17]);assert.deepEqual([c.V[0],c.V[15]],[4,1]);
});
test('CHIP-8: drawing a sprite twice erases it and reports the collision',()=>{const c=run([0xA0,0x50,0xD0,0x05,0xD0,0x05],2);assert.ok(c.gfx.some(x=>x));assert.equal(c.V[15],0);c.step();assert.ok(!c.gfx.some(x=>x));assert.equal(c.V[15],1)});
test('CHIP-8: subroutines, decimal conversion and memory',()=>{
 let c=run([0x22,0x04,0x00,0x00,0x60,7,0x00,0xEE],3);assert.equal(c.pc,0x202);assert.equal(c.V[0],7);
 c=run([0x60,254,0xA3,0x00,0xF0,0x33,0xF2,0x65]);assert.deepEqual([...c.V.slice(0,3)],[2,5,4]);
 assert.ok(run([0x00,0xEE]).halted,'returning with an empty stack stops safely');
});
test('CHIP-8: the original-machine setting shifts the other register',()=>{const b=[0x60,8,0x61,2,0x80,0x16];assert.equal(run(b).V[0],4);assert.equal(run(b,3,{shiftVy:true}).V[0],1)});
test('CHIP-8: the three built-in programs run and draw',()=>{for(const [n,r] of Object.entries(C.ROMS)){const c=new C.Chip8();c.load(Uint8Array.from(Buffer.from(r,'base64')));if(n==='keys')c.keys[5]=1;let lit=false;for(let i=0;i<20000;i++){c.step();if(i%15===0)c.tick();lit||=c.gfx.some(x=>x)}assert.ok(!c.halted&&lit,n)}});
