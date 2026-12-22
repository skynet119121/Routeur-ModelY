import csv,re,json,unicodedata,collections,difflib
from g import G,math
def n(t):
    t=''.join(c for c in unicodedata.normalize('NFD',t.upper().replace('’',"'")) if not unicodedata.combining(c))
    t=re.sub(r'\bST\b\.?','SAINT',t);t=re.sub(r'\bSTE\b','SAINTE',t);t=re.sub(r"S/|\bSUR\b|\bLES\b|\bLE\b|\bLA\b|\bDE\b|\bDU\b|\bDES\b|\bL'|\bD'|\bL \b|\bD \b|\bEN\b|\bAUX\b|\bAU\b",' ',t);return ' '.join(re.sub(r'[^A-Z0-9]+',' ',t).split())
def ng(t):
    t=re.sub(r'(?i)\b(bpv|sens ?\d?|entr[ée]+e?s?|sorties?|depuis .*|vers .*|1/2|2/2|barri[eè]re|p[ée]age)\b',' ',t);t=re.sub(r'\s[ESDG]\s*$','',t.strip());return n(t)
def rte(r):
    m=re.match(r'A0*(\d+)$',r) or re.match(r'\d+[AB]?A9(\d{3})',r) or re.match(r'\w\w?A9(\d{3})',r);return 'A'+str(int(m[1])) if m else r
C={}
for x,y,nom,ty,ro,co in G:
    k=(ng(nom),rte(ro));C.setdefault(k,[]).append((x,y,ty,nom))
def aprr():
    r=list(csv.reader(open('aprr.csv',encoding='utf-8')))[1:]
    c=collections.Counter(x[0] for x in r);V=set()
    e=collections.Counter(x[1] for x in r)
    # vocabulaire : noms sortie frequents qui ne commencent pas par un mot orphelin
    for k,v in e.items():
        if v>25 and not re.match(r'(NORD|SUD|EST|OUEST) ',k):V.add(k)
    out={};perdu=0
    for x in r:
        s=(x[0]+' '+x[1]).strip();L=[(a,s[len(a)+1:]) for a in V if s.startswith(a+' ') and s[len(a)+1:] in V]
        if len(L)==1:out[L[0]]=float(x[3])
        elif len(L)>1:out[max(L,key=lambda q:len(q[0]))]=float(x[3])
        else:perdu+=1
    return out,V,perdu
if __name__=='__main__':
    print('groupes',len(C),collections.Counter(k[1] for k in C).most_common(80))
    o,V,p=aprr();print('aprr',len(o),len(V),'perdus',p,sorted(V)[:400] if len(V)<230 else len(V))
    rt=[k for k in C if re.search(r'^\d',k[1])];print(rt[:10])
