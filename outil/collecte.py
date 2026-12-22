"""Construit bornes.json (toutes les stations CCS >= 50 kW de France) et historique.json.
Usage : python3 -I outil/collecte.py DOSSIER [statique.csv dynamique.csv]
Si les donnees semblent incompletes : code 2 et rien n'est ecrit."""
import csv,sys,json,math,os,re,gzip,unicodedata,datetime as dt,urllib.request,io,collections
D=sys.argv[1];csv.field_size_limit(10**7)
BASE='https://proxy.transport.data.gouv.fr/resource/';OUBLI=.97
# (mot cherche, reseau). Premier trouve dans enseigne + operateur.
MOTS=[('driveco','Driveco'),('carrefour','Carrefour (Allego)'),('tesla','Tesla'),('ionity','Ionity'),('iléwat','Iléwat'),('totalenerg','TotalEnergies'),('electra','Electra'),('power dot','Power Dot'),('powerdot','Power Dot'),('lidl','Lidl'),('fastned','Fastned'),('vianeo','Engie Vianeo'),('atlante','Atlante'),('evzen','EVzen'),('eborn','eborn'),('mobive','MobiVE'),('reveo','Révéo'),('révéo','Révéo'),('leclerc','E.Leclerc'),('freshmile','Freshmile'),('avia','Avia'),('easycharge','Easy Charge'),('easy charge','Easy Charge'),('yusco','Yusco'),('allego','Allego'),('izivia','Izivia'),('iecharge','IECharge'),('tohmo','Tohmo'),('plenitude','Plenitude'),('bp pulse','bp pulse'),('zunder','Zunder'),('bump','Bump'),('plug inn','Plug Inn'),('e-totem','e-Totem'),('sowatt','Sowatt'),('soregies','Sorégies'),('eranovum','Eranovum'),('dream energy','Dream Energy'),('e-vadea','e-Vadea'),('qovoltis','Qovoltis')]
MULTI={'Tesla':3,**dict.fromkeys(['Electra','Engie Vianeo','Power Dot','R3','Carrefour (Allego)'],2),**dict.fromkeys(['Ionity','TotalEnergies','Fastned','Lidl','Allego','Izivia','Driveco','Bump','eborn','MobiVE','Révéo','Yusco'],1)}
CONNUS={v for _,v in MOTS}|{'R3'}
def stop(m):print('ARRET, rien n\'est ecrit :',m);sys.exit(2)
def flux(i,n):
    if len(sys.argv)>i:return open(sys.argv[i],encoding='utf-8',newline='')
    r=urllib.request.urlopen(urllib.request.Request(BASE+n,headers={'User-Agent':'planner'}),timeout=120)
    return io.TextIOWrapper(r,encoding='utf-8',newline='')
vrai=lambda x:(x or '').strip().lower() in('true','1','oui')
def reseau(r):
    q=(r['nom_enseigne']+' '+r['nom_operateur']).lower()
    n=next((v for k,v in MOTS if k in q),None)
    if n:return n
    if re.match(r'r3\b',q):return 'R3'
    return ' '.join((r['nom_enseigne'] or r['nom_operateur']).split())[:28] or 'Réseau inconnu'
def prix(t):
    """Prix TTC en euros par kWh lu dans le champ libre 'tarification', 0 si rien de sur.
    Les textes 'par défaut : 0.4667€' et '0.4916' sont hors taxes : +20 % tombe juste au centime."""
    t=' '.join((t or '').lower().split())
    if not t or t.startswith('http'):return 0
    n=lambda x:float(x.replace(',','.'));ht='par défaut' in t or bool(re.match(r'entre \d\d:\d\d',t)) or bool(re.search(r'kwh ?ht\b|\bht ?/',t))
    v=[int(x)/100 for x in re.findall(r'(\d{2}) ?cts? ?/ ?kwh',t)]
    v+=[n(x) for x in re.findall(r'"energyprice":(\d?\.\d+)',t)]+[n(x) for x in re.findall(r'price per kwh[^:]*: ?(\d?\.\d+)',t)]
    v+=[n(x) for x in re.findall(r'(?<![\d.,])(\d?[.,]\d+) ?(?:€|euros?|eur|e|\x80)? ?(?:ttc|ht)? ?(?:/|par|le)? ?kwh',t)]
    m=re.fullmatch(r'(\d?[.,]\d+) ?€?',t)
    if m:v.append(n(m[1]));ht=ht or len(m[1])>=6
    v=[x*(1.2 if ht else 1) for x in v];v=[round(x,2) for x in v if .2<=x<=.95]
    return max(v) if v else 0
