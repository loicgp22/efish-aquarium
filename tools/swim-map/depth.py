import numpy as np, scipy.sparse as sp, scipy.sparse.linalg as spla
from scipy.ndimage import gaussian_filter, distance_transform_edt
import shapely
from geo import land_all
from parse import load_depth
GX0,GX1,GY0,GY1,ST=-1000,920,-720,740,5
xs=np.arange(GX0,GX1+0.1,ST); ys=np.arange(GY0,GY1+0.1,ST)
X,Y=np.meshgrid(xs,ys)
def compute(anchors=None, min_dist=30, sigma=3.0):
    landm=shapely.contains_xy(land_all,X,Y)
    dist=distance_transform_edt(~landm)*ST  # metres to land
    ny,nx=X.shape
    fixed=np.full(X.shape,np.nan); fixed[landm]=0.0
    dx,dy,D=load_depth()
    for j,yv in enumerate(dy):
        for i,xv in enumerate(dx):
            d=D[j][i]
            if d<=0: continue
            ii=int(round((xv-GX0)/ST)); jj=int(round((yv-GY0)/ST))
            if 0<=ii<nx and 0<=jj<ny and not landm[jj,ii] and dist[jj,ii]>=min_dist:
                fixed[jj,ii]=d
    if anchors:
        for (ax,ay,ad) in anchors:
            ii=int(round((ax-GX0)/ST)); jj=int(round((ay-GY0)/ST)); fixed[jj,ii]=ad
    unk=np.isnan(fixed)
    idx=-np.ones(X.shape,dtype=np.int64); idx[unk]=np.arange(unk.sum())
    rows=[];cols=[];vals=[]; b=np.zeros(unk.sum())
    jj,ii=np.nonzero(unk)
    for k,(j,i) in enumerate(zip(jj,ii)):
        nb=[(j-1,i),(j+1,i),(j,i-1),(j,i+1)]
        cnt=0
        for (a,c) in nb:
            if 0<=a<ny and 0<=c<nx:
                cnt+=1
                if unk[a,c]: rows.append(k); cols.append(idx[a,c]); vals.append(-1.0)
                else: b[k]+=fixed[a,c]
        rows.append(k); cols.append(k); vals.append(float(cnt))
    A=sp.csr_matrix((vals,(rows,cols)),shape=(unk.sum(),unk.sum()))
    sol=spla.spsolve(A,b)
    Z=fixed.copy(); Z[unk]=sol
    Zs=gaussian_filter(Z,sigma)
    Zs[landm]=0; Zs=np.maximum(Zs,0)
    return Z,Zs,landm,dist
def at(Z,x,y):
    from scipy.ndimage import map_coordinates
    return float(map_coordinates(Z,[[ (y-GY0)/ST ],[ (x-GX0)/ST ]],order=1)[0])
if __name__=='__main__':
    import time; t=time.time()
    Z,Zs,landm,dist=compute()
    print('solve %.1fs'%(time.time()-t))
    for n,(x,y) in {'Piscinas pt':(128,4),'Piscinas+30':(158,8),'SanAndres':(-3,-259),'MarrEste':(-125,-388),'tip':(-268,-358),'Atl wall':(-385,-175),'kelp':(-520,0),'NW':(-430,185),'reef':(-190,410),'harbour':(250,300),'causeway':(26,410)}.items():
        print('%-12s raw %.1f smooth %.1f dist %.0f'%(n,at(Z,x,y),at(Zs,x,y),at(dist,x,y)))
    np.savez_compressed('depth.npz',Z=Z,Zs=Zs,landm=landm,dist=dist)
