import pdfplumber,glob,json,re,collections,csv,sys
import tri
from asf import net,triangle
def dedoub(pg):
    vus=set();
    def f(o):
        if o['object_type']!='char':return True
        k=(o['text'],round(o['x0']*2),round(o['top']*2))
        if k in vus:return False
        vus.add(k);return True
    return pg.filter(f)
p=pdfplumber.open(glob.glob('C1*.pdf')[0]);P=[pg for pg in p.pages];T={}
class W: # page dedoublee compatible
    def __init__(s,pg):
        s.height=pg.height;v={};
        for c in pg.chars:v.setdefault((c['text'],round(c['x0']*2),round(c['top']*2)),c)
        s.chars=list(v.values())
Q=[W(x) for x in P];coins={'Lyon','Marseille','Espagne','Toulouse','Bayonne','Paris','Bordeaux','Montauban','Brive','St-Etienne','Clermont','Angers','Albi','Tours'}
Z=[(0,(100,700,0,590),(-2.5,1.1),'A7'),(2,(100,600,0,590),(-1.2,0),'A9-A61'),(2,(600,840,0,300),(-1.2,0),'A68'),(3,(100,745,0,1000),(-2.4,.7),'A62-A64'),(4,(100,325,0,300),(-1.5,.2),'A63'),(4,(335,560,0,300),(-1.5,.2),'A20'),(4,(570,830,0,300),(-1.5,.2),'A89 ouest'),(5,(100,740,0,590),(-1.8,.35),'A10-A83'),(6,(100,740,0,590),(-2.1,.25),'A11-A28'),(7,(100,420,0,590),(-1.3,.2),'A72-A89'),(7,(430,590,0,205),(-1.3,.2),'A89')]
out={}
for i,z,c,n in Z:
    t={}
    pg=Q[i]
    if n=='A62-A64':
        # retire le petit tableau A64 nord
        pg=W(P[i]);pg.chars=[q for q in pg.chars if not(445<q['x0']<590 and q['top']<440 and (q['x0']-440)>(q['top']-440)*-0 )]
    out[n]=(triangle(pg,z,c,t,n,coins),t)
pg=W(P[3]);pg.chars=[q for q in pg.chars if 440<q['x0']<590 and 300<q['top']<410];t={};out['A64 nord']=(triangle(pg,(330,408,440,590),(-2.4,.7),t,'A64 nord',coins),t);print(t)
json.dump({k:[v[0],[[a,b,x] for (a,b),x in v[1].items()]] for k,v in out.items()},open('asf.json','w'),ensure_ascii=False)
for k in ('A62-A64','A63','A7'):print(k,[a+('('+b+')' if b else '') for a,b in out[k][0]])
f=lambda k,a,b:out[k][1].get(tuple(sorted((a,b))))
print('Lestelle-Sames',f('A62-A64','Lestelle','Sames'),'Lestelle-Artix',f('A62-A64','Lestelle','Artix'),'Artix-Sames',f('A62-A64','Artix','Sames'),'Toulouse NO-St Selve (22,9 attendu)',f('A62-A64','Toulouse nord/ouest','Saint-Selve'),f('A62-A64','Toulouse nord/est','Saint-Selve'))
# Escota
pe=pdfplumber.open(glob.glob('Esc*.pdf')[0]);n0=6
tri.TAILLE=7.5;pg=W(pe.pages[n0]);N,lab=tri.page(pg);import statistics as s
print('escota',len(N),sorted((n['y'],round((n['x0']+n['x1'])/2,1),n['t']) for n in N)[:8])
N=[n for n in N if n['y']>150]
t={};L=triangle(pg,(90,760,0,590),(-6,-1),t,'Escota',('A57','A51','A8','A50 / A52'));json.dump([L,[[a,b,x] for (a,b),x in t.items()]],open('escota.json','w'),ensure_ascii=False);print({k:t.get(tuple(sorted(k))) for k in (('Aix (A51)','La Saulce'),('Pertuis','La Saulce'),('Cannet-de-Meyreuil','Nice Aéroport'),('Cannet-de-Meyreuil','Pourrières'))})
for k in ('A63','A68','A20','A89 ouest','A89'):
    print('##',k)
    for (a,b),x in out[k][1].items():
        if any(q in (a,b) for q in ('Biriatou','la Négresse','Bénesse-Marenne','Toulouse est','Montauban nord','Gignac','Thenon','Mussidan','Arveyres')):print('  ',a,'|',b,x,end=';')
    print()
