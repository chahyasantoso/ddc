# Cuts the rider and the Vario out of ride photo 10 and saves two outlines in public/roda:
#   chahya-potong.webp  the mask, and  chahya-tepi.webp  the paper edge around it.
# Run: python3 assets-src/roda/cut.py <photo 10 at full size>   (needs opencv-python, numpy, Pillow)
# The points below were traced by hand on that photo. The photo itself is never written to the repo.
import sys
from PIL import Image
from pathlib import Path
import cv2,numpy as np
OUT=Path(__file__).resolve().parents[2]/'public/roda'
im=cv2.imread(sys.argv[1]); H,W=im.shape[:2]
ox,oy=645-150,650-420
pts=[(798,698),(842,694),(846,716),(828,742),(824,776),(838,798),(852,792),(846,760),(858,734),(884,728),(906,742),(912,772),(904,800),(912,830),(918,866),(966,876),(982,868),(980,846),(992,840),(1002,872),(1030,896),(1036,912),(1080,952),(1100,986),(1140,1012),(1130,1024),(1152,1064),(1148,1104),(1120,1136),(1072,1138),(1040,1112),(1030,1080),(1004,1100),(984,1122),(938,1120),(930,1108),(934,1190),(916,1200),(884,1186),(868,1150),(876,1126),(850,1112),(836,1128),(790,1140),(752,1130),(722,1096),(716,1060),(724,1040),(694,1052),(690,1036),(722,992),(716,960),(722,934),(760,930),(826,938),(828,860),(820,830),(788,812),(784,790),(796,740),(808,732)]
poly=np.array([(x-ox,y-oy) for x,y in pts],np.int32)
mask=np.full((H,W),cv2.GC_BGD,np.uint8)
m=np.zeros((H,W),np.uint8); cv2.fillPoly(m,[poly],255)
near=cv2.dilate(m,np.ones((13,13),np.uint8)); core=cv2.erode(m,np.ones((15,15),np.uint8))
mask[near>0]=cv2.GC_PR_BGD; mask[m>0]=cv2.GC_PR_FGD; mask[core>0]=cv2.GC_PR_FGD
# sure parts: jacket, legs, bags, body panels
def line(ps,t): 
    q=np.array([(x-ox,y-oy) for x,y in ps],np.int32); cv2.polylines(mask,[q],False,cv2.GC_FGD,t)
line([(818,716),(810,780),(830,815),(870,850),(880,930),(900,980),(905,1100),(905,1170)],16)
line([(880,745),(878,790)],30); line([(930,880),(985,895)],10); line([(960,940),(975,1000),(965,1090)],34)
line([(735,950),(800,975),(870,985)],14); line([(1010,920),(1060,980),(1115,1008)],16); line([(1000,1000),(1000,1080)],10); line([(870,1010),(860,1070)],22); line([(740,1060),(820,1085)],16)
# tyres
for c in [(780,1072),(1090,1077)]:
    cv2.circle(mask,(c[0]-ox,c[1]-oy),56,cv2.GC_FGD,7)
hsv=cv2.cvtColor(im,cv2.COLOR_BGR2HSV); hh,ss,vv=cv2.split(hsv)
gr=((hh>30)&(hh<80)&(ss>70)&(vv>30)).astype(np.uint8)*255
gr=cv2.morphologyEx(gr,cv2.MORPH_CLOSE,np.ones((7,7),np.uint8)); gr=cv2.morphologyEx(gr,cv2.MORPH_OPEN,np.ones((3,3),np.uint8))
floor=np.zeros((H,W),np.uint8)
for c in [(780,1072),(1090,1077)]: cv2.circle(floor,(c[0]-ox,c[1]-oy),46,255,-1)
fl=((vv>125)&(ss<75)&(floor>0)).astype(np.uint8)*255; fl=cv2.morphologyEx(fl,cv2.MORPH_OPEN,np.ones((3,3),np.uint8))
fl[:, :(765-ox)] = np.where(np.arange(765-ox)[None,:]>0, fl[:, :(765-ox)], 0)
hz=np.zeros((H,W),bool); hz[694-oy:734-oy,794-ox:846-ox]=True
skin=(((hh<22)|(hh>165))&(ss>25)&(vv>120)&hz)
skin=cv2.morphologyEx(skin.astype(np.uint8)*255,cv2.MORPH_OPEN,np.ones((2,2),np.uint8))>0
gr[hz]=np.where(skin[hz],0,255); mask[hz&skin]=cv2.GC_FGD; mask[hz&~skin&(np.arange(H)[:,None]<718-oy)]=cv2.GC_BGD
sure=mask==cv2.GC_FGD
mask[(gr>0)&~sure]=cv2.GC_BGD
b=np.zeros((1,65));f=np.zeros((1,65))
cv2.grabCut(im,mask,None,b,f,8,cv2.GC_INIT_WITH_MASK)
a=np.where((mask==1)|(mask==3),255,0).astype(np.uint8)
n,l,s,_=cv2.connectedComponentsWithStats(a); k=1+np.argmax(s[1:,4]); a=np.where(l==k,255,0).astype(np.uint8)
a[(gr>0)&~hz]=0
keep=a.copy(); a=cv2.morphologyEx(a,cv2.MORPH_OPEN,np.ones((3,3),np.uint8)); a[hz]=keep[hz]; c5=cv2.morphologyEx(a,cv2.MORPH_CLOSE,np.ones((5,5),np.uint8)); a=np.where(hz,a,c5).astype(np.uint8)
n,l,s2,_=cv2.connectedComponentsWithStats(a); k=1+np.argmax(s2[1:,4]); a=np.where(l==k,255,0).astype(np.uint8)
inv=255-a; n,l,s2,_=cv2.connectedComponentsWithStats(inv)
for i in range(1,n):
    if s2[i,4]<60: a[l==i]=255
a=cv2.GaussianBlur(cv2.resize(a,None,fx=2,fy=2,interpolation=cv2.INTER_CUBIC),(0,0),1.6); a=np.clip((a.astype(np.float32)-110)*3.2,0,255).astype(np.uint8)
bord=cv2.dilate(a,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(27,27)))
ys,xs=np.where(bord>0); print('bbox full px',xs.min()/2,ys.min()/2,xs.max()/2,ys.max()/2)
X0,Y0,X1,Y1=[int(v) for v in (np.floor(xs.min()/2)-2,np.floor(ys.min()/2)-2,np.ceil(xs.max()/2)+3,np.ceil(ys.max()/2)+3)]
print('crop',X0,Y0,X1-X0,Y1-Y0)
def save(arr,n):
    c=arr[Y0*2:Y1*2,X0*2:X1*2]; z=Image.new('RGBA',(c.shape[1],c.shape[0]),(255,250,240,0)); z.putalpha(Image.fromarray(c)); z.save(n,quality=80,method=6)
save(a,OUT/'chahya-potong.webp'); save(cv2.GaussianBlur(bord,(0,0),1.5),OUT/'chahya-tepi.webp')
