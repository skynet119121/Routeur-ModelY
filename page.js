{
let encours=0;
const $=i=>document.getElementById(i),M=Moteur,KEY='toutes-bornes-1',esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const num=s=>{const t=String(s??'').trim().replace(',','.').replace('−','-');return /^-?\d+(\.\d+)?$/.test(t)?+t:NaN},fr=(n,d=0)=>n.toLocaleString('fr-FR',{minimumFractionDigits:d,maximumFractionDigits:d}),eur=n=>n.toLocaleString('fr-FR',{style:'currency',currency:'EUR'}),hm=m=>{m=Math.round(m);return m<60?m+' min':Math.floor(m/60)+' h '+String(m%60).padStart(2,'0')};
const OSRM='https://router.project-osrm.org',GEO='https://data.geopf.fr',LIVE='https://proxy.transport.data.gouv.fr/resource/consolidation-nationale-irve-dynamique';
const MP=['Hors MultiPass connu','Partenaire annoncé','Testé avec succès','Natif'];
const F={soc:'80',niv:'1',vmax:'130',mini:'10',fin:'15',val:'15',corr:'0',temp:''};
let S={...F,off:{},eur:{},non:{},oui:{}},B,PRIX={},ST=[],L={de:null,via:null,a:null},live=null,liveT=0;
try{S={...S,...JSON.parse(localStorage.getItem(KEY))}}catch{}
const garde=()=>{try{localStorage.setItem(KEY,JSON.stringify(S))}catch{}};
const dit=(t,b)=>{$('msg').textContent=t;$('msg').classList.toggle('bad',!!b)};
const js=async(u,o)=>{const r=await fetch(u,{signal:AbortSignal.timeout(30000),...o});if(!r.ok)throw Error(r.status);return r.json()};
const local=d=>new Date(d-d.getTimezoneOffset()*6e4).toISOString().slice(0,16);
Object.keys(F).forEach(k=>{$(k).value=S[k];$(k).addEventListener('input',()=>{S[k]=$(k).value;garde()})});
$('quand').value=local(new Date());

/* adresses */
for(const k of['de','via','a']){let h,no=0;const box=$('s-'+k);
 $(k).addEventListener('input',()=>{L[k]=null;clearTimeout(h);const q=$(k).value.trim(),me=++no;if(q.length<3){box.innerHTML='';return}
  h=setTimeout(async()=>{try{const r=await cherche(q,5);if(me!==no||L[k]||encours)return;box.innerHTML='';r.forEach(x=>{const b=document.createElement('button');b.type='button';b.textContent=x.nom;b.onclick=()=>{choisit(k,x);box.innerHTML=''};box.append(b)})}catch{}},350)});}
const cherche=async(q,n)=>(await js(`${GEO}/geocodage/search?q=${encodeURIComponent(q)}&limit=${n}&autocomplete=1`)).features.map(f=>({nom:[f.properties.label,f.properties.context&&f.properties.type==='municipality'?'('+f.properties.context.split(',')[0]+')':''].filter(Boolean).join(' '),x:f.geometry.coordinates[0],y:f.geometry.coordinates[1]}));
const choisit=(k,x)=>{L[k]=x;$(k).value=x.nom};
$('ici').onclick=()=>{dit('Recherche de ta position…');navigator.geolocation?navigator.geolocation.getCurrentPosition(p=>{choisit('de',{nom:'Ma position',x:p.coords.longitude,y:p.coords.latitude});$('quand').value=local(new Date());dit('')},()=>dit('Position refusée ou introuvable. Saisis une adresse.',1),{enableHighAccuracy:true,timeout:15000}):dit('Position indisponible.',1)};
async function lieu(k){if(L[k])return L[k];const q=$(k).value.trim();if(!q)return null;const r=await cherche(q,1);if(!r.length)throw Error('adresse:'+q);choisit(k,r[0]);$('s-'+k).innerHTML='';return r[0]}

/* donnees */
const prixDe=n=>{const v=num(S.eur[n]);return v>=0?v:PRIX[n]?.eur};
const pret=(async()=>{[B,PRIX]=await Promise.all([js('bornes.json'),js('prix.json')]);
 ST=B.s.map((r,i)=>{const[a,b]=(r[14]||'').split('|');return{i,n:B.nets[r[0]][0],multi:B.nets[r[0]][1],nf:B.nets[r[0]][2],nom:r[1],x:r[2],y:r[3],p:r[4],pts:r[5],cb:r[6],tar:r[7],j:[r[8],r[9]],h:r.slice(10,14),ids:b==null?[]:b.split(',').map(z=>a+z),cle:r[2]+','+r[3]}});
 $('maj').textContent=`Liste des stations du ${new Date(B.maj).toLocaleDateString('fr-FR')}, fiabilité suivie sur ${B.jours} jour${B.jours>1?'s':''}.`;reseaux()})();
function reseaux(){const V=B.nets.filter(n=>n[3]>=20||n[1]);
 $('nets').innerHTML=V.map(([n,m,f,c],i)=>`<tr><td><label><input type="checkbox" data-n="${esc(n)}"${S.off[n]?'':' checked'}>${esc(n)}</label></td><td data-l="MultiPass">${MP[m]}</td><td data-l="Fiabilité">${f==null?'Non mesurable':fr(f,1)+' %'}</td><td data-l="Prix (€/kWh)"><input data-e="${esc(n)}" inputmode="decimal" placeholder="0,65 ?" aria-label="Prix ${esc(n)}" value="${esc(S.eur[n]??(PRIX[n]?fr(PRIX[n].eur,2):''))}"></td><td data-l="Stations">${c}</td></tr>`).join('');perso()}
function perso(){const n=Object.keys(S.non).length,o=Object.keys(S.oui).length;$('perso').innerHTML=n||o?`${o} station${o>1?'s':''} confirmée${o>1?'s':''}, ${n} écartée${n>1?'s':''} par toi. <button type="button" class="lien" id="raz">Tout oublier</button>`:'';if($('raz'))$('raz').onclick=()=>{S.non={};S.oui={};garde();perso()}}
$('nets').addEventListener('input',e=>{const d=e.target.dataset;if(d.n){e.target.checked?delete S.off[d.n]:S.off[d.n]=1}else if(d.e){e.target.value.trim()?S.eur[d.e]=e.target.value:delete S.eur[d.e]}garde()});
async function direct(){if(live&&Date.now()-liveT<3e5)return live;const r=await fetch(LIVE,{signal:AbortSignal.timeout(45000)});if(!r.ok)throw 0;const t=await r.text(),li=t.replaceAll('"','').split('\n'),h=li[0].trim().split(','),c=n=>h.indexOf(n),[a,b,d,e]=[c('id_pdc_itinerance'),c('etat_pdc'),c('occupation_pdc'),c('horodatage')];if(Math.min(a,b,d,e)<0||li.length<5e4)throw 0;const m=new Map(),lim=Date.now()-30*864e5;for(let i=1;i<li.length;i++){const v=li[i].split(',');if(v.length<h.length||Date.parse(v[e].replace(' ','T'))<lim)continue;m.set(v[a],v[b]==='en_service'?(v[d]==='libre'?1:v[d]==='occupe'||v[d]==='reserve'?2:3):v[b]==='hors_service'?0:4)}liveT=Date.now();return live=m}
function etat(s,m){let ok=s.j[0],hs=s.j[1],lib=null,occ=0;if(m&&s.ids.length){ok=hs=0;lib=0;for(const i of s.ids){const v=m.get(i);if(v===0)hs++;else if(v>0&&v<4){ok++;if(v===1)lib++;if(v===2)occ++}}}
 s.muet=!(ok+hs);s.ok=s.muet?s.pts:ok;s.hs=hs;s.lib=lib!=null&&lib+occ?lib:null;s.occ=occ;s.base=s.nf??(s.multi===3||!s.muet?95:80);s.fiab=s.muet?Math.min(80,s.base):(s.h[0]+10*s.base/100)/(s.h[0]+s.h[1]+10)*100;s.om=s.h[2]+s.h[3]>=2?Math.round(100*s.h[2]/(s.h[2]+s.h[3])):null;
 const p=prixDe(s.n);s.flou=p==null&&!s.tar;s.eur=S.eur[s.n]!=null&&p>=0?p:s.n==='Tesla'?p:s.tar||(p??.65);if(S.oui[s.cle]){s.multi=Math.max(2,s.multi);s.vu=1}}
const admis=(s,niv)=>!S.off[s.n]&&!S.non[s.cle]&&(S.oui[s.cle]||s.multi>=niv||niv===0&&s.cb);

async function altitudes(P){const out=[];for(let i=0;i<P.length;i+=1500){const q=P.slice(i,i+1500);const r=await js(GEO+'/altimetrie/1.0/calcul/alti/rest/elevation.json',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({lon:q.map(p=>p.x.toFixed(5)).join('|'),lat:q.map(p=>p.y.toFixed(5)).join('|'),resource:'ign_rge_alti_wld',delimiter:'|',zonly:'true'})});out.push(...r.elevations)}return out.map(z=>typeof z==='object'?z.z:z).map(z=>z>-50&&z<4900?z:null)}
async function meteo(p,d){const j=local(d).slice(0,10),r=await js(`https://api.open-meteo.com/v1/forecast?latitude=${p.y.toFixed(3)}&longitude=${p.x.toFixed(3)}&hourly=temperature_2m,precipitation&timezone=Europe%2FParis&start_date=${j}&end_date=${j}`);const h=d.getHours();if(r.hourly.temperature_2m[h]==null)throw 0;return{t:r.hourly.temperature_2m[h],pluie:r.hourly.precipitation[h]>.2}}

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
  const[z,me]=await Promise.all([altitudes(Q).catch(()=>null),S.temp.trim()?{t:num(S.temp)}:meteo(Q[Q.length>>1],new Date(+quand+T.min*3e4)).catch(()=>null)]);
  if(z)Q.forEach((p,i)=>p.h=z[i]??Q[i-1]?.h??0);else notes.push('Relief indisponible : consommation sous-estimée en montagne.');
  const tm=me&&isFinite(me.t)?me.t:10;if(!me||!isFinite(me.t))notes.push('Météo indisponible : 10 °C supposés.');
  const opt={temp:tm,pluie:me?.pluie,vmax:P.vmax,corr:P.corr};M.chargerEnergie(Q,opt);
  const et=V?[Q.filter((p,i)=>p.via&&i<Q.length-1)[0]].filter(Boolean):[];
  dit('Lecture de l\'état des bornes en direct…');const m=await pl;if(!m)notes.push(`État en direct indisponible : relevé du ${new Date(B.maj).toLocaleString('fr-FR',{dateStyle:'short',timeStyle:'short'})}.`);
  dit('Choix des arrêts…');const niv=+S.niv;let R=null,cfg=null,X=null;
  const boite=[Math.min(...Q.map(p=>p.x))-.5,Math.max(...Q.map(p=>p.x))+.5,Math.min(...Q.map(p=>p.y))-.4,Math.max(...Q.map(p=>p.y))+.4];
  const zone=ST.filter(s=>s.x>boite[0]&&s.x<boite[1]&&s.y>boite[2]&&s.y<boite[3]);zone.forEach(s=>{s.multi=B.nets[B.s[s.i][0]][1];s.vu=0;etat(s,m)});const bons=zone.filter(s=>admis(s,niv)&&s.ok>=1);
  for(const[ray,cf]of[[8,[{secours:1,max:90}]],[25,[{secours:1,max:90},{secours:1,max:100},{secours:0,max:100}]]]){
   const C=M.selection(M.corridor(bons,Q,ray),T.km,97-et.length);
   if(C.length&&z){const h=await altitudes(C.map(c=>c.s)).catch(()=>null);if(h)C.forEach((c,i)=>c.s.alt=h[i]??c.hr)}
   const all=[A,...C.map(c=>c.s),...et,Z],t=await js(`${OSRM}/table/v1/driving/${all.map(p=>p.x.toFixed(5)+','+p.y.toFixed(5)).join(';')}?annotations=duration,distance`);
   X=M.matrice(t.durations,t.distances,C,Q,et,opt);
   for(const c of cf){const p={...P,...c,direct:!!m&&quand-Date.now()<18e5},o=M.solve(X,p,'rapide');if(o){R=[['Plus rapide',o],['Moins cher',M.solve(X,p,'prix')],['Optimisé',M.solve(X,p,'opti')]];cfg=c;break}}
   if(R)break}
  if(!R){dit(niv>0?'Aucun trajet sûr avec ces bornes. Accepte plus de bornes (menu « Bornes acceptées ») ou pars avec plus de batterie.':'Aucun trajet possible, même avec les bornes à carte bancaire. Pars avec plus de batterie ou ajoute une étape.',1);return}
  if(!cfg.secours)notes.unshift('Attention : au moins un arrêt n\'a pas de borne de secours à portée. Accepte plus de bornes ou pars plus chargé.');
  R.forEach(([,o])=>o.stops.forEach(q=>{q.km=X.C[q.i].km;q.plan=X.C[q.i].plan}));DER={R,Q,T,Z,A,V,quand,tm,opt,bons,notes};montre();dit('');$('res').hidden=false;$('res').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'});
 }catch(e){dit(String(e.message).startsWith('adresse:')?`Adresse introuvable : ${e.message.slice(8)}.`:'Un service de calcul ne répond pas. Vérifie ta connexion et réessaie dans une minute.',1);console.warn(e)}
 finally{encours=0;$('go').disabled=false}
}
const carte=s=>`https://www.google.com/maps/dir/?api=1&travelmode=driving&destination=${s.y},${s.x}`,titre=s=>`<b>${esc(s.n==='Tesla'?'Tesla '+s.nom.replace(', France',''):s.n)}</b>`;
function montre(){const{R,Q,T,Z,quand,tm,opt,bons,notes}=DER,h=m=>new Date(+quand+m*6e4).toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'}).replace(':',' h ');
 $('titre').textContent=`${fr(T.km)} km, ${hm(T.min)} de route`;
 $('info').innerHTML=`Consommation prévue ${fr(T.kwh/T.km*100,1)} kWh/100 km, ${fr(tm)} °C${opt.pluie?', pluie':''}.${notes.map(n=>`<br><span class="warn">${esc(n)}</span>`).join('')}`;
 const H=Q.map(p=>p.h??0),lo=Math.min(...H),hi=Math.max(...H,lo+200),px=k=>k/T.km*1000,py=z=>100-(z-lo)/(hi-lo)*80;const best=R[2][1];
 $('prof').setAttribute('viewBox','0 0 1000 120');$('prof').setAttribute('preserveAspectRatio','none');
 $('prof').innerHTML=`<path d="M0,120 L${Q.map((p,i)=>px(p.km).toFixed(1)+','+py(H[i]).toFixed(1)).join(' L')} L1000,120Z" fill="var(--panel)" stroke="var(--line)" vector-effect="non-scaling-stroke"/>${best.stops.map(q=>`<rect x="${px(q.km)-3}" y="0" width="6" height="120" fill="#0a4da3"/><rect x="${px(q.km)-1.5}" y="0" width="3" height="120" fill="#ffd200"/>`).join('')}`;
 const key=o=>o.stops.map(s=>s.s.i).join();
 $('opts').innerHTML=R.map(([l,o],i)=>{const same=R.filter((x,j)=>j!==i&&key(x[1])===key(o)).map(x=>x[0].toLowerCase());return`<article class="o${i===2?' best':''}"><h3>${l}</h3><div class="big">${hm(o.t)}</div><div class="sub">${eur(o.e)} de recharge, arrivée ${h(o.t)} avec ${Math.floor(o.a+1e-6)} %</div>${o.stops.length?`<ol>${o.stops.map(q=>{const s=q.s,b=q.plan;return`<li class="s">${titre(s)}, km ${fr(q.km)}<br>${s.n==='Tesla'?'':esc(s.nom)+'<br>'}Arrivée ${h(q.at)} à ${q.a} %, repars à <b>${q.d} %</b><br>${hm(q.m)} de charge, ${eur(q.e)}${s.flou?' (prix inconnu, estimé)':''}<br>${s.muet?`${s.pts} points, état non déclaré`:`${s.lib!=null?`${s.lib} libre${s.lib>1?'s':''} maintenant sur `:''}${s.ok} en service${s.hs?`, ${s.hs} en panne`:''}`}, ${s.p} kW${s.muet?'':`<br>Fiabilité ${s.nf==null?'non mesurable':fr(s.fiab)+' %'}`}${s.multi<2?`<br><span class="warn">${s.multi===1?'MultiPass annoncé, à vérifier dans l\'app Tesla':'Hors MultiPass connu : carte bancaire'}</span>`:s.vu?'<br>Confirmée par toi':''}<br>${b?`Secours : ${esc(b.s.n)}, ${esc(b.s.nom.replace(', France',''))}, à ${fr(b.km)} km (${fr(Math.max(1,b.pct))} % de batterie)`:'<span class="warn">Aucune borne de secours proche</span>'}<div class="act"><a href="${carte(s)}">Y aller</a><button type="button" class="lien" data-non="${s.cle}">Écarter</button>${s.multi<2?`<button type="button" class="lien" data-oui="${s.cle}">Vue dans l'app Tesla</button>`:''}</div></li>`}).join('')}</ol>`:'<p style="margin-top:12px">Aucun arrêt nécessaire.</p>'}${same.length?`<div class="foot">Mêmes bornes que : ${same.join(', ')}.</div>`:''}</article>`}).join('');
 const pr=bons.map(s=>[M.dist([s.x,s.y],[Z.x,Z.y]),s]).sort((a,b)=>a[0]-b[0])[0];
 $('dest').innerHTML=pr&&pr[0]<60?`Borne rapide la plus proche de l'arrivée : <b>${esc(pr[1].n)}</b>, ${esc(pr[1].nom.replace(', France',''))}, à ${fr(pr[0])} km à vol d'oiseau.`:'<span class="warn">Aucune borne rapide acceptée à moins de 60 km de l\'arrivée. Garde assez de batterie pour repartir.</span>';
}
$('opts').addEventListener('click',e=>{const d=e.target.dataset;if(d.non)S.non[d.non]=1;else if(d.oui)S.oui[d.oui]=1;else return;garde();perso();calcule()});
}
