{
let encours=0;
const $=i=>document.getElementById(i),M=Moteur,KEY='toutes-bornes-1',esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const num=s=>{const t=String(s??'').trim().replace(',','.').replace('−','-');return /^-?\d+(\.\d+)?$/.test(t)?+t:NaN},fr=(n,d=0)=>n.toLocaleString('fr-FR',{minimumFractionDigits:d,maximumFractionDigits:d}),eur=n=>n.toLocaleString('fr-FR',{style:'currency',currency:'EUR'}),hm=m=>{m=Math.round(m);return m<60?m+' min':Math.floor(m/60)+' h '+String(m%60).padStart(2,'0')};
const OSRM='https://router.project-osrm.org',GEO='https://data.geopf.fr',LIVE='https://proxy.transport.data.gouv.fr/resource/consolidation-nationale-irve-dynamique';
const MP=['Hors MultiPass connu','Partenaire annoncé','Testé avec succès','Natif'];
const F={soc:'80',niv:'1',vmax:'130',mini:'10',fin:'15',val:'15',corr:'0',temp:'',tt:''};
let S={...F,off:{},eur:{},non:{},oui:{}},B,PRIX={},ST=[],L={de:null,via:null,a:null},live=null,liveT=0;
try{S={...S,...JSON.parse(localStorage.getItem(KEY))}}catch{}
const garde=()=>{try{localStorage.setItem(KEY,JSON.stringify(S))}catch{}};
const dit=(t,b)=>{$('msg').textContent=t;$('msg').classList.toggle('bad',!!b)};
/* une seconde tentative si la connexion est coupee ou si le service a un incident */
const js=async(u,o,n=1)=>{let r;try{r=await fetch(u,{signal:AbortSignal.timeout(30000),...o});if(r.status>=500)throw Error(r.status)}catch(e){if(!n)throw e;await new Promise(z=>setTimeout(z,1500));return js(u,o,0)}if(!r.ok)throw Error(r.status);return r.json()};
const local=d=>new Date(d-d.getTimezoneOffset()*6e4).toISOString().slice(0,16);
Object.keys(F).forEach(k=>{$(k).value=S[k];$(k).addEventListener('input',()=>{S[k]=$(k).value;garde()})});
$('quand').value=local(new Date());

/* adresses */
for(const k of['de','via','a']){let h,no=0;const box=$('s-'+k);
 $(k).addEventListener('input',()=>{L[k]=null;clearTimeout(h);const q=$(k).value.trim(),me=++no;if(q.length<3){box.innerHTML='';return}
  h=setTimeout(async()=>{try{const r=await cherche(q,5);if(me!==no||L[k]||encours)return;box.innerHTML='';r.forEach(x=>{const b=document.createElement('button');b.type='button';b.textContent=x.nom;b.onclick=()=>{choisit(k,x);box.innerHTML=''};box.append(b)})}catch{}},350)});}
/* les communes dont le nom correspond passent avant les rues et lieux-dits homonymes ; metropole seulement */
const net=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/\(.*?\)/g,'').replace(/\bst\b/g,'saint').replace(/\bste\b/g,'sainte').replace(/[^a-z0-9]+/g,' ').trim();
const cherche=async(q,n)=>{const u=`${GEO}/geocodage/search?q=${encodeURIComponent(q)}&autocomplete=1&limit=`,[v,r]=await Promise.all([js(u+'8&type=municipality').catch(()=>({features:[]})),js(u+'8')]),k=net(q),vu=new Set();
 const rang=f=>{const p=f.properties,m=net(p.name||'');return p.type!=='municipality'?2:m===k||net(p.label+' '+p.postcode)===k?0:m.startsWith(k)?1:3};
 return[...v.features.filter(f=>rang(f)<2),...r.features].filter(f=>{const[x,y]=f.geometry.coordinates,c=f.properties.id||f.properties.label;return x>-5.5&&x<9.8&&y>41&&y<51.3&&!vu.has(c)&&vu.add(c)}).map((f,i)=>{const r=rang(f);return[r<2?0:1,r<2?-(f.properties.population||0)*(r?1:20):0,i,f]}).sort((a,b)=>a[0]-b[0]||a[1]-b[1]||a[2]-b[2]).slice(0,n).map(([,,,f])=>({nom:f.properties.label+(f.properties.type==='municipality'?` (${f.properties.context.split(',')[0]})`:''),x:f.geometry.coordinates[0],y:f.geometry.coordinates[1]}))};
const choisit=(k,x)=>{L[k]=x;$(k).value=x.nom};
$('ici').onclick=()=>{dit('Recherche de ta position…');navigator.geolocation?navigator.geolocation.getCurrentPosition(p=>{choisit('de',{nom:'Ma position',x:p.coords.longitude,y:p.coords.latitude});$('quand').value=local(new Date());dit('')},()=>dit('Position refusée ou introuvable. Saisis une adresse.',1),{enableHighAccuracy:true,timeout:15000}):dit('Position indisponible.',1)};
async function lieu(k){if(L[k])return L[k];const q=$(k).value.trim();if(!q)return null;const r=await cherche(q,1);if(!r.length)throw Error('adresse:'+q);choisit(k,r[0]);$('s-'+k).innerHTML='';return r[0]}

/* donnees */
/* Prix, du plus sur au moins sur : le tien, Tesla ou tarif MultiPass connu, la station (base nationale), la mediane du reseau (base), une source web */
const jour=d=>new Date(d+'T12:00').toLocaleDateString('fr-FR'),ancien=d=>Date.now()-new Date(d+'T12:00')>90*864e5;
function prixDe(n,tar){const v=num(S.eur[n]),x=PRIX[n],b=B.pb?.[n];
 if(v>=0)return[v,'ton prix'];const web=x&&[x.eur,`${x.src}, ${jour(x.date)}${ancien(x.date)?' (ancien)':''}`];
 if(web&&(n==='Tesla'||x.mp))return web;if(tar)return[tar,'tarif de la station, base nationale'];if(b)return[b[0],`base nationale, ${b[1]} stations${b[2]<b[3]?`, de ${fr(b[2],2)} à ${fr(b[3],2)} €`:''}`];return web||[.65,'']}