# Escota par indice de ligne : la case (ligne i, colonne j) relie les gares i et j
C0=[l for l in lab if l[1] not in('A57','A51','A8','A50 / A52') and 145<l[3]<765]
idx=lambda y:round((y-151.5)/12.94)
NM=collections.defaultdict(list)
for l in C0:NM[idx(l[3])].append(net(l[1])[0])
R=[]
for q in N:
    if not re.fullmatch(r'\d+(,\d)?',q['t']):continue
    i=round((q['y']-151.5)/12.92);j=round(((q['x0']+q['x1'])/2-20.3)/11.6);j+=j>=9
    if 0<=j<i<=47:R.append([i,j,float(q['t'].replace(',','.'))])
print('ESC',dict(NM),len(R),max((q['y'] for q in N)),max(r[0] for r in R),max(r[1] for r in R))
json.dump([NM,R],open('escota.json','w'),ensure_ascii=False)
# rectangle A7 x A9-A61
pg=Q[1];H=pg.height;tri.TAILLE=5.6;NN,la=tri.page(pg,150,700)
NN=[q for q in NN if q['x0']>118 and q['y']<600 and re.fullmatch(r'\d+(,\d)?',q['t'])];xs=tri.grappes([(q['x0']+q['x1'])/2 for q in NN],1.5);ys=tri.grappes([q['y'] for q in NN],1.5)
import subprocess
ro=collections.defaultdict(list)
for c in pg.chars:
    if abs(c['matrix'][1])<.1 and c['x0']<120 and 190<c['top']<600:
        y=(c['top']+c['bottom'])/2;k=min(range(len(ys)),key=lambda i:abs(ys[i]-y));ro[k].append((c['x0'],c['text']))
print('RECT',len(xs),len(ys),[''.join(t for _,t in sorted(ro[k])) for k in range(len(ys))]);print([(round(l[2]),l[1]) for l in la]);print([round(x) for x in xs])
m=collections.defaultdict(dict)
for q in NN:m[min(range(len(ys)),key=lambda i:abs(ys[i]-q['y']))][min(range(len(xs)),key=lambda i:abs(xs[i]-(q['x0']+q['x1'])/2))]=float(q['t'].replace(',','.'))
json.dump(m,open('rect.json','w'));print(m[0],m[12])
# A20 et A89 ouest : deux triangles voisins, noms fixes par rang (verifies sur l'image)
pg=Q[4];tri.TAILLE=5.6;NN,la=tri.page(pg)
A20=['Moulis','Parages','La Molle','Sapiac','Beausoleil','Chaumes','ZI nord','Montauban nord ech','Montauban nord','Caussade','Cahors sud','Cahors nord','Labastide Murat','Souillac','Gignac','Martel','Nespouls']
A89=['A20','Brive ouest','Terrasson','La Bachellerie','Thenon','Thenon est','Périgueux est','Périgueux sud','Périgueux ouest','Mussidan','Mussidan est','Mussidan sud','Montpon','Coutras','Libourne nord','Arveyres','Libourne ouest','Bordeaux']
o2={}
for nom,L,z in (('A20',A20,(385,575)),('A89 ouest',A89,(615,810))):
    M=[q for q in NN if z[0]<q['y']<z[1] and re.fullmatch(r'\d+(,\d)?',q['t'])];xs=tri.grappes([(q['x0']+q['x1'])/2 for q in M],2.5);y1=max(q['y'] for q in M);x0=min(xs)
    r={}
    for q in M:
        i=len(L)-1-round((y1-q['y'])/10.02);j=round(((q['x0']+q['x1'])/2-x0)/10.0);r[(i,j)]=float(q['t'].replace(',','.'))
    print('OUEST',nom,len(M),len(r),x0,min(q['y'] for q in M),y1);
    for i in range(len(L)):print('   ',L[i],[r.get((i,j),'.') for j in range(i)])
    o2[nom]=[[L[i],L[j],v] for (i,j),v in r.items() if 0<=j<i]
json.dump(o2,open('ouest.json','w'),ensure_ascii=False)
pg=W(pe.pages[6]);tri.TAILLE=7.5
# cases, tirets compris
cs=[c for c in pg.chars if abs(c['matrix'][1])<.1 and 5<c['size']<6.2 and c['x0']<565 and c['top']>150]
rows=collections.defaultdict(list)
for c in cs:rows[round((c['top']+c['bottom'])/2/2)*2].append(c)
for y in sorted(rows):
    r=sorted(rows[y],key=lambda c:c['x0']);m=[]
    for c in r:
        if m and c['x0']-m[-1][1]<1.5:m[-1][0]+=c['text'];m[-1][1]=c['x1']
        else:m.append([c['text'],c['x1'],c['x0']])
    print('LIG',y,len(m),[(a[0],round((a[1]+a[2])/2)) for a in m][-3:],m[0][0])