jour_nuit=lambda t:bool(re.search(r'24 ?/ ?7',t) or re.match(r'\s*(mo-su|mon-sun|lu-di) 00:00-(00:00|24:00|23:5\d)\s*$',t.lower()))
# Controle des positions : la base contient des fiches dont les coordonnees sont celles d'une autre station.
sans=lambda t:re.sub(r' st(e?) ',r' saint\1 ',' '+re.sub(r'[^a-z0-9]+',' ',''.join(c for c in unicodedata.normalize('NFD',t.lower()) if not unicodedata.combining(c)))+' ').replace('  ',' ')
CODE={};POSTAL=collections.defaultdict(list);CASE=collections.defaultdict(list)
with gzip.open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'communes.json.gz'),'rt',encoding='utf-8') as f:
    for c,cp,x,y,nom in json.load(f):
        CODE[c]=(x,y);CASE[int(x*5),int(y*5)].append((x,y,re.sub(r'^ (le|la|les) (?=.{5})',' ',sans(nom))))
        for q in cp:POSTAL[q].append((x,y))
def lieu(r,x,y):
    """1 position confirmee par la commune declaree (moins de 15 km), 0 invérifiable, -1 contredite (plus de 20 km)."""
    km=lambda q:math.hypot((q[0]-x)*111.3*math.cos(math.radians(y)),(q[1]-y)*110.6)
    c=r['code_insee_commune'].strip();pts=[] if c=='01234' else ([CODE[c]] if c in CODE else [])+POSTAL.get(c,[])
    for q in re.findall(r'\b\d{5}\b',r['adresse_station']):pts+=POSTAL.get(q,[])
    d=min(map(km,pts),default=None)
    if d is not None and d<15:return 1
    # Plus Code abrege (Tesla) : 6 caracteres qui redonnent les decimales de la position
    m=re.match(r'([23456789CFGHJMPQRVWX]{4})\+([23456789CFGHJMPQRVWX]{2})',r['adresse_station'].strip())
    if m:
        v=['23456789CFGHJMPQRVWX'.index(k) for k in m[1]+m[2]]
        if all(abs((w-sum(k*q for k,q in zip(v[i::2],(.05,.0025,.000125)))+.5)%1-.5)<.003 for i,w in((0,y),(1,x))):return 1
    t=sans(r['nom_station']+' '+r['adresse_station'])
    if any(len(n)>5 and n in t and km((a,b))<15 for i in(-1,0,1) for j in(-1,0,1) for a,b,n in CASE.get((int(x*5)+i,int(y*5)+j),())):return 1
    return -1 if d is not None and d>20 else 0
now=dt.datetime.now(dt.timezone.utc);dyn={}
for r in csv.DictReader(flux(3,'consolidation-nationale-irve-dynamique')):
    try:h=dt.datetime.fromisoformat(r['horodatage'].replace('Z','+00:00'))
    except ValueError:continue
    h=h if h.tzinfo else h.replace(tzinfo=dt.timezone.utc)
    if h<=now+dt.timedelta(hours=2):dyn[r['id_pdc_itinerance']]=(r['etat_pdc'],r['occupation_pdc'],h)
if len(dyn)<80000:stop(f'flux incomplet, {len(dyn)} points')
if now-max(v[2] for v in dyn.values())>dt.timedelta(hours=6):stop('flux fige')
st={};faux=0
for r in csv.DictReader(flux(2,'consolidation-transport-irve-statique')):
    if not vrai(r['prise_type_combo_ccs']):continue
    try:p=float(r['puissance_nominale']);x=float(r['consolidated_longitude']);y=float(r['consolidated_latitude'])
    except (ValueError,TypeError):continue
    if p>1000:p/=1000
    if not 50<=p<=1000 or not(-5.5<x<9.8 and 41<y<51.3):continue
    # Electra, Ionity... se declarent a tort en acces reserve : on ne croit cette mention que pour les reseaux non recenses
    if 'réserv' in r['condition_acces'].lower() and reseau(r) not in CONNUS:continue
    if 'milence' in (r['nom_enseigne']+r['nom_operateur']).lower() or 'truck' in r['nom_enseigne'].lower():continue
    ici=lieu(r,x,y)
    if ici<0:faux+=1;continue
    n=reseau(r);s=st.setdefault((n,round(x,3),round(y,3)),dict(n=n,nom='',maj='',x=x,y=y,p=0,cb=0,eur=0,h24=1,lieu=0,ids={}))
    i=r['id_pdc_itinerance'].strip()
    if i.lower() in('','non concerné'):i='?'+str(len(s['ids']))
    
    if r['nom_station'].strip() and r['date_maj']>s['maj']:s['nom']=re.sub(r'^IONITY GmbH ','',' '.join(r['nom_station'].split()))[:48];s['maj']=r['date_maj']
    s['p']=max(s['p'],round(p));s['cb']=s['cb'] or vrai(r['paiement_cb']);s['h24']=s['h24'] and jour_nuit(r['horaires']);s['eur']=max(s['eur'],prix(r['tarification']));s['ids'][i]=1;s['lieu']=max(s['lieu'],ici)