const pret=(async()=>{[B,PRIX]=await Promise.all([js('bornes.json'),js('prix.json')]);
 ST=B.s.map((r,i)=>{const[a,b]=(r[14]||'').split('|');return{i,n:B.nets[r[0]][0],multi:B.nets[r[0]][1],nf:B.nets[r[0]][2],nom:r[1],x:r[2],y:r[3],p:r[4],pts:r[5],cb:r[6],tar:r[7],j:[r[8],r[9]],h:r.slice(10,14),ids:b==null?[]:b.split(',').map(z=>a+z),h24:r[15],lieu:r[16],cle:r[2]+','+r[3]}});
 $('maj').textContent=`Liste des stations du ${new Date(B.maj).toLocaleDateString('fr-FR')}, fiabilité suivie sur ${B.jours} jour${B.jours>1?'s':''}.`;reseaux()})();
function reseaux(){const V=B.nets.filter(n=>n[3]>=20||n[1]);
 $('nets').innerHTML=V.map(([n,m,f,c],i)=>`<tr><td><label><input type="checkbox" data-n="${esc(n)}"${S.off[n]?'':' checked'}>${esc(n)}</label></td><td data-l="MultiPass">${MP[m]}</td><td data-l="Fiabilité">${f==null?'Non mesurable':fr(f,1)+' %'}</td><td data-l="Prix (€/kWh)"><input data-e="${esc(n)}" inputmode="decimal" placeholder="0,65 ?" aria-label="Prix ${esc(n)}" value="${esc(S.eur[n]??(prixDe(n)[1]?fr(prixDe(n)[0],2):''))}"></td><td data-l="Source du prix" data-src="${esc(n)}">${esc(prixDe(n)[1]||'Aucun prix trouvé')}</td><td data-l="Stations">${c}</td></tr>`).join('');perso()}
function perso(){const n=Object.keys(S.non).length,o=Object.keys(S.oui).length;$('perso').innerHTML=n||o?`${o} station${o>1?'s':''} confirmée${o>1?'s':''}, ${n} écartée${n>1?'s':''} par toi. <button type="button" class="lien" id="raz">Tout oublier</button>`:'';if($('raz'))$('raz').onclick=()=>{S.non={};S.oui={};garde();perso()}}
$('nets').addEventListener('input',e=>{const d=e.target.dataset;if(d.n){e.target.checked?delete S.off[d.n]:S.off[d.n]=1}else if(d.e){e.target.value.trim()?S.eur[d.e]=e.target.value:delete S.eur[d.e];const c=[...document.querySelectorAll('[data-src]')].find(x=>x.dataset.src===d.e);if(c)c.textContent=prixDe(d.e)[1]||'Aucun prix trouvé'}garde()});
async function direct(){if(live&&Date.now()-liveT<3e5)return live;const r=await fetch(LIVE,{signal:AbortSignal.timeout(45000)});if(!r.ok)throw 0;const t=await r.text(),li=t.replaceAll('"','').split('\n'),h=li[0].trim().split(','),c=n=>h.indexOf(n),[a,b,d,e]=[c('id_pdc_itinerance'),c('etat_pdc'),c('occupation_pdc'),c('horodatage')];if(Math.min(a,b,d,e)<0||li.length<5e4)throw 0;const m=new Map(),lim=Date.now()-30*864e5;for(let i=1;i<li.length;i++){const v=li[i].split(',');if(v.length<h.length||Date.parse(v[e].replace(' ','T'))<lim)continue;m.set(v[a],v[b]==='en_service'?(v[d]==='libre'?1:v[d]==='occupe'||v[d]==='reserve'?2:3):v[b]==='hors_service'?0:4)}liveT=Date.now();return live=m}
function etat(s,m){let ok=s.j[0],hs=s.j[1],lib=null,occ=0;if(m&&s.ids.length){ok=hs=0;lib=0;for(const i of s.ids){const v=m.get(i);if(v===0)hs++;else if(v>0&&v<4){ok++;if(v===1)lib++;if(v===2)occ++}}}
 s.muet=!(ok+hs);s.ok=s.muet?s.pts:ok;s.hs=hs;s.lib=lib!=null&&lib+occ?lib:null;s.occ=occ;s.base=s.nf??(s.multi===3||!s.muet?95:80);s.fiab=s.muet?Math.min(80,s.base):(s.h[0]+10*s.base/100)/(s.h[0]+s.h[1]+10)*100;s.om=s.h[2]+s.h[3]>=2?Math.round(100*s.h[2]/(s.h[2]+s.h[3])):null;
 [s.eur,s.src]=prixDe(s.n,s.tar);s.flou=!s.src;if(S.oui[s.cle]){s.multi=Math.max(2,s.multi);s.vu=1}}
/* secours sur : toutes ces conditions a la fois */
const doutes=(s,pres)=>[s.p<100&&'moins de 100 kW',s.muet?'état non déclaré':s.ok<4&&`${s.ok} point${s.ok>1?'s':''} en service`,!s.h24&&'horaires limités ou inconnus',!s.lieu&&'position non confirmée',s.multi<2&&!s.cb&&'paiement à vérifier',!s.muet&&s.fiab<85&&`fiabilité ${fr(s.fiab)} %`,pres&&s.lib===0&&'aucune place libre'].filter(Boolean);
const admis=(s,niv)=>!S.off[s.n]&&!S.non[s.cle]&&(S.oui[s.cle]||s.multi>=niv||niv===0&&s.cb);

