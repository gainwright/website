import os
from PIL import Image, ImageDraw, ImageFilter
import numpy as np, random
W,H=2048,1024; S=2; im=Image.new("RGB",(W*S,H*S),(226,214,196)); d=ImageDraw.Draw(im); r=random.Random(3)
def paper(x0,y0,x1,y1,c): d.rectangle([x0*S,y0*S,x1*S,y1*S],fill=c)
def blob(cx,cy,rx,ry,c,seed,n=90,w=.10):
    g=random.Random(seed); ph=[g.uniform(0,6.28) for _ in range(3)]; import math
    d.polygon([((cx+math.cos(a)*rx*(1+w*math.sin(2*a+ph[0])+w*.5*math.sin(3*a+ph[1])))*S,(cy+math.sin(a)*ry*(1+w*math.sin(2*a+ph[2])))*S) for a in [i/n*6.2832 for i in range(n)]],fill=c)
# 1: 0..1024 x 0..1024, stacked sea stones
paper(0,0,1024,1024,(228,217,200)); blob(520,770,300,120,(28,54,58),1); blob(480,540,220,105,(178,92,46),2); blob(545,350,150,85,(212,162,84),3); blob(505,205,82,55,(28,54,58),4)
# 2: 1024..1536, tall tide lines
paper(1024,0,1536,1024,(30,52,58))
import math
for i in range(26):
    y=120+i*31; pts=[((1064+j*8)*S,(y+math.sin(j*.11+i*.35)*(6+i*.7)+math.sin(j*.05+i)*8)*S) for j in range(55)]; d.line(pts,fill=(222,205,176) if i%7 else (196,112,58),width=5)
# 3: 1536..2048, sun over water
paper(1536,0,2048,1024,(222,206,182)); d.ellipse([1652*S,190*S,1932*S,470*S],fill=(196,96,48)); d.rectangle([1536*S,600*S,2048*S,1024*S],fill=(38,64,70))
for i in range(9): w=130-i*9; y=630+i*36; d.rectangle([(1792-w)*S,y*S,(1792+w)*S,(y+11)*S],fill=(196,120,70))
im=im.resize((W,H),3); a=np.asarray(im).astype(float)+np.random.default_rng(1).normal(0,5,(H,W,1)); Image.fromarray(a.clip(0,255).astype("uint8")).save(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "art", "art.png"))
