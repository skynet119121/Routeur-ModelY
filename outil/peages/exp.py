import pickle,json,re,csv,math
NG,T,S=pickle.load(open('b.pkl','rb'))
JOLI={'AIRE ADOUR X':'','TOULOUSE NORD OUEST':'Toulouse nord','SAINT ARNOULT':'Saint-Arnoult (Paris)','LANCON':'Lançon (Marseille, Aix)','BARQUE':'La Barque (Aix)','CAPITOU':'Capitou (Fréjus)','SAINT GERMAIN VERGNES':'Saint-Germain-les-Vergnes (Brive)','GARES SAINT GERMAIN':'Viaduc de Millau','PONT ETOILE':"Pont-de-l'Étoile (Aubagne)",'VIENNE':'Vienne (Lyon)','NEGRESSE':'La Négresse (Biarritz)','VILLEFRANCHE LIMAS':'Villefranche-Limas (Lyon)','FLEURY BIERE':'Fleury-en-Bière (Paris)','MONNAIE':'Monnaie (Tours)','SORIGNY':'Sorigny (Tours)','VIRSAC':'Virsac (Bordeaux)','ARVEYRES':'Arveyres (Libourne)','CORZE':'Corzé (Angers)','MARESCHE':'Beaumont-sur-Sarthe','NORD S1 SAUGNACQ ET MURET':'Saugnacq-et-Muret','NORD S2 SAUGNACQ ET MURET':'Saugnacq-et-Muret','SUD S1 CASTETS':'Castets','SUD S2 CASTETS':'Castets','CLERMONT':'Clermont-Ferrand','PERTHUS':'Le Perthus (Espagne)','DOZULE NORD':'Dozulé','DOZULE SUD':'Dozulé'}
def joli(k,L):
    if k in JOLI:return JOLI[k]
    t=min((q[3] for q in L),key=len);t=re.sub(r'(?i)\s+(bpv|sens ?\d|entr[ée]e|sortie|(depuis|vers) .*|\d/\d|[ESDG]$|\d$|nord entr.e|barri[eè]re|principale|\(.*\))','',t+' ')
    t=re.sub(r'(?i)\bgares? de p[ée]age\b|\b(bpv|gare)\b','',t).replace('\ufffd','é').replace('PEAGE PONT NORMANDIE','Pont de Normandie').replace('PEAGE PONT TANCARVILLE','Pont de Tancarville');t=re.sub(r'(?i)\s+(sens \d|entr[ée]e|sortie|[ESDG]|\d)\s*$','',t);t=' '.join(t.split());return re.sub(r"\b(De|Du|Des|Le|La|Les|En|Sur|Au|Aux|Et|L'|D')\b",lambda m:m[0].lower() if m.start() else m[0],t)
S['GARES SAINT GERMAIN']=11.3
ids={};g=[]
for k,L in sorted(NG.items()):

    p=[];
    for x,y,t,nom,r in L:
        q=[round(y,5),round(x,5),1 if t=='Bpv' and k!='POUILLY AUXOIS' else 0]
        if q not in p:p.append(q)
    ids[k]=len(g);g.append([joli(k,L),L[0][4].replace('A0051N','A51'),p,round(S[k]*10) if k in S else -1])
g[ids['GARES SAINT GERMAIN']].append(138)
F={}
for r in csv.reader(open('ff.csv',encoding='cp1252'),delimiter=';'):
    if r[3]!='Flux libre':continue
    a,b=map(float,r[1].split(','))
    n=re.sub(r"(?i)portique|flux libre|\bFL\b|p[ée]age d'",'',r[0]).strip();F.setdefault((n,r[2]),[]).append([round(a,5),round(b,5),1])
for(n,a),p in F.items():g.append([n,a,p,-1])
P={}
for(a,b),(v,_) in T.items():
    i,j=sorted((ids[a],ids[b]));P.setdefault(i,[]).extend((j,round(v*10)))
o={'maj':'2026-06-01','source':'Vinci Autoroutes, APRR et AREA, classe 1, tarifs 2026','g':g,'p':P}
json.dump(o,open('peages.json','w'),ensure_ascii=False,separators=(',',':'))
print(len(g),sum(len(v) for v in P.values())//2,[q[0] for q in g])
