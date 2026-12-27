/* Moteur : energie, choix des bornes, calcul des arrets. Aucune dependance, aucun acces reseau. */
(function(G){
/* secours sur : arriver avec MARGE % meme si la consommation depasse la prevision de 25 % ; PRES : km a ne pas depasser si possible */
const MARGE=8,ALEA=1.25,PRES=30,CRR=.009;
/* Vehicules. cap : kWh utilisables ; masse : a vide + 256 kg ; scx : resistance a l'air ; k : ajustement pour ne pas passer sous la consommation EVKX a 120 km/h ; max : charge conseillee pour une longue pause ; c : [%, kW] sur borne puissante.
   y-std : cale sur ABRP. Autres : capacites EV Database (valeur prudente), courbes et consommations EVKX, poids Tesla et EVKX. k Performance : ecart d'autonomie WLTP */
const C_YLR=[[0,100],[5,108],[10,240],[15,200],[20,183],[25,167],[30,154],[40,128],[50,105],[60,84],[70,71],[80,60],[85,48],[90,39],[95,30],[100,13]],C_3LR=[[0,100],[5,108],[10,245],[15,245],[20,228],[30,184],[40,140],[50,96],[60,78],[70,62],[80,45],[90,30],[100,13]];
const VEH={'y-std':{nom:'Model Y Propulsion (57 kWh)',cap:57.475,masse:2150,scx:.61,k:1,max:100,c:[[0,154],[5,154],[10,148],[15,133],[20,123],[25,118],[30,115],[35,110],[40,102],[45,92],[50,82],[55,76],[60,68],[65,59],[70,53],[75,47],[80,42],[85,36],[90,28],[100,12]]},
 'y-lr':{nom:'Model Y Grande Autonomie (75 kWh)',cap:75,masse:2260,scx:.61,k:1.03,max:90,c:C_YLR},
 'y-perf':{nom:'Model Y Performance (75 kWh)',cap:75,masse:2290,scx:.61,k:1.05,max:90,c:C_YLR},
 '3-std':{nom:'Model 3 Propulsion (57 kWh)',cap:57.5,masse:2016,scx:.51,k:1.04,max:100,c:[[0,50],[2,74],[5,110],[10,165],[15,141],[20,129],[30,120],[40,104],[50,86],[60,68],[70,53],[80,43],[90,34],[100,5]]},
 '3-lr':{nom:'Model 3 Grande Autonomie (75 kWh)',cap:75,masse:2100,scx:.51,k:1.05,max:90,c:C_3LR},
 '3-perf':{nom:'Model 3 Performance (75 kWh)',cap:75,masse:2100,scx:.51,k:1.1,max:90,c:C_3LR}};
let CAP,MASSE,SCX,KV,COURBE,CT;
function vehicule(id){const v=VEH[id];if(!v)throw Error('vehicule');CAP=v.cap;MASSE=v.masse;SCX=v.scx;KV=v.k;COURBE=v.c;CT={};return v}
vehicule('y-std');
const kw=s=>{for(let i=1;i<COURBE.length;i++)if(s<=COURBE[i][0]){const[a,p]=COURBE[i-1],[b,q]=COURBE[i];return p+(q-p)*(s-a)/(b-a)}return COURBE[COURBE.length-1][1]};
function table(p){if(CT[p])return CT[p];const a=[0];for(let s=0;s<100;s++)a.push(a[s]+CAP/100/Math.min(p*.95,kw(s+.5))*60);return CT[p]=a}
/* batterie froide : a moins de 30 min du depart, un tiers de temps de charge en plus (une seule mesure reelle : 48 kW au lieu de 64 a 62 %, 14 degres dehors) */
const froid=t=>t<30?4/3:1;
const dist=(a,b)=>{const c=Math.cos((a[1]+b[1])*Math.PI/360);return Math.hypot((a[0]-b[0])*111.32*c,(a[1]-b[1])*110.57)};
const aux=T=>.4+(T<20?.075*(20-T):.05*(T-20));
/* kWh pour km kilometres a v km/h avec dh metres de denivele, a T degres ; vent de face en km/h (negatif : dans le dos) */
function energie(km,v,dh,T,pluie,vent=0){
 if(!(km>0))return 0;const m=v/3.6,rho=353/(273+T),w=m+vent/3.6;
 const f=MASSE*9.81*CRR*(pluie?1.12:1)+.5*rho*SCX*w*Math.abs(w),e=(f*km*1000+MASSE*9.81*dh)/3.6e6;
 return(e>0?e/.9*KV:e*.7)+aux(T)*km/v;
}
/* Vitesse reglee sur autoroute : 130 au plus. Vitesse d'OSRM (km/h) -> vitesse reelle.
   Jusqu'a 72 : cale sur l'IGN (montagne). OSRM donne environ 88 quand la limite est 110, et 104 quand elle est 130 :
   ces portions prennent la vitesse reglee, sans depasser la limite. Cale sur deux trajets reels chronometres. */
let VM=130;const vitesse=v=>{VM=Math.max(50,Math.min(130,v||130))};
const entre=(v,a,b,x,y)=>x+(y-x)*(v-a)/(b-a);
const reelle=v=>Math.min(VM,v<=55?v/1.25:v<=72?v/(1.25-.39*(v-55)/45):v<87?entre(v,72,87,65.3,110):v<=92?110:v<101?entre(v,92,101,110,130):130);
const facteur=v=>v>0?v/reelle(v):1.25;
/* Meme chose pour Valhalla, qui donne de 105 a 112 sur autoroute ; en dessous de 95, sa duree est gardee */
const facteurV=v=>v>0?v/Math.min(VM,v<=95?v:v<105?entre(v,95,105,95,130):130):1;
/* Trace OSRM -> points cumules {km,min,kwh,x,y,h} */
function profil(route,opt){
 const g=route.geometry.coordinates,P=[{x:g[0][0],y:g[0][1],km:0,min:0,brut:0}];let i=1,km=0,min=0,brut=0;
 for(const l of route.legs){const d=l.annotation.distance,t=l.annotation.duration;
  for(let k=0;k<d.length&&i<g.length;k++,i++){km+=d[k]/1000;min+=t[k]/60*(t[k]>0&&!route.reel?facteur(d[k]/t[k]*3.6):1);brut+=t[k]/60;P.push({x:g[i][0],y:g[i][1],km,min,brut})}
  P[P.length-1].via=true}
 /* echantillon regulier */
 const pas=Math.max(.4,km/1500),Q=[P[0]];
 for(const p of P)if(p.via||p.km-Q[Q.length-1].km>=pas)Q.push(p);
 return Q;
}
function chargerEnergie(Q,opt){
 let e=0;Q[0].kwh=0;const k=1+(opt.corr||0)/100;
 for(let i=1;i<Q.length;i++){const a=Q[i-1],b=Q[i],d=b.km-a.km,t=b.min-a.min;let v=t>0?d/t*60:50;v=Math.max(15,Math.min(opt.vmax||130,v));
  e+=energie(d,v,(b.h??0)-(a.h??0),b.mt?b.mt.t:opt.temp,b.mt?b.mt.pluie>=.2:opt.pluie,b.face||0)*k;b.kwh=e}
 return Q;
}
/* Meteo le long du trajet. E : releves {km,t,pluie,vent,dir}. Pose sur chaque point le releve le plus proche et le vent de face
   (vent mesure a 10 m, reduit a 70 % a hauteur de voiture : hypothese), et limite a 110 km/h les portions rapides sous la pluie. */
function poserMeteo(Q,E,vmax){
 let j=0,plus=0;for(let i=0;i<Q.length;i++){const p=Q[i];while(j<E.length-1&&Math.abs(E[j+1].km-p.km)<=Math.abs(E[j].km-p.km))j++;p.mt=E[j];
  if(i){const a=Q[i-1],o=a.min0??a.min,dt=p.min-o,d=p.km-a.km,cap=Math.atan2((p.x-a.x)*Math.cos(p.y*Math.PI/180),p.y-a.y);
   p.face=.7*E[j].vent*Math.cos(E[j].dir*Math.PI/180-cap);
   if(E[j].pluie>=.2&&dt>0&&vmax>110&&d/dt*60>110)plus+=d/110*60-dt}
  p.min0=p.min;p.min+=plus}
 return plus;
}
/* Trafic : ajoute les minutes perdues. B : bouchons {a,b (km),min} ; reste : minutes reparties sur tout le trajet */
function poserTrafic(Q,B,reste){
 const L=Q[Q.length-1].km||1;for(const p of Q){let x=reste*p.km/L;for(const b of B)x+=b.min*(b.b>b.a?Math.max(0,Math.min(1,(p.km-b.a)/(b.b-b.a))):+(p.km>=b.a));p.min+=x}
}
/* Zones de danger traversees par un trace [[lat,lon],...]. Z : [lon,lat,limite,flou]. Longueur 4 km (voie rapide), 2 km (route) ou 0,3 km (ville).
   Le decalage empeche de deduire la position exacte. */
function zones(g,Z){
 const S=[],G=new Map(),c=.02;let km=0;const cle=(x,y)=>Math.floor(x/c)+','+Math.floor(y/c);
 for(let i=1;i<g.length;i++){const a=[g[i-1][1],g[i-1][0]],b=[g[i][1],g[i][0]],d=dist(a,b),n=Math.max(1,Math.ceil(d/.7));
  for(let q=0;q<n;q++){const u=[a[0]+(b[0]-a[0])*q/n,a[1]+(b[1]-a[1])*q/n],v=[a[0]+(b[0]-a[0])*(q+1)/n,a[1]+(b[1]-a[1])*(q+1)/n],k=cle(u[0],u[1]);S.push([u,v,km+d*q/n,d/n]);G.has(k)?G.get(k).push(S.length-1):G.set(k,[S.length-1])}
  km+=d}
 const R=[];for(const[x,y,l,flou]of Z){let bd=1e9,bk=0;const cx=Math.floor(x/c),cy=Math.floor(y/c);
  for(let a=-1;a<2;a++)for(let b=-1;b<2;b++)for(const i of G.get((cx+a)+','+(cy+b))||[]){const[u,v,k0,L]=S[i],f=Math.cos(y*Math.PI/180),vx=(v[0]-u[0])*f,vy=v[1]-u[1],n2=vx*vx+vy*vy,t=n2?Math.max(0,Math.min(1,((x-u[0])*f*vx+(y-u[1])*vy)/n2)):0,d=dist([x,y],[u[0]+(v[0]-u[0])*t,u[1]+(v[1]-u[1])*t]);if(d<bd){bd=d;bk=k0+t*L}}
  if(bd<=(flou?.09:.045)){const L=l>=110?4:l&&l<=50?.3:2,h=Math.sin(x*1234.5+y*987.6)*4375.5,dec=((h-Math.floor(h))-.5)*.7*L;R.push([Math.max(0,bk+dec-L/2),Math.min(km,bk+dec+L/2),l])}}
 R.sort((a,b)=>a[0]-b[0]);const O=[];for(const r of R){const p=O[O.length-1];if(p&&r[0]<=p[1]){p[1]=Math.max(p[1],r[1]);if(p[2]!==r[2])p[2]=0}else O.push(r)}
 return O;
}
/* Portion d'un trace entre deux kilometres */
function portion(g,a,b){const o=[];let km=0;const pt=(p,q,t)=>[p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t];for(let i=1;i<g.length&&km<=b;i++){const p=g[i-1],q=g[i],d=dist([p[1],p[0]],[q[1],q[0]]);if(d&&km+d>=a){if(!o.length)o.push(pt(p,q,Math.max(0,(a-km)/d)));o.push(pt(p,q,Math.min(1,(b-km)/d)))}km+=d}return o}
/* Stations a moins de R km du trace, avec leur position sur le trajet */
function corridor(S,Q,R){
 const g=new Map(),c=.1,key=(x,y)=>Math.floor(x/c)+','+Math.floor(y/c);
 Q.forEach((p,i)=>{const k=key(p.x,p.y);g.has(k)?g.get(k).push(i):g.set(k,[i])});
 const w=Math.ceil(R/7),out=[];
 for(const s of S){let bd=1e9,bi=-1;const cx=Math.floor(s.x/c),cy=Math.floor(s.y/c);
  for(let a=-w;a<=w;a++)for(let b=-w;b<=w;b++){const l=g.get((cx+a)+','+(cy+b));if(l)for(const i of l){const d=dist([s.x,s.y],[Q[i].x,Q[i].y]);if(d<bd){bd=d;bi=i}}}
  if(bd<=R)out.push({s,d:bd,i:bi,km:Q[bi].km,ke:Q[bi].kwh,min:Q[bi].min,brut:Q[bi].brut,hr:Q[bi].h})}
 return out;
}
/* Garde au plus max stations, reparties sur tout le trajet */
function selection(C,L,max){
 if(C.length<=max)return C.sort((a,b)=>a.km-b.km);
 const nb=Math.max(4,Math.round(max/4)),B=Array.from({length:nb},()=>[]);
 for(const c of C)B[Math.min(nb-1,Math.floor(c.km/L*nb))].push(c);
 const cout=c=>c.d*2.6+Math.max(0,150-c.s.p)*.12+(100-c.s.fiab)*.5+(c.s.ok<2?12:c.s.ok<4?4:0)+c.s.eur*25+(c.s.multi<2?4:0)+(c.s.sur?0:8);
 B.forEach(b=>b.sort((a,c)=>cout(a)-cout(c)));const R=[];
 /* d'abord une station sure par troncon, pour les secours */
 for(const b of B){const k=b.findIndex(c=>c.s.sur);if(k>=0&&R.length<max)R.push(...b.splice(k,1))}
 for(let r=0;R.length<max&&r<200;r++)for(const b of B)if(b[r]&&R.length<max)R.push(b[r]);
 return R.sort((a,b)=>a.km-b.km);
}
/* Ce que chaque option cherche a reduire : W = [poids d'un euro, poids d'une minute], pen = penalites de fiabilite, plein = attente probable */
function regles(P,mode){
 const W=mode==='rapide'?[1e-4,1]:mode==='prix'?[1,.002]:[1,P.val/60];
 const pen=s=>mode==='rapide'?(s.ok<2?6:0):mode==='prix'?(s.ok<2?6:0)*W[1]:((100-s.fiab)+(s.ok<2?12:s.ok<4?5:0)+(s.om>=70?10:0)+(s.multi===1?4:s.multi===0?12:0))*W[1];
 /* station pleine au moment du calcul : attente probable si on y arrive bientot */
 const plein=(s,x)=>P.direct&&s.lib===0&&x<90?(mode==='prix'?.15:mode==='rapide'?10:10*W[1]):0;
 return{W,pen,plein}}
/* Note d'un trajet complet, peage compris : sert a comparer des routes differentes. Le plus petit gagne. */
function note(o,P,mode,peage=0){const{W,pen,plein}=regles(P,mode);return o.t*W[1]+(o.e+peage)*W[0]+o.stops.reduce((z,q)=>z+pen(q.s)+plein(q.s,q.at),0)}
/* Trajet reel plus long que prevu (T : un {km,min} par troncon entre arrets) : ajoute les kilometres, la charge et le temps qui manquent. Faux si la batterie ou le secours ne suivent plus */
function ajuste(o,X,P,T){const S=o.stops,h=100/CAP;let retard=0,pris=null;const plus=(q,m)=>{const a=Math.max(q.rep||0,q.m+5);q.m+=m;retard+=Math.max(q.rep||0,q.m+5)-a};
 for(let n=0;n<=S.length;n++){const q=S[n],a=n?S[n-1].i+1:0,b=q?q.i+1:X.fin,x=Math.max(0,T[n].km-X.k(a,b)),z=x>.5?Math.ceil(X.e(a,b)*h/X.k(a,b)*x):0;
  if(z&&pris){const ct=table(pris.s.p),d=pris.d+z;if(d>100)return false;const m=(ct[d]-ct[pris.d])*(pris.froid?4/3:1),eu=z/100*CAP*pris.s.eur;pris.d=d;pris.e+=eu;o.e+=eu;plus(pris,m)}
  retard+=Math.max(0,T[n].min-X.t(a,b));
  if(q){q.at+=retard;if(z&&!pris){const c=X.C[q.i],a2=q.a-z,ct=table(q.s.p);if(a2<Math.max(P.mini,P.secours===2?c.sec+MARGE:P.secours?c.sec1+3:0))return false;const m=(ct[q.a]-ct[a2])*(q.froid?4/3:1),eu=z/100*CAP*q.s.eur;q.a=a2;q.e+=eu;o.e+=eu;plus(q,m)}pris=q}
  else if(z&&!pris){o.a-=z;if(o.a<P.fin)return false}}
 o.t+=retard;return true}
/* M : temps (min) et km entre tous les points. Points : 0 depart, 1..n stations, puis etapes, puis arrivee. P.sauf : arrets exclus.
   P.repas = {dur, F:[[debut,fin]], ok(i,t)} : un repas de dur minutes par periode F, pris a un arrêt pendant la charge. lab[i][r] : r repas deja pris */
function solve(M,P,mode){
 const{t,k,e,C,via,fin}=M,n=C.length,{W,pen,plein}=regles(P,mode),pc=x=>x/CAP*100;
 const rep=P.repas,nr=rep?rep.F.length:0,lab=C.map(()=>Array.from({length:nr+1},()=>({})));let best=null;
 const mini=j=>Math.max(P.mini,P.secours===2?C[j].sec+MARGE:P.secours?C[j].sec1+3:0);
 const put=(j,soc,c,l)=>{const a=Math.floor(soc+1e-6);if(C[j].relais||P.sauf?.has(j)||a<mini(j))return;const o=lab[j][l.r][a];if(!o||c<o.c)lab[j][l.r][a]={...l,c,a}};
 const end=(soc,c,l)=>{if(soc+1e-6<P.fin||l.r<nr)return;if(!best||c<best.c)best={...l,c,a:soc}};
 end(P.soc-pc(e(0,fin)),t(0,fin)*W[1],{t:t(0,fin),e:0,r:0,prev:null});
 for(let j=0;j<n;j++){const x=t(0,j+1);if(x<1e8)put(j,P.soc-pc(e(0,j+1)),x*W[1],{t:x,e:0,r:0,prev:null})}
 for(let i=0;i<n;i++){const s=C[i].s,ct=table(s.p),L=lab[i].flatMap(o=>Object.values(o));if(!L.length)continue;const sorties=[],te=t(i+1,fin),ee=pc(e(i+1,fin));
  for(let j=i+1;j<n;j++){if(C[j].km-C[i].km<8)continue;const x=t(i+1,j+1);if(x<1e8)sorties.push([j,x,pc(e(i+1,j+1))])}
  for(let d=20;d<=P.max;d++){const N=[];
   for(const l of L){if(d-l.a<5)continue;const m=(ct[d]-ct[l.a])*froid(l.t),eu=(d-l.a)/100*CAP*s.eur,f=l.r<nr&&rep.F[l.r],mange=f&&l.t>=f[0]&&l.t<=f[1]&&rep.ok(i,l.t);
    for(let z=0;z<=(mange?1:0);z++){const w=z?Math.max(rep.dur,m+5):m+5,c=l.c+w*W[1]+eu*W[0]+pen(s)+plein(s,l.t),n=l.r+z;if(!N[n]||c<N[n].c)N[n]={c,t:l.t+w,e:l.e+eu,l,m,eu,z}}}
   N.forEach((b,n)=>{const prev={i,s,d,a:b.l.a,m:b.m,e:b.eu,at:b.l.t,prev:b.l.prev};if(b.z)prev.rep=rep.dur;if(froid(b.l.t)>1)prev.froid=1;
    end(d-ee,b.c+te*W[1],{t:b.t+te,e:b.e,r:n,prev});
    for(const[j,x,q]of sorties)if(d-q>=P.mini)put(j,d-q,b.c+x*W[1],{t:b.t+x,e:b.e,r:n,prev})});
  }}
 if(!best)return null;const stops=[];for(let q=best.prev;q;q=q.prev)stops.unshift(q);return{t:best.t,e:best.e,a:best.a,stops};
}
/* Assemble temps, distances et energies. D, K : matrices OSRM (s, m) */
function matrice(D,K,C,Q,etapes,opt){
 const n=C.length,N=n+2+etapes.length,fin=N-1,L=Q[Q.length-1],cor=1+(opt.corr||0)/100;
 const pos=i=>i===0?Q[0]:i<=n?{km:C[i-1].km,kwh:C[i-1].ke,h:C[i-1].hr,min:C[i-1].min,brut:C[i-1].brut}:i===fin?L:etapes[i-n-1];
 const alt=i=>i>0&&i<=n?C[i-1].s.alt??pos(i).h:pos(i).h;
 const passage=(a,b)=>{const r=[a];etapes.forEach((v,q)=>{if(v.km>pos(a).km+.5&&v.km<pos(b).km-.5)r.push(n+1+q)});r.push(b);return r};
 const somme=(X,a,b,u)=>{const r=passage(a,b);let z=0;for(let i=1;i<r.length;i++){const v=X[r[i-1]][r[i]];if(v==null)return 1e9;z+=v*u}return z};
 const t=(a,b)=>{const z=somme(D,a,b,1/60);if(z>1e6)return 1e9;const p=pos(a),r=pos(b);return Math.max(0,r.min-p.min)+Math.max(0,z-(r.brut-p.brut))*1.15},k=(a,b)=>somme(K,a,b,.001);
 /* opt.ecart : route differente de celle d'OSRM (moins de peages). Detour a l'aller et au retour : mesure par la page (ec en km, em en min), sinon estime a 1,4 fois la distance a vol d'oiseau, a 50 km/h */
 const ec=i=>i>0&&i<=n?C[i-1].ec??Math.max(.3,C[i-1].d*1.4):0,em=i=>i>0&&i<=n?C[i-1].em??ec(i)*1.2:0,t2=(a,b)=>Math.max(0,pos(b).min-pos(a).min)+em(a)+em(b),k2=(a,b)=>Math.max(0,pos(b).km-pos(a).km)+ec(a)+ec(b);
 const memo=new Float32Array(N*N).fill(-1);
 /* energie du trace entre les deux projections, plus le detour a 70 km/h et l'ecart d'altitude */
 const e=(a,b)=>{const q=a*N+b;if(memo[q]>=0)return memo[q];const p=pos(a),r=pos(b),kk=(opt.ecart?k2:k)(a,b);let v;
  if(kk>1e5)v=1e9;else{const base=Math.max(0,r.kwh-p.kwh),det=Math.max(0,kk-(r.km-p.km));const ha=(alt(a)??0)-(p.h??0),hb=(alt(b)??0)-(r.h??0);
   v=Math.max(base+energie(det,70,0,opt.temp,opt.pluie)*cor+(hb>0?hb/.9:hb*.7)*MASSE*9.81/3.6e6-(ha>0?ha*.7:ha/.9)*MASSE*9.81/3.6e6,kk*.03)}
  return memo[q]=v};
 /* trajet direct station -> station de secours, sans passer par le trace */
 const direct=(a,b)=>{const kk=(K[a][b]??1e9)/1000,t0=(D[a][b]??1e9)/60,tt=t0*facteur(kk/t0*60||50);if(kk>1e5)return 1e9;const dh=(alt(b)??0)-(alt(a)??0);return energie(kk,Math.max(30,Math.min(opt.vmax||130,kk/tt*60||50)),dh+8*kk*.3,opt.temp,opt.pluie)*cor};
 /* secs : stations de secours a portee ; sec : batterie mini (%, alea compris) vers une station sure hors du site ; sec1 : vers n'importe quelle autre */
 C.forEach((c,i)=>{c.sec=c.sec1=1e9;c.secs=[];C.forEach((o,j)=>{if(i===j||o.s.ok<1||dist([c.s.x,c.s.y],[o.s.x,o.s.y])<.05&&o.s.n===c.s.n)return;const pct=direct(i+1,j+1)/CAP*100;if(pct>100)return;const t0=D[i+1][j+1]/60,km=K[i+1][j+1]/1000;if(pct<c.sec1)c.sec1=pct;if(o.s.sur&&km>=1&&pct*ALEA<c.sec)c.sec=pct*ALEA;c.secs.push({s:o.s,j,km,pct,min:t0>0?t0*facteur(km/t0*60):0})})});
 return{t:opt.ecart?t2:t,k:opt.ecart?k2:k,e,C,via:etapes,fin};
}
/* Secours d'un arret. plan : station sure, hors du site, qui fait perdre le moins de temps (route + charge + reste du trajet),
   en y arrivant avec MARGE % ; a defaut une station non garantie avec 3 %. place : station sure sur le meme site. */
function choixSecours(M,q,direct){
 const c=M.C[q.i],reste=M.t(q.i+1,M.fin);
 const choix=(L,marge,alea=1)=>{let b=null;for(const o of L){if(q.a-o.pct*alea<marge)continue;const s=o.s,a=Math.floor(q.a-o.pct),ct=table(s.p),d=Math.min(100,Math.max(q.d,a+5));
  const perdu=o.min+ct[d]-ct[a]+5+M.t(o.j+1,M.fin)-reste+(100-s.fiab)*.5+(s.ok<2?8:s.ok<4?3:0)+(direct&&s.lib===0?15:0);
  if(!b||perdu<b.perdu)b={...o,perdu,a}}return b};
 const loin=c.secs.filter(o=>o.km>=1),surs=loin.filter(o=>o.s.sur),sur=choix(surs.filter(o=>o.km<=PRES),MARGE,ALEA)||choix(surs,MARGE,ALEA);
 return{plan:sur?{...sur,sur:1}:choix(loin,3)||choix(c.secs,3),place:choix(c.secs.filter(o=>o.km<1&&o.s.sur),3)}}
/* Peages : gares franchies dans l'ordre du trace, puis prix. Une gare ne compte que si le trace passe dessus (barriere : 25 m, sortie : 9 m).
   Sortie : il faut aussi rouler a moins de 80 km/h (vit, m/s par segment), sinon le trace longe l'autoroute sans sortir.
   Regle : barriere a prix fixe, sinon couple entree-sortie, sinon prix inconnu. Jamais de prix devine. */
function peages(g,P,vit,quand){
 if(!P.index)P.index=P.g.map((q,i)=>[i,Math.min(...q[2].map(p=>p[0])),Math.max(...q[2].map(p=>p[0])),Math.min(...q[2].map(p=>p[1])),Math.max(...q[2].map(p=>p[1]))]);
 const K=[0];let a0=90,a1=-90,o0=180,o1=-180;for(let i=0;i<g.length;i++){if(i)K.push(K[i-1]+dist([g[i-1][1],g[i-1][0]],[g[i][1],g[i][0]]));a0=Math.min(a0,g[i][0]);a1=Math.max(a1,g[i][0]);o0=Math.min(o0,g[i][1]);o1=Math.max(o1,g[i][1])}
 const pts=[];for(const[i,b,c,d,e]of P.index)if(c>a0-.01&&b<a1+.01&&e>o0-.01&&d<o1+.01)for(const p of P.g[i][2])pts.push([i,p[0],p[1],p[2]]);
 const V=[],lent=vit&&vit.length===g.length-1?k=>{let m=1e3;for(let j=k-2;j<=k;j++)if(vit[j]>0)m=Math.min(m,vit[j]);return m<22.2}:()=>true,garde=c=>{if(c.d<(c.bar?.025:.009)&&(c.bar||lent(c.k)))V.push(c)};
 for(const[i,la,lo,bar]of pts){const f=111.32*Math.cos(la*Math.PI/180);let c=null;
  for(let k=1;k<g.length;k++){const p=g[k-1],q=g[k];if((p[0]<la-.004&&q[0]<la-.004)||(p[0]>la+.004&&q[0]>la+.004)||(p[1]<lo-.006&&q[1]<lo-.006)||(p[1]>lo+.006&&q[1]>lo+.006)){if(c){garde(c);c=null}continue}
   const x=(p[1]-lo)*f,y=(p[0]-la)*110.57,dx=(q[1]-lo)*f-x,dy=(q[0]-la)*110.57-y,n=dx*dx+dy*dy,t=n?Math.max(0,Math.min(1,-(x*dx+y*dy)/n)):0,d=Math.hypot(x+t*dx,y+t*dy),km=K[k-1]+(K[k]-K[k-1])*t;
   if(c&&d>.15){garde(c);c=null}
   if(d<=.15&&(!c||d<c.d))c={i,d,km,bar,k}}
  if(c)garde(c)}
 V.sort((a,b)=>a.km-b.km);const G=[];for(const v of V){if(!v.bar&&V.some(b=>b.bar&&Math.abs(b.km-v.km)<.6))continue;const u=G[G.length-1];if(!u||u.i!==v.i||v.km-u.km>(v.bar?1.5:.25))G.push(v)}
 const prix=(a,b)=>{if(a===b)return null;const L=P.p[Math.min(a,b)],m=Math.max(a,b);if(L)for(let k=0;k<L.length;k+=2)if(L[k]===m)return L[k+1]/10;return null},nom=i=>P.g[i][0],R=[];
 for(let k=0;k<G.length;k++){const v=G[k],u=G[k+1],x=P.g[v.i],md=quand?(quand.getMonth()+1)*100+quand.getDate():0,fixe=x[4]&&md>=615&&md<=915?x[4]:x[3];let c;
  if(fixe>=0){R.push({n:[nom(v.i)],r:P.g[v.i][1],km:v.km,e:fixe/10});continue}
  if(u&&P.g[u.i][3]<0&&(c=prix(v.i,u.i))!=null){R.push({n:[nom(v.i),nom(u.i)],r:P.g[v.i][1],km:v.km,e:c});k++;continue}
  const w=G[k-1];if(w&&!w.bar&&(c=prix(w.i,v.i))!=null){R.push({n:[nom(w.i),nom(v.i)],r:P.g[v.i][1],km:w.km,e:c});continue}
  R.push({n:[nom(v.i)],r:P.g[v.i][1],km:v.km,e:null})}
 return{L:R,e:Math.round(R.reduce((z,x)=>z+(x.e||0),0)*10)/10,inconnu:R.filter(x=>x.e==null)}}
/* Horaires OpenStreetMap : ouvert de d (Date) pendant dur minutes ? vrai, faux, ou null si inconnu ou trop complique */
function ferie(d){const y=d.getFullYear(),a=y%19,b=y/100|0,c=y%100,e=(19*a+b-(b/4|0)-((b-((b+8)/25|0)+1)/3|0)+15)%30,f=(32+2*(b%4)+2*(c/4|0)-e-c%4)%7,g=(a+11*e+22*f)/451|0,n=e+f-7*g+114,p=new Date(y,(n/31|0)-1,n%31+1),j=Math.round((new Date(y,d.getMonth(),d.getDate())-p)/864e5);
 return[1,39,50].includes(j)||['1/1','1/5','8/5','14/7','15/8','1/11','11/11','25/12'].includes(d.getDate()+'/'+(d.getMonth()+1))}
function ouvert(h,d,dur=0){if(!h)return null;h=h.trim();const fer=ferie(d);if(h==='24/7')return fer?null:true;
 const N=['Su','Mo','Tu','We','Th','Fr','Sa'],J=d.getDay(),t0=d.getHours()*60+d.getMinutes();let T=null,ph=0,vu=0;
 for(const R of h.replace(/,\s*(?=(?:Mo|Tu|We|Th|Fr|Sa|Su)[^;]*?\d\d:)(?<=\d\s*,\s*)/g,';').split(';')){const x=R.trim();if(!x)continue;
  const m=/^((?:(?:Mo|Tu|We|Th|Fr|Sa|Su|PH|SH)(?:\s*-\s*(?:Mo|Tu|We|Th|Fr|Sa|Su))?\s*,?\s*)*):?\s*(off|closed|\d\d?:\d\d\s*-\s*\d\d?:\d\d(?:\s*,\s*\d\d?:\d\d\s*-\s*\d\d?:\d\d)*)$/.exec(x);if(!m)return null;
  let mien=!m[1].trim(),pH=0;for(const k of m[1].split(',')){const[a,b]=k.trim().split(/\s*-\s*/);if(!a)continue;if(a==='PH'){pH=1;continue}if(a==='SH')continue;const u=N.indexOf(a),v=b?N.indexOf(b):u;if(u<=v?J>=u&&J<=v:J>=u||J<=v)mien=1}
  const P=/^[oc]/.test(m[2])?[]:m[2].split(',').map(k=>k.split('-').map(z=>{const[H,M]=z.trim().split(':');return H*60+ +M}));
  if(pH&&fer){T=P;ph=1}else if(mien&&!ph){T=P}vu=1}
 if(!vu||fer&&!ph)return null;if(!T)return false;return T.some(([a,b])=>t0>=a&&t0+dur<=(b<=a?b+1440:b))}
G.Moteur={froid,vitesse,facteurV,get CAP(){return CAP},VEH,vehicule,note,ajuste,ouvert,peages,choixSecours,poserMeteo,poserTrafic,zones,portion,energie,profil,chargerEnergie,corridor,selection,solve,matrice,table,dist,facteur};
})(typeof window==='undefined'?globalThis:window);
