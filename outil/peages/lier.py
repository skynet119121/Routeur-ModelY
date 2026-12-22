import json,re,collections,difflib,csv
from noms import C,n,aprr
A=json.load(open('asf.json'));P={}   # reseau -> {(a,b):prix}
def nv(t):
    t=re.sub(r'^\d+ ','',n(t));t=re.sub(r'\bNPAR\b','',t);return t
R=json.load(open('rect.json'))
rl=['Sète','Agde Pézenas','Béziers-Cabrials','Béziers ouest','Narbonne est','Narbonne sud','Sigean','Leucate','Perpignan nord','Perpignan sud','Le Boulou',"Péage du Perthus",None,'Lézignan','Carcassonne est','Carcassonne ouest','Bram','Castelnaudary','Villefranche-de-Lauragais','Nailloux','Mazères-Saverdun','Pamiers',None,None,'Montgiscard','Toulouse sud/ouest',None,'Toulouse sud/est']
rc=[None]*8+[None,'Vienne','Auberives','Chanas','Tain','Valence nord','Valence sud','Loriol','Montélimar nord','Montélimar sud','Bollène','Orange nord','Orange centre','Roquemaure','Remoulins','Nîmes est','Nîmes ouest','Nîmes centre','Nîmes Garons','Arles','Gallargues','Lunel']
rc=rc[-30:] if len(rc)>30 else rc
P['A7xA9']={(rl[int(i)],rc[int(j)]):v for i,d in R.items() if int(i)<len(rl) for j,v in d.items() if rl[int(i)] and rc[int(j)]}
for k,(L,T) in A.items():
    if k in('A89 ouest','A20'):continue
    P[k]={(re.sub('Béziers-CabrialsA75','Béziers-Cabrials',a),re.sub('Béziers-CabrialsA75','Béziers-Cabrials',b)):v for a,b,v in T}
def seq(k,noms,T):  # redonne les bons noms par position
    pass
nm,E=json.load(open('escota.json'));P['Escota']={(nm[str(i)][-1],nm[str(j)][-1]):v for i,j,v in E if i not in(44,45,46)}
P['Cofiroute']={(a[2],a[5]):a[6] for a in json.load(open('cofi.json'))}
o,V,_=aprr();P['APRR']=o
P['AREA']={};solo={}
for r in csv.reader(open('area.csv',encoding='utf-8')):
    if r[0].startswith('id'):continue
    if 'Ouvert' in ''.join(r[:5]):solo[r[1]]=float([q for q in r[2:] if re.match(r'^\d+\.\d+$',q)][1]);continue
    P['AREA'][(r[1],r[3])]=float(r[5])
for r in csv.reader(open('aprr.csv',encoding='utf-8')):
    if 'Système Ouvert' in r[1]:solo[(r[0]+' '+r[1].replace('Système Ouvert','')).strip()]=float(r[3])
if __name__=='__main__':
    print(solo);NG=collections.defaultdict(list)
    for (a,r) in C:NG[a].append(r)
    for k,T in P.items():
        S=sorted({x for q in T for x in q});no=[]
        for s in S:
            if nv(s) not in NG:no.append((s,difflib.get_close_matches(nv(s),NG,3,.6)))
        print('##',k,len(S),'non trouves',len(no));[print('   ',q) for q in no]
    print([(k,v) for k,v in NG.items() if len(v)>1])
