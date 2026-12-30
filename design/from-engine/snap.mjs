import fs from "node:fs";
import {Simulation,without,cases} from "./engine.js"; import {LEVELS} from "./levels.js";
const R=x=>+x.toFixed(3);
function snap(id,from,at,end,rateOf,leversOf,sel){
 const L=LEVELS.find(l=>l.id===id), s=new Simulation(L.level); let hs=0,cs=0,hj=0,cj=0; const hist=L.rows.map(()=>[]),nh={},debt={hist:[],fut:[]}; let P;
 const k=s.config.shared; const STEP=1/96;
 const point=()=>{const p=s.point();const sum=hs-cs,fx=(h,c,v)=>{const d=v-(h-c);return d>0?[h+d,c]:[h,c-d]};[hs,cs]=fx(hs,cs,p.output);[hj,cj]=fx(hj,cj,(s.config.settings.normalUnemployment-p.unemployment)*2);
  const costs=p.realRate+p.strainCost+p.panicCost-s.config.settings.neutralRate;
  return {...p,hs,cs,hj,cj,loanCosts:costs,houseAim:(Math.exp(-k.houseRateEffect*costs+k.trendChasing*(p.houseTrend+s.inputs().optimism))-1)*100,levers:{...s.playerLevers}}};
 while(s.year<at-1e-6){ s.playerRate=rateOf?rateOf(s.year):null; s.playerLevers=leversOf?leversOf(s.year):{}; const p=point();
  let a=0,b=0;for(const v of Object.values(p.spendingFrom))v>0?a+=v:b-=v; hs+=STEP*(a-hs);cs+=STEP*(b-cs);hj+=STEP*2*(p.hs-hj);cj+=STEP*2*(p.cs-cj);
  if(s.year>=from-1e-6&&Math.round((s.year-from)*96)%8===0){L.rows.forEach((r,i)=>hist[i].push(R(r.of(p))));debt.hist.push(R((p.debt||0)-70));for(const n in L.nodes){const [h,c]=L.nodes[n].dev(p,L,"en");(nh[n]??=[]).push(R(h-c))}}
  s.advance(STEP);}
 s.playerRate=rateOf?rateOf(s.year):null; s.playerLevers=leversOf?leversOf(s.year):{}; P=point();
 const nodes={};for(const n in L.nodes){const d=L.nodes[n],[h,c]=d.dev(P,L,"en");nodes[n]={at:d.at,small:d.small||0,name:d.name.en,val:d.val(P,L,"en"),sub:d.sub?.en||"",h:R(h),c:R(c),aim:d.aim?R(d.aim(P)):null,max:d.max,goal:d.goal??null,hist:nh[n]}}
 const edges=L.edges.map(e=>{const [h,c]=e.flow(P,L);return{from:e.from,to:e.to,bend:e.bend||0,self:e.self||0,h:R(h),c:R(c),max:L.nodes[e.to].max}});
 const q=s, fut=L.rows.map(()=>[]); q.level.events=(q.level.events||[]).filter(e=>e.from<=q.year&&q.year<e.to).map(e=>({...e,scare:0,to:q.year+99}));
 for(let j=0;j<=24&&q.year<end;j++){const p=q.point();L.rows.forEach((r,i)=>fut[i].push(R(r.of(p))));for(let m=0;m<8;m++){const z=point();if(!m)debt.fut.push(R((z.debt||0)-70));if(!m)for(const n in L.nodes){const [h,c]=L.nodes[n].dev(z,L,'en');(nodes[n].fut??=[]).push(R(h-c))}let a=0,b=0;for(const v of Object.values(z.spendingFrom))v>0?a+=v:b-=v;hs+=STEP*(a-hs);cs+=STEP*(b-cs);hj+=STEP*2*(z.hs-hj);cj+=STEP*2*(z.cs-cj);q.advance(STEP)}}
 debt.now=R((P.debt||0)-70);debt.push=R(P.borrowing||0);return {debt,id,title:L.title.en,goal:L.goal.en,start:from,end,at,nodes,edges,loops:L.loops.map(l=>({at:l.at,name:l.name.en,heat:R(l.heat(P))})),rows:L.rows.map((r,i)=>({name:r.name.en,normal:r.normal,up:r.up,span:r.span,goal:r.goal??null,val:r.val(P),hist:hist[i],fut:fut[i]})),p:{sf:P.spendingFrom,rate:R(P.rate),loan:R(P.borrowingRate),strain:R(P.strainCost),panic:R(P.panicCost),exp:R(P.expectedInflation)}};
}
const d={crisis:snap("crisis",2004,2009,2014,null,y=>y>=2008.75?{guarantee:.9,rescue:2,spending:y>=2009-1e-6?2:0}:{}),
 tap:snap("tap",0,2+2/12,8,y=>y<23/12?4:0,null)};
fs.writeFileSync("../pictures/data.js","// Recorded from the project's engine.\nconst DATA = "+JSON.stringify(d)+";\n");
for(const k in d){for(const n in d[k].nodes){const z=d[k].nodes[n];console.log(k,n,z.val,z.h,z.c,z.aim)};for(const e of d[k].edges)console.log("  ",e.from,"->",e.to,e.h,e.c,"/",e.max);console.log(d[k].loops,d[k].p)}
