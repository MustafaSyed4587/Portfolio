// Prints calculator outputs for check.py. Run: node checks/cases.js | python checks/check.py
const fs=require('fs');const js=f=>fs.readFileSync(require('path').join(__dirname,'..',f),'utf8').match(/<script>([\s\S]*?)<\/script>/g).map(s=>s.slice(8,-9)).find(s=>s.length>2000);
const s=js('subnet.html').split('function kind')[0];const S=new Function(s+';return{toInt,toIP,calc}')();
const net=[];for(let i=0;i<404;i++){const p=i<33?i:Math.floor(Math.random()*33),a=i===0?[0,0,0,0]:i===32?[255,255,255,255]:[0,0,0,0].map(()=>Math.floor(Math.random()*256)),c=S.calc(S.toInt(a),p);net.push([a.join('.'),p,S.toIP(c.net),S.toIP(c.bc),S.toIP(c.mask),c.usable,c.size])}
const b=js('bizcase.html').split('build();setAll')[0],B=new Function(b+';return{DEF,model}')();
const biz=[];for(let i=0;i<60;i++){const p={};B.DEF.forEach(d=>p[d.k]=d.min+Math.round(Math.random()*(d.max-d.min)/d.st)*d.st);const m=B.model(p);biz.push([p,m.npv,m.pay,m.roi,m.irr])}
const c=js('cvss.html').split('function sevOf')[0],C=new Function(c+';return{M,calc}')();const cv=[];(function go(i,o){if(i===C.M.length){cv.push([{...o},C.calc(o).base]);return}for(const x of C.M[i].o)go(i+1,{...o,[C.M[i].k]:x[0]})})(0,{});
process.stdout.write(JSON.stringify({net,biz,cv}));
