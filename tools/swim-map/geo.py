import numpy as np
from shapely.geometry import Polygon, LineString, Point, MultiPolygon
from shapely.ops import unary_union
from shapely import make_valid
from parse import load, load_depth
F=load()
C=[f for f in F if f[0]=='C'][0][1]
def idx_of(p):
    d=[(a-p[0])**2+(b-p[1])**2 for a,b in C]; return int(np.argmin(d))
# land polygon: close chain via the north
land_ring=C+[(C[-1][0],1400),(C[0][0],1400)]
land=make_valid(Polygon(land_ring))
bw=[make_valid(Polygon(p)) for c,p in F if c=='b' and len(p)>3]
land_all=unary_union([land]+bw)
# island polygon: from causeway west root (-118,301) around to east root (-52,289)
i1=idx_of((-118,301)); i2=idx_of((-52,289))
island=make_valid(Polygon(C[i1:i2+1]))
if __name__=='__main__':
    print('chain',len(C),'i1',i1,C[i1],'i2',i2,C[i2])
    print('land area km2',land.area/1e6, land.geom_type, 'island area m2', round(island.area), island.bounds)
    for k in range(i2-2,i2+30): print(k,C[k])
