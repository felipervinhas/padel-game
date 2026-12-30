# Repinta os uniformes com as cores das duplas e grava texturas leves em ../modelos.
from PIL import Image, ImageFilter
import numpy as np
O='../originais/'; S=2048/480
def load(f): return np.asarray(Image.open(O+f+'.tga').convert('RGB')).astype(np.float32)/255
def blur(a,s): return np.asarray(Image.fromarray((np.clip(a,0,1)*255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(s))).astype(np.float32)/255
def box(*bs):
    m=np.zeros((2048,2048),bool)
    for x0,y0,x1,y1 in bs: m[int(y0*S):int(y1*S),int(x0*S):int(x1*S)]=True
    return m
hx=lambda h: np.array([int(h[i:i+2],16) for i in (1,3,5)],np.float32)/255
def soft(m,s=1.5): return blur(m.astype(np.float32),s)[...,None]
def mix(im,m,col,sh): k=soft(m); return im*(1-k)+np.clip(col*sh[...,None],0,1)*k
def shade(L,m,amt):       # sombra das dobras do tecido, sem a estampa
    med=np.median(L[m]); return 1+(np.clip(L/med,.4,1.6)-1)*amt
def save(im,n,s): Image.fromarray((np.clip(im,0,1)*255).astype(np.uint8)).resize((s,s),Image.LANCZOS).save('../modelos/'+n+'.jpg',quality=86)
WHITE,TEAL,CRIM,PLUM=hx('#f4f4f0'),hx('#12958d'),hx('#cf2f55'),hx('#3b2148')

# Você: regata azul vira branca com laterais turquesa; short branco vira turquesa
im=load('m026_body_color'); L=im.mean(2); hsvblue=(im[...,2]>im[...,0]*1.35)&(im[...,2]>.12)
b=box((150,15,330,410)); body=b&hsvblue; dark=body&(blur(L,3)<.235); light=body&~dark
print('voce',light.sum(),dark.sum(),np.median(L[light]),np.median(L[dark]))
sl=shade(blur(L,1),light,.45); sd=shade(blur(L,1),dark,.45)
im=mix(im,body,WHITE,sl); im=mix(im,dark,TEAL,sd)
sh=box((0,0,146,92),(334,0,480,92)); g=sh&(L>.25)
im=mix(im,sh,TEAL,np.clip(L/np.median(L[g]),.35,1.15)); save(im,'voce_corpo',1024)

def soccer(f,n,shirt,trim,sleeve,shorts):
    im=load(f); L=im.mean(2); red=(im[...,0]>.45)&(im[...,0]>im[...,1]*2.2)&(im[...,2]<.35)
    top=box((125,0,357,300),(153,300,328,445)); white=top&(L>.5)&(np.ptp(im,axis=2)<.12)
    # sombra só das faixas brancas, espalhada para as outras
    w=white.astype(np.float32); num=blur(np.where(white,L,0),24); den=blur(w,24); s0=np.where(den>.04,num/np.maximum(den,.04),np.median(L[white]))
    s=np.clip(s0/np.median(L[white]),.72,1.12)
    out=mix(im,top,shirt,s)
    front=box((168,140,312,445),(168,0,312,150)); arms=top&~box((160,0,320,480))
    dk=np.clip(1+(blur(L,1)/.13-1)*.12,.8,1.25); out=mix(out,arms,sleeve,dk)
    out=mix(out,top&red&~box((195,280,285,328)),trim,np.ones_like(L))
    pants=box((0,0,137,100),(343,0,480,100)); lum=blur(L,1.2)
    out=mix(out,pants,shorts,np.clip(1+(lum/.12-1)*.14,.75,1.08)); out=mix(out,pants&red,trim,np.ones_like(L))
    out=mix(out,box((0,150,125,272),(357,150,480,272))&(L<.3)&(np.ptp(im,axis=2)<.12),shorts,np.ones_like(L)); save(out,n,1024)
soccer('m300_body_color','nico_corpo',WHITE,TEAL,TEAL,TEAL)
soccer('m301_body_color','teo_corpo',CRIM,WHITE,PLUM,PLUM)

im=load('f013_body_color'); L=im.mean(2); sat=np.ptp(im,axis=2)
t=box((160,0,322,392))&(sat<.07)&(L>.12); im2=mix(im,t,CRIM,shade(blur(L,1),t,.75))
p=box((0,248,158,480),(322,248,480,480)); im2=mix(im2,p,PLUM,np.clip(1+(blur(L,1)/np.median(L[p&(L>.03)])-1)*.35,.6,1.4)); save(im2,'lia_corpo',1024)
for f,n in [('m026','voce'),('m300','nico'),('m301','teo'),('f013','lia')]: save(load(f+'_head_color'),n+'_rosto',512)
for f,n in [('m300','nico'),('f013','lia')]:
    a=Image.open(O+f+'_opacity_color.tga').convert('RGBA').resize((512,512),Image.LANCZOS); a.save('../modelos/'+n+'_cabelo.png',optimize=True)