async function altitudes(P){const out=[];for(let i=0;i<P.length;i+=1500){const q=P.slice(i,i+1500);const r=await js(GEO+'/altimetrie/1.0/calcul/alti/rest/elevation.json',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({lon:q.map(p=>p.x.toFixed(5)).join('|'),lat:q.map(p=>p.y.toFixed(5)).join('|'),resource:'ign_rge_alti_wld',delimiter:'|',zonly:'true'})});out.push(...r.elevations)}return out.map(z=>typeof z==='object'?z.z:z).map(z=>z>-50&&z<4900?z:null)}
/* prevision en plusieurs points du trajet, a l'heure de passage estimee (15 % de marge pour les arrets) */
async function meteo(Q,quand){const T=Q[Q.length-1],n=Math.min(24,Math.max(3,Math.ceil(T.km/30))),E=[];for(let k=0,i=0;k<n;k++){const km=T.km*(k+.5)/n;while(Q[i].km<km)i++;E.push({km:Q[i].km,p:Q[i],q:new Date(+quand+Q[i].min*1.15*6e4)})}
 const j=d=>local(d).slice(0,10),r=await js(`https://api.open-meteo.com/v1/forecast?latitude=${E.map(e=>e.p.y.toFixed(3))}&longitude=${E.map(e=>e.p.x.toFixed(3))}&hourly=temperature_2m,precipitation,snowfall,wind_speed_10m,wind_direction_10m,wind_gusts_10m,visibility,weather_code&timezone=Europe%2FParis&start_date=${j(E[0].q)}&end_date=${j(E[n-1].q)}`),L=[].concat(r);
 E.forEach((e,k)=>{const h=L[k].hourly,i=h.time.indexOf(local(e.q).slice(0,13)+':00'),v=c=>h[c]?.[i];if(i<0||v('temperature_2m')==null)throw 0;Object.assign(e,{t:v('temperature_2m'),pluie:v('precipitation')||0,neige:v('snowfall')||0,vent:v('wind_speed_10m')||0,dir:v('wind_direction_10m')||0,raf:v('wind_gusts_10m')||0,vis:v('visibility')??1e5,code:v('weather_code')||0})});return E}
/* trafic TomTom, avec la cle personnelle gardee dans ce navigateur. pts : depart, etape, arrivee ; g : trace [[lat,lon]] */
async function trafic(pts,g,quand,km){
 const u=(P,q)=>`https://api.tomtom.com/routing/1/calculateRoute/${P.map(p=>p.y.toFixed(5)+','+p.x.toFixed(5)).join(':')}/json?key=${encodeURIComponent(S.tt.trim())}&traffic=true&travelMode=car${quand-Date.now()>3e5?`&departAt=${encodeURIComponent(quand.toISOString().slice(0,19)+'Z')}`:''}${q}`;
 const lire=async(a,o)=>{const r=await fetch(a,{signal:AbortSignal.timeout(20000),...o});if(!r.ok)throw Error(r.status);return(await r.json()).routes[0]},det='&computeTravelTimeFor=all&sectionType=traffic&sectionType=toll',refus=e=>/^(401|403|429)$/.test(e.message);
 const suivi=lire(u([pts[0],pts[pts.length-1]],det),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({supportingPoints:g.map(p=>({latitude:+p[0].toFixed(5),longitude:+p[1].toFixed(5)}))})}).catch(e=>{if(refus(e))throw e;return lire(u(pts,det))});
 const[r,sans]=await Promise.all([suivi,lire(u(pts,'&avoid=tollRoads&routeRepresentation=summaryOnly')).catch(()=>null)]);
 const p=r.legs.flatMap(l=>l.points),K=[0];for(let i=1;i<p.length;i++)K.push(K[i-1]+M.dist([p[i-1].longitude,p[i-1].latitude],[p[i].longitude,p[i].latitude]));const ech=km/(K[K.length-1]||1),s=r.summary,sec=t=>(r.sections||[]).filter(x=>x.sectionType===t);
 const B=sec('TRAFFIC').map(x=>({a:K[x.startPointIndex]*ech,b:K[x.endPointIndex]*ech,min:(x.delayInSeconds||0)/60,ferme:x.simpleCategory==='ROAD_CLOSURE',travaux:x.simpleCategory==='ROAD_WORK',g:p.slice(x.startPointIndex,x.endPointIndex+1).map(q=>[q.latitude,q.longitude])})),total=Math.max(0,s.travelTimeInSeconds-s.noTrafficTravelTimeInSeconds)/60,connu=B.reduce((z,b)=>z+b.min,0);
 return{B,total:Math.max(total,connu),reste:Math.max(0,total-connu),peage:sec('TOLL').reduce((z,x)=>z+(K[x.endPointIndex]-K[x.startPointIndex])*ech,0),sans:sans&&{min:(sans.summary.travelTimeInSeconds-s.travelTimeInSeconds)/60,km:sans.summary.lengthInMeters/1000-s.lengthInMeters/1000}}}
const RISQUES=[['Neige',m=>m.neige>0||[71,73,75,77,85,86].includes(m.code)],['Risque de verglas',m=>[56,57,66,67].includes(m.code)||m.t<=2&&m.pluie>=.1&&!m.neige],['Orage',m=>m.code>=95],['Forte pluie',m=>m.pluie>=4],['Brouillard',m=>m.vis<1000||[45,48].includes(m.code)],['Vent fort',m=>m.raf>=70]];
/* regroupe les releves voisins qui presentent le meme risque */
function risques(E,L){const o=[],d=L/E.length/2;for(const[n,f]of RISQUES){let c=null;for(const e of E){if(f(e)){if(!c)o.push(c={n,a:e.km-d,q:e.q,raf:0});c.b=e.km+d;c.raf=Math.max(c.raf,e.raf)}else c=null}}return o.sort((x,y)=>x.a-y.a).map(c=>`${c.n}${c.n==='Vent fort'?` (rafales à ${fr(c.raf)} km/h)`:''} : du km ${fr(Math.max(0,c.a))} au km ${fr(Math.min(L,c.b))}, vers ${c.q.getHours()} h`)}

