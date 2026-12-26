# shrink.py in.pdf out.pdf : merge identical streams (Chrome repeats fonts/backgrounds per page), recompress
import pikepdf, hashlib, sys, os
def shrink(src, dst):
    pdf = pikepdf.open(src)
    def key(obj):
        d = []
        for k, v in obj.items():
            if k == '/Length': continue
            d.append((k, 'S' + str(v.objgen) if isinstance(v, pikepdf.Stream) else repr(v)))
        return hashlib.md5(obj.read_raw_bytes() + repr(sorted(d)).encode()).hexdigest()
    for _ in range(4):
        canon = {}
        for obj in pdf.objects:
            if isinstance(obj, pikepdf.Stream): canon.setdefault(key(obj), obj)
        changed = False
        def fix(dct):
            nonlocal changed
            for k in list(dct.keys()):
                v = dct[k]
                if isinstance(v, pikepdf.Stream):
                    c = canon.get(key(v))
                    if c is not None and c.objgen != v.objgen: dct[k] = c; changed = True
        for obj in pdf.objects:
            if isinstance(obj, (pikepdf.Dictionary, pikepdf.Stream)):
                try:
                    if '/SMask' in obj and isinstance(obj.SMask, pikepdf.Stream): fix(obj)
                    for fk in ('/FontFile', '/FontFile2', '/FontFile3'):
                        if fk in obj and isinstance(obj[fk], pikepdf.Stream): fix(obj)
                    if '/Resources' in obj and '/XObject' in obj.Resources: fix(obj.Resources.XObject)
                except Exception: pass
        for pg in pdf.pages:
            r = pg.obj.get('/Resources')
            if r is not None and '/XObject' in r: fix(r.XObject)
        if not changed: break
    pdf.remove_unreferenced_resources()
    pdf.save(dst, object_stream_mode=pikepdf.ObjectStreamMode.generate, recompress_flate=True, compress_streams=True)
    print(dst, os.path.getsize(src), '->', os.path.getsize(dst))
if __name__ == '__main__': shrink(sys.argv[1], sys.argv[2])
