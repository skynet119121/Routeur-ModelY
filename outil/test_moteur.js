/* Compare le moteur a un calcul exhaustif sur 150 trajets simules. Usage : node outil/test_moteur.js */
require('../moteur.js');const M=Moteur;let bad=0,nr=0,s=7;const r=()=>(s=(s*16807)%2147483647)/2147483647;
for(let q=0;q<150;q++){const L=150+r()*350,n=4+Math.floor(r()*9);const C=Array.from({length:n},()=>({km:5+r()*(L-10),x:r()*6})).sort((a,b)=>a.km-b.km);C.forEach((c,i)=>c.s={p:[50,150,300][i%3],eur:.3+r()*.4,ok:4,fiab:95,multi:2,om:0});
 C.forEach(c=>c.sec=r()*12-5);const pos=i=>i===0?{km:0,x:0}:i<=n?C[i-1]:{km:L,x:0},k=(a,b)=>pos(b).km-pos(a).km+pos(a).x+pos(b).x,t=(a,b)=>k(a,b)*.7,e=(a,b)=>k(a,b)*(.15+.04*Math.abs(Math.sin(a*7+b)));
 const P={soc:40+r()*60,mini:10,fin:15,val:15,max:90,secours:2},m={t,k,e,C,fin:n+1,via:[]},pc=x=>x/M.CAP*100;let bt=1e9,be=1e9;if(P.soc-pc(e(0,n+1))>=15){bt=t(0,n+1);be=0}
 const mi=j=>Math.max(10,C[j].sec+8),ch=(i,a,d)=>{const c=M.table(C[i].s.p);return[c[d]-c[Math.floor(a)]+5,(d-a)/100*M.CAP*C[i].s.eur]};
 const go=(i,a,T,E,z)=>{if(a<mi(i))return;for(let d=Math.max(20,Math.ceil(a)+5);d<=90;d+=z?1:1){let[mm,ee]=ch(i,a,d);mm=(mm-5)*M.froid(T)+5;if(d-pc(e(i+1,n+1))>=15){bt=Math.min(bt,T+mm+t(i+1,n+1));be=Math.min(be,E+ee);if(1)break}}
  if(z<2)for(let d=Math.max(20,Math.ceil(a)+5);d<=90;d+=2){let[mm,ee]=ch(i,a,d);mm=(mm-5)*M.froid(T)+5;for(let j=i+1;j<n;j++)if(C[j].km-C[i].km>=8)go(j,d-pc(e(i+1,j+1)),T+mm+t(i+1,j+1),E+ee,z+1)}};
 for(let i=0;i<n;i++)go(i,P.soc-pc(e(0,i+1)),t(0,i+1),0,1);
 const a=M.solve(m,P,'rapide'),b=M.solve(m,P,'prix');nr++;
 if(bt<1e8&&!a||a&&(a.t>bt+2||b.e>be+.6||a.stops.some(x=>x.a<mi(x.i)-1e-6)||a.a<15-1e-6)){bad++;console.log(q,a&&a.t.toFixed(1),bt.toFixed(1),b&&b.e.toFixed(2),be.toFixed(2))}}
/* repas : meme comparaison, avec un arret de 45 min obligatoire dans une periode, a certaines bornes seulement (2 arrets au plus) */
let rp=0,sans=0;for(let q=0;q<150;q++){const L=150+r()*200,n=4+Math.floor(r()*6),C=Array.from({length:n},()=>({km:5+r()*(L-10),x:r()*6})).sort((a,b)=>a.km-b.km);C.forEach((c,i)=>{c.s={p:[50,150,300][i%3],eur:.4,ok:4,fiab:95,multi:2,om:0};c.sec=r()*10-5;c.mange=r()<.5});
 const pos=i=>i===0?{km:0,x:0}:i<=n?C[i-1]:{km:L,x:0},k=(a,b)=>pos(b).km-pos(a).km+pos(a).x+pos(b).x,t=(a,b)=>k(a,b)*.7,e=(a,b)=>k(a,b)*.17,F=[30+r()*60,130+r()*60],ok=(i,x)=>C[i].mange,P={soc:50+r()*50,mini:10,fin:15,val:40,max:90,secours:2,repas:{dur:45,F:[F],ok}},m={t,k,e,C,fin:n+1,via:[]},pc=x=>x/M.CAP*100,mi=j=>Math.max(10,C[j].sec+8);let bt=1e9;
 const go=(i,a,T,z,vu)=>{a=Math.floor(a+1e-6);if(a<mi(i))return;const c=M.table(C[i].s.p);for(let d=Math.max(20,a+5);d<=90;d++)for(let g=0;g<=(!vu&&ok(i)&&T>=F[0]&&T<=F[1]?1:0);g++){const x=(c[d]-c[a])*M.froid(T)+5,w=g?Math.max(45,x):x;if((vu||g)&&d-pc(e(i+1,n+1))>=15)bt=Math.min(bt,T+w+t(i+1,n+1));if(z<2)for(let j=i+1;j<n;j++)if(C[j].km-C[i].km>=8&&d-pc(e(i+1,j+1))>=10)go(j,d-pc(e(i+1,j+1)),T+w+t(i+1,j+1),z+1,vu||g)}};
 for(let i=0;i<n;i++)go(i,P.soc-pc(e(0,i+1)),t(0,i+1),1,0);
 const o=M.solve(m,P,'rapide');rp++;if(!o)sans++;const E=o?o.stops.filter(x=>x.rep):[];
 if(o&&(E.length!==1||E[0].at<F[0]-1e-6||E[0].at>F[1]+1e-6||!C[E[0].i].mange||o.stops.some(x=>x.a<mi(x.i)-1e-6))||bt<1e8&&(!o||o.t>bt+2)){bad++;console.log('repas',q,o&&o.t.toFixed(1),bt.toFixed(1))}}
console.log('repas',rp,'dont impossibles',sans);
console.log('cas',nr,'ecarts',bad);process.exit(bad?1:0)