let DER=null;
$('f').addEventListener('submit',e=>{e.preventDefault();calcule()});
async function calcule(){
 if(encours)return;const P={};for(const[k,a,b,l]of[['soc',3,100,'Batterie au départ'],['vmax',80,140,'Vitesse'],['mini',3,40,'Minimum à une borne'],['fin',3,85,'Batterie à l\'arrivée'],['val',0,500,'Valeur du temps'],['corr',-40,80,'Correction']]){P[k]=num($(k).value);if(!(P[k]>=a&&P[k]<=b))return dit(`${l} : entre ${a} et ${b}.`,1)}
 encours=1;for(const k of['de','via','a'])$('s-'+k).innerHTML='';$('go').disabled=true;$('res').hidden=true;const notes=[];
 try{
  dit('Recherche des adresses…');await pret;const A=await lieu('de'),V=await lieu('via'),Z=await lieu('a');if(!A||!Z){dit('Indique un départ et une arrivée.',1);return}
  const quand=$('quand').value?new Date($('quand').value):new Date();
  dit('Calcul de la route, du relief et de la météo…');const pl=direct().catch(()=>null);
  const pts=[A,V,Z].filter(Boolean),r=await js(`${OSRM}/route/v1/driving/${pts.map(p=>p.x.toFixed(5)+','+p.y.toFixed(5)).join(';')}?overview=full&geometries=geojson&annotations=duration,distance`);if(r.code!=='Ok')throw Error('route');
  const Q=M.profil(r.routes[0]),T=Q[Q.length-1];
  let ttErr=S.tt.trim()?'':'sans';const[z,me,tr]=await Promise.all([altitudes(Q).catch(()=>null),meteo(Q,quand).catch(()=>null),ttErr?null:trafic(pts,r.routes[0].geometry.coordinates.map(c=>[c[1],c[0]]),quand,T.km).catch(e=>{ttErr=/^(401|403)$/.test(e.message)?'cle':e.message==='429'?'quota':'panne';return null})]);
  if(z)Q.forEach((p,i)=>p.h=z[i]??Q[i-1]?.h??0);else notes.push('Relief indisponible : consommation sous-estimée en montagne.');
  const fix=S.temp.trim()?num(S.temp):NaN;let tm=10,al=[],perdu=0;if(me){if(isFinite(fix))me.forEach(m=>m.t=fix);tm=me.reduce((s,m)=>s+m.t,0)/me.length;al=risques(me,T.km);perdu=M.poserMeteo(Q,me,P.vmax)}else{if(isFinite(fix))tm=fix;notes.push(`Météo indisponible${quand-Date.now()>13e8?' à cette date':''} : ${fr(tm)} °C sans vent ni pluie supposés, aucun avertissement possible.`)}
  if(tr)M.poserTrafic(Q,tr.B,tr.reste);
  const opt={temp:tm,pluie:me?me.filter(m=>m.pluie>=.2).length>me.length/2:false,vmax:P.vmax,corr:P.corr};M.chargerEnergie(Q,opt);
  const et=V?[Q.filter((p,i)=>p.via&&i<Q.length-1)[0]].filter(Boolean):[];
  dit('Lecture de l\'état des bornes en direct…');const m=await pl;if(!m)notes.push(`État en direct indisponible : relevé du ${new Date(B.maj).toLocaleString('fr-FR',{dateStyle:'short',timeStyle:'short'})}.`);
  dit('Choix des arrêts…');const niv=+S.niv;let R=null,cfg=null,X=null;
  const pres=!!m&&quand-Date.now()<18e5,boite=[Math.min(...Q.map(p=>p.x))-.5,Math.max(...Q.map(p=>p.x))+.5,Math.min(...Q.map(p=>p.y))-.4,Math.max(...Q.map(p=>p.y))+.4];
  const zone=ST.filter(s=>s.x>boite[0]&&s.x<boite[1]&&s.y>boite[2]&&s.y<boite[3]);zone.forEach(s=>{s.multi=B.nets[B.s[s.i][0]][1];s.vu=0;etat(s,m);s.sur=!doutes(s,pres).length;s.relais=!admis(s,niv)});const bons=zone.filter(s=>s.ok>=1&&!S.off[s.n]&&!S.non[s.cle]&&(!s.relais||s.sur));
  for(const[ray,cf]of[[8,[{secours:2,max:90}]],[25,[{secours:2,max:90},{secours:2,max:100},{secours:1,max:90},{secours:1,max:100},{secours:0,max:100}]]]){
   const C=M.selection(M.corridor(bons,Q,ray),T.km,97-et.length);C.forEach(c=>c.relais=c.s.relais);
   if(C.length&&z){const h=await altitudes(C.map(c=>c.s)).catch(()=>null);if(h)C.forEach((c,i)=>c.s.alt=h[i]??c.hr)}
   const all=[A,...C.map(c=>c.s),...et,Z],t=await js(`${OSRM}/table/v1/driving/${all.map(p=>p.x.toFixed(5)+','+p.y.toFixed(5)).join(';')}?annotations=duration,distance`);
   X=M.matrice(t.durations,t.distances,C,Q,et,opt);
   for(const c of cf){const p={...P,...c,direct:!!m&&quand-Date.now()<18e5},o=M.solve(X,p,'rapide');if(o){R=[['Plus rapide',o],['Moins cher',M.solve(X,p,'prix')],['Optimisé',M.solve(X,p,'opti')]];cfg=c;break}}
   if(R)break}
  if(!R){dit(niv>0?'Aucun trajet sûr avec ces bornes. Accepte plus de bornes (menu « Bornes acceptées ») ou pars avec plus de batterie.':'Aucun trajet possible, même avec les bornes à carte bancaire. Pars avec plus de batterie ou ajoute une étape.',1);return}
  
  R.forEach(([,o])=>o.stops.forEach(q=>{q.km=X.C[q.i].km;const z=M.choixSecours(X,q,pres);q.plan=z.plan;q.place=z.place;if(q.plan)q.plan.arriere=X.C[q.plan.j].km<q.km-1.5}));if(R.some(([,o])=>o.stops.some(q=>!q.plan?.sur)))notes.unshift('Attention : au moins un arrêt n\'a pas de secours sûr à portée. Pars plus chargé, accepte plus de bornes ou ajoute une étape.');DER={tr,ttErr,me,al,perdu,trace:r.routes[0].geometry.coordinates.map(c=>[c[1],c[0]]),vit:r.routes[0].legs.flatMap(l=>l.annotation.distance.map((d,k)=>l.annotation.duration[k]?d/l.annotation.duration[k]:0)),pres,C:X.C,X,R,Q,T,Z,A,V,quand,tm,opt,bons,notes};$('res').hidden=false;montre();dit('');$('res').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'});
 }catch(e){dit(String(e.message).startsWith('adresse:')?`Adresse introuvable : ${e.message.slice(8)}.`:'Un service de calcul ne répond pas. Vérifie ta connexion et réessaie dans une minute.',1);console.warn(e)}
 finally{encours=0;$('go').disabled=false}
}
const carte=s=>`https://www.google.com/maps/dir/?api=1&travelmode=driving&destination=${s.y},${s.x}`,titre=s=>`<b>${esc(s.n==='Tesla'?'Tesla '+s.nom.replace(', France',''):s.n)}</b>`;
function montre(){const{R,Q,T,Z,quand,tm,bons,notes,me,al,perdu,tr,ttErr}=DER,h=m=>new Date(+quand+m*6e4).toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'}).replace(':',' h ');
 $('titre').textContent=`${fr(T.km)} km, ${hm(T.min)} de route`;
 $('info').innerHTML=`Consommation prévue ${fr(T.kwh/T.km*100,1)} kWh/100 km, ${fr(tm)} °C en moyenne${me?`, de ${fr(Math.min(...me.map(m=>m.t)))} à ${fr(Math.max(...me.map(m=>m.t)))} °C${me.some(m=>m.pluie>=.2)?', pluie par endroits':', sans pluie'}`:''}.${notes.map(n=>`<br><span class="warn">${esc(n)}</span>`).join('')}`;
 $('meteo').innerHTML=me?`<h3>Météo sur la route</h3>${al.length?`<ul>${al.map(a=>`<li class="warn">${a}</li>`).join('')}</ul>`:'<p>Aucun risque prévu aux heures où tu passes.</p>'}${perdu>=1?`<p>Pluie sur voie rapide : 110 km/h comptés au lieu de ${fr(num(S.vmax))}, soit ${fr(perdu)} min de plus.</p>`:''}<p class="muted">Prévision, pas une garantie. En cas de neige ou de verglas, regarde <a href="https://vigilance.meteofrance.fr">la vigilance Météo-France</a>.</p>`:'';
 const gros=tr?tr.B.filter(b=>b.min>=1||b.ferme):[];
 $('trafic').innerHTML='<h3>Trafic</h3>'+(tr?`<p>${tr.total<1?'Pas de ralentissement prévu.':`<b>${fr(tr.total)} min</b> perdues, déjà comptées dans les durées.`}</p>${gros.length?`<ul>${gros.map(b=>`<li${b.ferme?' class="warn"':''}>${b.ferme?'Route fermée':b.travaux?'Travaux':'Ralentissement'} : km ${fr(b.a)} à ${fr(b.b)}${b.min>=1?`, ${fr(b.min)} min`:''}</li>`).join('')}</ul>`:''}<p class="muted">Source : TomTom. ${quand-Date.now()>36e5?'Pour un départ plus tard, c\'est surtout une moyenne habituelle : recalcule juste avant de partir.':'Situation au moment du calcul.'}</p>`:`<p${ttErr==='sans'?'':' class="warn"'}>${{sans:'Non compté : il faut une clé gratuite TomTom, à coller dans Réglages.',cle:'Non compté : TomTom refuse la clé. Vérifie-la dans Réglages.',quota:'Non compté : limite de TomTom atteinte. Réessaie plus tard.',panne:'Non compté : TomTom ne répond pas.'}[ttErr]}</p>`);
 const H=Q.map(p=>p.h??0),lo=Math.min(...H),hi=Math.max(...H,lo+200),px=k=>k/T.km*1000,py=z=>100-(z-lo)/(hi-lo)*80;const best=R[2][1];
 $('prof').setAttribute('viewBox','0 0 1000 120');$('prof').setAttribute('preserveAspectRatio','none');
 $('prof').innerHTML=`<path d="M0,120 L${Q.map((p,i)=>px(p.km).toFixed(1)+','+py(H[i]).toFixed(1)).join(' L')} L1000,120Z" fill="var(--panel)" stroke="var(--line)" vector-effect="non-scaling-stroke"/>${best.stops.map(q=>`<rect x="${px(q.km)-3}" y="0" width="6" height="120" fill="#0a4da3"/><rect x="${px(q.km)-1.5}" y="0" width="3" height="120" fill="#ffd200"/>`).join('')}`;
 const key=o=>o.stops.map(s=>s.s.i).join();
 $('opts').innerHTML=R.map(([l,o],i)=>{const same=R.filter((x,j)=>j!==i&&key(x[1])===key(o)).map(x=>x[0].toLowerCase());return`<article class="o${i===2?' best':''}"><h3>${l}</h3><div class="big">${hm(o.t)}</div><div class="sub">Arrivée ${h(o.t)} avec ${Math.floor(o.a+1e-6)} %</div><div class="cout" data-cout="${i}">${cout(o)}</div>${o.stops.length?`<ol>${o.stops.map((q,k)=>{const s=q.s,b=q.plan;return`<li class="s">${titre(s)}, km ${fr(q.km)}<br>${s.n==='Tesla'?'':esc(s.nom)+'<br>'}Arrivée ${h(q.at)} à ${q.a} %, repars à <b>${q.d} %</b><br>${hm(q.m)} de charge, ${eur(q.e)}<br><span class="muted">${fr(s.eur,2)} €/kWh, ${s.flou?'prix inconnu, supposé':esc(s.src)}</span><br>${s.muet?`${s.pts} points, état non déclaré`:`${s.lib!=null?`${s.lib} libre${s.lib>1?'s':''} maintenant sur `:''}${s.ok} en service${s.hs?`, ${s.hs} en panne`:''}`}, ${s.p} kW${s.muet?'':`<br>Fiabilité ${s.nf==null?'non mesurable':fr(s.fiab)+' %'}`}${s.multi<2?`<br><span class="warn">${s.multi===1?'MultiPass annoncé, à vérifier dans l\'app Tesla':'Hors MultiPass connu : carte bancaire'}</span>`:s.vu?'<br>Confirmée par toi':''}<br>${b?`${b.sur?'<b>Secours sûr</b>':'<span class="warn">Secours non garanti</span>'} : ${esc(b.s.n)}, ${esc(b.s.nom.replace(', France',''))}, ${loin(b)}<br>${b.sur?`${b.s.ok} points en service, ${b.s.p} kW, ouvert 24 h/24${b.s.multi<2?', carte bancaire':''}`:`<span class="warn">${esc(doutes(b.s,DER.pres).join(', ')||'batterie trop juste')}</span>`}<br>Tu y arrives avec ${b.a} %${b.arriere?', en revenant en arrière':''}`:'<span class="warn">Aucune borne de secours à portée</span>'}${q.place?`<br>Aussi sur place : ${esc(q.place.s.n)}, ${q.place.s.ok} points`:''}<div class="act"><a href="${carte(s)}">Y aller</a>${b?`<button type="button" class="lien" data-sec="${i},${k}">Voir le secours</button>`:''}<button type="button" class="lien" data-non="${s.cle}">Écarter</button>${s.multi<2?`<button type="button" class="lien" data-oui="${s.cle}">Vue dans l'app Tesla</button>`:''}</div></li>`}).join('')}</ol>`:'<p style="margin-top:12px">Aucun arrêt nécessaire.</p>'}<button type="button" data-vue="${i}" style="margin-top:14px">Voir sur la carte</button>${same.length?`<div class="foot">Mêmes bornes que : ${same.join(', ')}.</div>`:''}</article>`}).join('');
 const pr=bons.filter(s=>!s.relais).map(s=>[M.dist([s.x,s.y],[Z.x,Z.y]),s]).sort((a,b)=>a[0]-b[0])[0];
 $('dest').innerHTML=pr&&pr[0]<60?`Borne rapide la plus proche de l'arrivée : <b>${esc(pr[1].n)}</b>, ${esc(pr[1].nom.replace(', France',''))}, à ${fr(pr[0])} km à vol d'oiseau.`:'<span class="warn">Aucune borne rapide acceptée à moins de 60 km de l\'arrivée. Garde assez de batterie pour repartir.</span>';
 trace(2);prixRoute();
}

/* zones de danger du trajet affiche */
let ZD=null;const pretZ=js('zones.json').then(z=>ZD=z).catch(()=>{});
function danger(g,couche,me){pretZ.then(()=>{if(me!==tour)return;if(!ZD){$('zones').innerHTML='<p class="warn">Zones de danger indisponibles.</p>';return}const L=M.zones(g,ZD.z),lim=z=>z[2]?`, limite ${z[2]} km/h`:'';
 for(const z of L)L_.polyline(M.portion(g,z[0],z[1]),{color:'#ffb300',weight:9,opacity:.95,lineCap:'butt',className:'zone'}).bindPopup(`<b>Zone de danger</b><br>Contrôle de vitesse possible${lim(z)}`).addTo(couche);
 $('zones').innerHTML=`<h3>${L.length?`${L.length} zone${L.length>1?'s':''} de danger sur ce trajet`:'Aucune zone de danger connue sur ce trajet'}</h3><p>Contrôle de vitesse possible, dans ton sens ou en face. Les contrôles mobiles ne sont pas connus.</p>${L.length?`<details><summary>Voir la liste</summary><ul>${L.map(z=>`<li>Km ${fr(z[0],z[1]-z[0]<1?1:0)} à ${fr(z[1],z[1]-z[0]<1?1:0)}${lim(z)}</li>`).join('')}</ul></details>`:''}`})}

/* trace reel d'une option, passant par ses bornes ; garde en memoire, une demande a la fois */
let file=Promise.resolve();
const geo=o=>{if(!o.stops.length)return Promise.resolve({g:DER.trace,v:DER.vit});if(o.geo)return o.geo;const{A,V,Z,Q}=DER;return o.geo=file=file.catch(()=>{}).then(async()=>{const kv=V?Q.find((p,k)=>p.via&&k<Q.length-1)?.km:null,E=[...o.stops.map(q=>[q.km,q.s]),...(V?[[kv,V]]:[])].sort((a,b)=>a[0]-b[0]).map(x=>x[1]);
 for(let n=0;;n++)try{const r=(await js(`${OSRM}/route/v1/driving/${[A,...E,Z].map(p=>p.x.toFixed(5)+','+p.y.toFixed(5)).join(';')}?overview=full&geometries=geojson&annotations=speed`)).routes[0];await new Promise(z=>setTimeout(z,400));return{g:r.geometry.coordinates.map(c=>[c[1],c[0]]),v:r.legs.flatMap(l=>l.annotation.speed)}}catch(e){if(n<2){await new Promise(z=>setTimeout(z,1500*(n+1)));continue}o.geo=null;throw e}})};
/* peages : o.pe = undefined (en cours), null (echec) ou {L,e,inconnu} */
let PEA=null;const pretP=js('peages.json').then(z=>PEA=z).catch(()=>{});
const tot=o=>`${hm(o.t)}, ${eur(o.e+(o.pe?.e||0))}${o.pe&&!o.pe.inconnu.length?'':o.pe===undefined?'…':' + péage'}`;
const cout=o=>{const p=o.pe,c=`${eur(o.e)} de recharge`;if(p===undefined)return`<b>${eur(o.e)}</b><span>de recharge, calcul du péage…</span>`;if(!p)return`<b>${eur(o.e)}</b><span>de recharge. Péage : calcul impossible, réessaie.</span>`;
 if(p.inconnu.length)return`<b>Plus de ${eur(o.e+p.e)}</b><span>${c}${p.e?` + ${eur(p.e)} de péage connu`:''}</span><span class="warn">+ péage au prix inconnu (${[...new Set(p.inconnu.map(x=>x.r))].join(', ')})</span>`;
 return`<b>${eur(o.e+p.e)} en tout</b><span>${c}${p.L.length?` + ${eur(p.e)} de péage`:', aucun péage repéré'}</span>`};
async function prixRoute(){const D=DER;await pretP;for(const i of[2,0,1]){const o=D.R[i][1];if(o.pe===undefined)try{if(!PEA)throw 0;const t=await geo(o);o.pe=M.peages(t.g,PEA,t.v,D.quand)}catch{o.pe=null}if(D!==DER)return;
 const c=$('opts').querySelector(`[data-cout="${i}"]`),b=$('choix').querySelector(`[data-tot="${i}"]`);if(c)c.innerHTML=cout(o);if(b)b.textContent=tot(o);if($('choix').querySelector('[aria-pressed=true]')?.dataset.o==i)panneau(i)}}
function panneau(i){const{R,tr,quand}=DER,o=R[i][1],p=o.pe,val=num(S.val);let t='<h3>Péages</h3>';
 if(p===undefined)t+='<p>Calcul…</p>';else if(!p)t+='<p class="warn">Prix des péages indisponible. Réessaie dans une minute.</p>';
 else if(!p.L.length)t+=tr?.peage>=5?`<p class="warn">Environ ${fr(tr.peage)} km à péage, prix inconnu.</p>`:'<p>Aucun péage repéré sur ce trajet.</p>';
 else{t+=`<table class="pe"><tbody>${p.L.map(x=>`<tr><td>${esc(x.n.join(' → '))} <span class="muted">${x.r}</span></td><td>${x.e==null?'<span class="warn">inconnu</span>':eur(x.e)}</td></tr>`).join('')}<tr class="t"><td>${p.inconnu.length?'Total connu':'Total'}</td><td>${eur(p.e)}</td></tr></tbody></table>`;
  if(tr?.sans){const m=tr.sans.min,seuil=m/60*val;t+=m<1?'<p>Un trajet sans péage prend autant de temps.</p>':`<p>Sans péage : ${hm(m)} de plus${p.inconnu.length?`. L'éviter vaut le coup si le péage dépasse ${eur(seuil)}`:`, ${eur(p.e)} économisés. Avec ton temps à ${fr(val)} €/h, ${seuil<p.e?'l\'éviter vaut le coup':'mieux vaut payer le péage'}`}.</p>`}}
 $('peages').innerHTML=t+`<p class="muted">Voiture, tarifs 2026 de Vinci, APRR et AREA.${quand>=new Date(2027,1,1)?' <span class="warn">Les tarifs changent en février : prix à revoir.</span>':''} Les prix de Sanef et des petites sociétés manquent.</p>`}

/* carte : fond IGN, trace passant par les bornes de l'option choisie */
let MAP=null,COUCHE=null,FOND=null,tour=0;
const loin=b=>b.km<.25?'sur place':`à ${fr(b.km,b.km<10?1:0)} km`;
const puce=(txt,cl,dx=17)=>L_.divIcon({className:'',html:`<div class="pin ${cl}">${txt}</div>`,iconSize:[34,34],iconAnchor:[dx,17],popupAnchor:[0,-16]});
const L_=window.L;
const bulle=(s,plus='')=>`${titre(s)}<br>${s.n==='Tesla'?'':esc(s.nom)+'<br>'}${plus}${s.muet?`${s.pts} points, état non déclaré`:`${s.lib!=null?s.lib+' libres sur ':''}${s.ok} en service`}, ${s.p} kW<br>${fr(s.eur,2)} €/kWh${s.flou?' (supposé)':''}<br>${MP[s.multi]?'MultiPass : '+MP[s.multi].toLowerCase()+'<br>':''}<a href="${carte(s)}">Y aller</a> <button type="button" class="lien" data-non="${s.cle}">Écarter</button>`;
/* itineraire de l'arret vers sa borne de secours, garde en memoire ; ligne droite si le service ne repond pas */
const secours=q=>q.sec||(q.sec=file=file.catch(()=>{}).then(async()=>{const a=q.s,b=q.plan.s;try{const r=(await js(`${OSRM}/route/v1/driving/${a.x.toFixed(5)},${a.y.toFixed(5)};${b.x.toFixed(5)},${b.y.toFixed(5)}?overview=full&geometries=geojson`)).routes[0];await new Promise(z=>setTimeout(z,300));return{g:[[a.y,a.x],...r.geometry.coordinates.map(c=>[c[1],c[0]]),[b.y,b.x]]}}catch{q.sec=null;return{g:[[a.y,a.x],[b.y,b.x]],droit:1}}}));
async function voirSecours(i,k){const q=DER.R[i][1].stops[k];trace(i);const me=tour;$('choix').scrollIntoView({block:'start'});const r=await secours(q);if(me===tour)MAP.fitBounds(L_.latLngBounds(r.g),{padding:[50,50],maxZoom:16,animate:false})}
async function trace(i){
 if(!L_){$('carte').textContent='La carte n\'a pas pu être chargée.';return}
 const me=++tour,{R,Q,C,A,V,Z,quand,tr}=DER,o=R[i][1],_=geo(o).catch(()=>{}),h=m=>new Date(+quand+m*6e4).toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'}).replace(':',' h ');
 $('choix').innerHTML=R.map(([l,x],k)=>`<button type="button" aria-pressed="${k===i}" data-o="${k}">${l}<small data-tot="${k}">${tot(x)}</small></button>`).join('');
 if(!MAP){MAP=L_.map('carte',{zoomControl:true});L_.tileLayer('https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=GEOGRAPHICALGRIDSYSTEMS.PLANIGNV2&STYLE=normal&FORMAT=image/png&TILEMATRIXSET=PM&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}',{minZoom:5,maxZoom:18,attribution:'© IGN, routes © OpenStreetMap'}).on('tileerror',e=>{const i=e.tile,n=+(i.dataset.n||0);if(n<3){i.dataset.n=n+1;setTimeout(()=>{i.src=i.src.split('&essai=')[0]+'&essai='+(n+1)},700*(n+1))}}).addTo(MAP);MAP.attributionControl.setPrefix('')}
 COUCHE?.remove();COUCHE=L_.layerGroup().addTo(MAP);MAP.invalidateSize();
 const pts=Q.map(p=>[p.y,p.x]),fond=L_.polyline(pts,{color:'#fff',weight:9,opacity:.9}).addTo(COUCHE),ligne=L_.polyline(pts,{color:'#0a4da3',weight:5}).addTo(COUCHE);
 const pris=new Set(o.stops.flatMap(q=>[q.s.i,q.plan?.s.i]));
 for(const{s}of C)if(!pris.has(s.i))L_.circleMarker([s.y,s.x],{radius:6,weight:2,color:'#fff',fillColor:s.lib===0?'#b81414':s.n==='Tesla'?'#0a4da3':'#1c7c3c',fillOpacity:1}).bindPopup(bulle(s)).addTo(COUCHE);
 o.stops.forEach((q,k)=>{const b=q.plan;if(b&&!o.stops.some(x=>x.s.i===b.s.i))L_.marker([b.s.y,b.s.x],{icon:puce('S','sec',b.km<.25?-19:17),title:'Secours : '+b.s.n}).bindPopup(bulle(b.s,`${b.sur?'Secours sûr':'Secours non garanti'} de l'arrêt ${k+1}<br>`)).addTo(COUCHE)});
 o.stops.forEach((q,k)=>L_.marker([q.s.y,q.s.x],{icon:puce(k+1,'arr'),title:`Arrêt ${k+1} : ${q.s.n}`,zIndexOffset:1000}).bindPopup(bulle(q.s,`${q.plan?`<button type="button" class="lien" style="margin:0" data-sec="${i},${k}">Voir le trajet de secours</button><br>`:''}Arrivée ${h(q.at)} à ${q.a} %, repars à <b>${q.d} %</b><br>${hm(q.m)} de charge, ${eur(q.e)}<br>`)).addTo(COUCHE));
 for(const[p,t,n]of[[A,'D','Départ'],[V,'É','Étape'],[Z,'A','Arrivée']])if(p)L_.marker([p.y,p.x],{icon:puce(t,'bout'),title:n,zIndexOffset:500}).bindPopup(`<b>${n}</b><br>${esc(p.nom)}${n==='Arrivée'?`<br>${h(o.t)}, batterie ${Math.floor(o.a+1e-6)} %`:''}`).addTo(COUCHE);
 MAP.fitBounds(ligne.getBounds(),{padding:[24,24],animate:false});
 /* trajets de secours en rouge */
 const dessus=COUCHE;o.stops.forEach((q,k)=>{if(q.plan)secours(q).then(r=>{if(me!==tour)return;L_.polyline(r.g,{color:'#fff',weight:9,opacity:.9,interactive:false}).addTo(dessus);L_.polyline(r.g,{color:'#d01818',weight:5,dashArray:r.droit?'8 8':null,className:'rouge'}).bindPopup(`<b>Secours de l'arrêt ${k+1}</b><br>${esc(q.plan.s.n)}, ${loin(q.plan)}<br>${q.plan.sur?'Sûr':'Non garanti'}, ${q.plan.s.p} kW, tu y arrives avec ${q.plan.a} %${r.droit?'<br>Tracé routier indisponible : ligne droite':''}`).addTo(dessus)})});
 for(const b of tr?.B||[])if((b.min>=1||b.ferme)&&b.g.length>1)L_.polyline(b.g,{color:'#7a1fa2',weight:8,className:'bouchon'}).bindPopup(`<b>${b.ferme?'Route fermée':b.travaux?'Travaux':'Ralentissement'}</b>${b.min>=1?`<br>${fr(b.min)} min perdues`:''}`).addTo(dessus);
 /* detours reels vers les bornes */
 let final=DER.trace;$('zones').innerHTML='';panneau(i);
 if(o.stops.length)try{final=(await geo(o)).g;if(me===tour){fond.setLatLngs(final);ligne.setLatLngs(final)}}catch{}
 if(me===tour)danger(final,dessus,me);
}
$('choix').addEventListener('click',e=>{const b=e.target.closest('[data-o]');if(b)trace(+b.dataset.o)});
for(const z of[$('opts'),$('carte')])z.addEventListener('click',e=>{const d=e.target.dataset;if(d.sec){voirSecours(...d.sec.split(',').map(Number));return}if(d.vue){trace(+d.vue);$('choix').scrollIntoView({block:'start'});return}if(d.non)S.non[d.non]=1;else if(d.oui)S.oui[d.oui]=1;else return;garde();perso();calcule()});
}
