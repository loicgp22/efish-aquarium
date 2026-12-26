import re
def load(path='tarifa_osm.txt'):
    toks=open(path).read().split()
    recs=[]
    for t in toks:
        if t.startswith('>'):
            nums=[int(v) for v in t[1:].split(',')]
            recs[-1][2].extend(nums)
        else:
            code,rest=t.split(':',1)
            nums=[int(v) for v in rest.split(',')]
            recs.append([code,None,nums])
    out=[]
    for code,_,nums in recs:
        x,y=nums[0],nums[1]; pts=[(x,y)]
        for i in range(2,len(nums)-1,2):
            x+=nums[i]; y+=nums[i+1]; pts.append((x,y))
        out.append((code,pts))
    return out
def load_depth(path='emodnet_depth.txt'):
    rows={}
    for l in open(path):
        if l.startswith('y'):
            k,v=l.strip().split(':'); rows[int(k[1:])]=[int(a) for a in v.split(',')]
    ys=sorted(rows); xs=[-975+75*i for i in range(26)]
    return xs,ys,[rows[y] for y in ys]
if __name__=='__main__':
    F=load()
    from collections import Counter
    print(Counter(c for c,_ in F))
    for c,p in F:
        if c in 'CbBf' or c=='LL':
            xs=[a for a,b in p]; ys=[b for a,b in p]
            print(c,len(p),'x',min(xs),max(xs),'y',min(ys),max(ys),'first',p[0],'last',p[-1])
