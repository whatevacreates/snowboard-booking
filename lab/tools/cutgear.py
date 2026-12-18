import cv2, numpy as np, sys
src, outdir = sys.argv[1], sys.argv[2]
im=cv2.imread(src)[:,:,:3]
spots=[(293,290,31),(592,290,31),(293,533,31),(582,538,31),(872,645,31),(304,761,31),(596,813,31),(653,987,38),(318,1087,48),(653,1144,31)]
mask=np.zeros(im.shape[:2],np.uint8)
for (x,y,r) in spots: cv2.circle(mask,(x,y),r,255,-1)
inp=cv2.inpaint(im,mask,9,cv2.INPAINT_TELEA).astype(np.float32)
B,G,R=inp[:,:,0],inp[:,:,1],inp[:,:,2]
s=(B-np.maximum(G,R))/(B+1)
a8=(np.clip((0.48-s)/0.2,0,1)*255).astype(np.uint8)
# fill small enclosed holes (blue reflections on black plastic)
inv=(a8<128).astype(np.uint8)
n,lab,st,_=cv2.connectedComponentsWithStats(inv,connectivity=4)
H,W=a8.shape
for i in range(1,n):
    x,y,w,h,ar=st[i]
    if ar<900 and x>0 and y>0 and x+w<W and y+h<H:
        m=lab==i
        if s[m].mean()<0.40: a8[m]=255
b,g,r=inp[:,:,0],inp[:,:,1],inp[:,:,2]; mx=np.maximum(g,r)
inp[:,:,0]=np.where(b>mx+4,mx+4,b)
a8=np.maximum(a8, cv2.morphologyEx(a8, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(11,11))))
a8=cv2.GaussianBlur(a8,(3,3),0)
a8[a8<20]=0
n,lab,st,_=cv2.connectedComponentsWithStats((a8>60).astype(np.uint8))
keep=np.zeros_like(a8)
for i in range(1,n):
    if st[i,4]>400: keep[lab==i]=1
keep=cv2.dilate(keep,np.ones((7,7),np.uint8)); a8=a8*keep
ys,xs=np.where(a8>10); y0,y1,x0,x1=ys.min(),ys.max(),xs.min(),xs.max()
rgba=np.dstack([inp.clip(0,255).astype(np.uint8),a8])[y0:y1+1,x0:x1+1]
cv2.imwrite(outdir+'/flatlay.png',rgba)
open(outdir+'/offset.txt','w').write(f'{x0} {y0} {x1-x0+1} {y1-y0+1}')
bg=np.zeros(rgba.shape[:2]+(3,),np.float32); bg[:]=(250,246,242)
al=rgba[:,:,3:4]/255.0
cv2.imwrite(outdir+'/prev.jpg',cv2.resize((rgba[:,:,:3]*al+bg*(1-al)).astype(np.uint8),None,fx=.6,fy=.6))
# a zoom of one edge area
cv2.imwrite(outdir+'/zoom.jpg',(rgba[:,:,:3]*al+bg*(1-al)).astype(np.uint8)[0:420,0:600])
print(x0,y0,x1-x0+1,y1-y0+1)
