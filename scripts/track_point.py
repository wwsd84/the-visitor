# Track one bright feature through a clip by template matching (frame to frame, re-templated each frame).
# Usage: python3 -I scripts/track_point.py <clip.mp4> <x0> <y0>  → prints samples, writes trk.json (per-frame x,y).
import cv2, numpy as np, sys, json
cap=cv2.VideoCapture(sys.argv[1]); x,y=float(sys.argv[2]),float(sys.argv[3]); R=60
tmpl=None; out=[]
while True:
    ok,fr=cap.read()
    if not ok: break
    g=cv2.GaussianBlur(cv2.cvtColor(fr,cv2.COLOR_BGR2GRAY).astype(np.float32),(0,0),2.5)
    if tmpl is None:
        p=g[int(y)-R:int(y)+R,int(x)-R:int(x)+R]; ys,xs=np.mgrid[-R:R,-R:R]; w=np.clip(p-np.percentile(p,70),0,None)
        x+=(w*xs).sum()/w.sum(); y+=(w*ys).sum()/w.sum()
    else:
        S=70; xi,yi=int(round(x)),int(round(y))
        win=g[yi-R-S:yi+R+S,xi-R-S:xi+R+S]
        res=cv2.matchTemplate(win,tmpl,cv2.TM_CCOEFF_NORMED); _,mv,_,ml=cv2.minMaxLoc(res)
        # subpixel
        x=xi-R-S+ml[0]+R; y=yi-R-S+ml[1]+R
    tmpl=g[int(round(y))-R:int(round(y))+R,int(round(x))-R:int(round(x))+R].copy()
    out.append((round(x,1),round(y,1)))
print(len(out)); print(json.dumps(out[::8]+[out[-1]]))
json.dump(out,open('trk.json','w'))
