import pdfplumber,glob,json,re,collections
from tri import page
def net(t):
    t=re.sub(r'^(Péage d[e’\'] ?|limite de concession)','',t.strip());m=re.match(r'^(\d+(?:\.\d)?(?:[ab])?)\s*(?=[A-ZÉÈÀ])(.*)',t);return (re.sub(r'^Péage d[e’\'] ?','',m[2]).strip(),m[1]) if m else (t.strip(),'')
def triangle(pg,zone,corr,T,nom,saut=()):
    N,lab=page(pg,*zone);lab=[l for l in lab if zone[2]-6<=l[2]<=zone[3]+4 and zone[0]-60<=l[3]<=zone[1]+8]
    lab=[l for l in lab if l[1].strip() not in saut and l[1].strip()]
    N=[n for n in N if re.fullmatch(r'\d+(,\d)?',n['t'])]
    X=[(l[2]+corr[0],l) for l in lab];Y=[(l[3]+corr[1],l) for l in lab];nb=0;pire=[0,0]
    for n in N:
        x,y=(n['x0']+n['x1'])/2,n['y'];a=min(X,key=lambda q:abs(q[0]-x));b=min(Y,key=lambda q:abs(q[0]-y))
        ea,eb=abs(a[0]-x),abs(b[0]-y)
        if ea>4.2 or eb>4.2:pire[0]+=1;continue
        if a[1] is b[1]:pire[1]+=1;continue
        A,B=net(a[1][1])[0],net(b[1][1])[0];v=float(n['t'].replace(',','.'));k=tuple(sorted((A,B)))
        if T.get(k,v)!=v:pire.append((k,T[k],v))
        T[k]=v;nb+=1
    print(nom,'libelles',len(lab),'nombres',len(N),'places',nb,'attendus',len(lab)*(len(lab)-1)//2,'hors/diag',pire[:2],'conflits',len(pire)-2,pire[2:5]);return [net(l[1]) for l in lab]
if __name__=='__main__':
    p=pdfplumber.open(glob.glob('C1*.pdf')[0])
    for i in range(9):
        N,lab=page(p.pages[i]);
        # decalage : ecart median entre debut de libelle et centre de case
        import statistics as s
        ox=[min(((n['x0']+n['x1'])/2-l[2] for l in lab),key=lambda d:abs(d+1)) for n in N];oy=[min((n['y']-l[3] for l in lab),key=abs) for n in N]
        print(i,len(N),round(s.median(ox),2),round(s.median(oy),2),'ecart-type',round(s.pstdev(ox),2),round(s.pstdev(oy),2),[ (round(l[2]),round(l[3]),l[1]) for l in lab][:3])
    P=p.pages[3];N,lab=page(P)
    print(sorted((round((n['x0']+n['x1'])/2,1),n['y'],n['t']) for n in N)[:25]);print(sorted((n['y'],round((n['x0']+n['x1'])/2,1),n['t']) for n in N if n['y']>725)[-12:])