if faux>3000:stop(f'{faux} positions contredites')
if len(st)<8000:stop(f'base statique incomplete, {len(st)} stations')
# doublons du meme reseau a moins de 150 m
G=collections.defaultdict(list)
for s in sorted(st.values(),key=lambda s:-len(s['ids'])):
    c=(s['n'],int(s['x']*100),int(s['y']*100));d=lambda a:math.hypot((a['x']-s['x'])*78,(a['y']-s['y'])*111)
    v=next((a for i in(-1,0,1) for j in(-1,0,1) for a in G[(c[0],c[1]+i,c[2]+j)] if d(a)<.15),None)
    if v:
        v['ids'].update(s['ids'])
        if s['maj']>v['maj']:v['nom'],v['maj']=s['nom'],s['maj']
        v['p']=max(v['p'],s['p']);v['cb']=v['cb'] or s['cb'];v['h24']=v['h24'] and s['h24'];v['lieu']=max(v['lieu'],s['lieu'])
    else:G[c].append(s)
L=[s for v in G.values() for s in v]
p=os.path.join(D,'historique.json');H=json.load(open(p,encoding='utf-8')) if os.path.exists(p) else {'depuis':now.date().isoformat(),'jours':0,'dernier':'','s':{}}
neuf=H['dernier']!=now.date().isoformat();N={};R=collections.defaultdict(lambda:[0]*4)
for s in L:
    cle=next((i for i in sorted(s['ids']) if i[0]!='?'),f"{s['x']:.4f},{s['y']:.4f}")
    a=[0]*4
    for i in s['ids']:
        d=dyn.get(i)
        if d and now-d[2]<dt.timedelta(days=30):
            if d[0]=='en_service':a[0]+=1;a[2]+=d[1] in('occupe','reserve');a[3]+=d[1]=='libre'
            elif d[0]=='hors_service':a[1]+=1
    s['jour']=a;h=H['s'].get(cle)
    h=[round(u*OUBLI+v,2) for u,v in zip(h,a)] if h and neuf else h or a
    N[cle]=h;s['h']=h
    for k in range(4):R[s['n']][k]+=h[k]
if H['jours'] and sum(s['jour'][0] for s in L)<H.get('ok',0)*.6:stop('chute anormale des points en service')
noms=sorted({s['n'] for s in L},key=lambda n:(-MULTI.get(n,0),-sum(1 for s in L if s['n']==n)))
idx={n:i for i,n in enumerate(noms)}
def ids(s):
    v=sorted(i for i in s['ids'] if i[0]!='?');c=os.path.commonprefix(v) if len(v)>1 else ''
    return c+'|'+','.join(i[len(c):] for i in v) if v else ''
nets=[]
for n in noms:
    ok,hs,oc,li=R[n];nets.append([n,MULTI.get(n,0),round(100*ok/(ok+hs),1) if hs and ok+hs>=20 else None,sum(1 for s in L if s['n']==n)])
ligne=lambda s:[idx[s['n']],s['nom'],round(s['x'],4),round(s['y'],4),s['p'],len(s['ids']),int(bool(s['cb'])),s['eur'],s['jour'][0],s['jour'][1],*(round(v,1) for v in s['h']),ids(s),int(bool(s['h24'])),s['lieu']]
H.update(jours=H['jours']+neuf,dernier=now.date().isoformat(),ok=sum(s['jour'][0] for s in L),s=N)
pb={}
for n in noms:
    v=sorted(s['eur'] for s in L if s['n']==n and s['eur'])
    if len(v)>=5:pb[n]=[v[len(v)//2],len(v),v[0],v[-1]]
out=dict(maj=now.isoformat(timespec='minutes'),jours=H['jours'],nets=nets,pb=pb,s=[ligne(s) for s in L])
for f,o in(('bornes.json',out),('historique.json',H)):json.dump(o,open(os.path.join(D,f),'w',encoding='utf-8'),ensure_ascii=False,separators=(',',':'))
print('OK',len(L),'stations,',sum(len(s['ids']) for s in L),'points, jour',H['jours'],',',faux,'points ecartes (position contredite),',sum(not s['lieu'] for s in L),'stations a position non confirmee')
