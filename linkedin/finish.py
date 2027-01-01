"""Adds the glow, tone and words, and saves the picture.
  python finish.py banner|card in.exr out.jpg|out.png [--guide]   # --guide also saves a copy showing where the profile photo sits"""
import sys,os,bpy,numpy as np
from PIL import Image,ImageDraw,ImageFont,ImageFilter
kind,src,dst=sys.argv[1:4]; im=bpy.data.images.load(os.path.abspath(src)); im.colorspace_settings.name='Non-Color'; W,H=im.size
c=np.array(im.pixels[:],dtype=np.float32).reshape(H,W,4)[::-1,:,:3]
def blur(a,r):
    n=int(r*3)+1; k=np.exp(-.5*(np.arange(-n,n+1)/r)**2); k/=k.sum()
    for ax in(0,1):
        m=a.shape[ax]; N=m+2*n; f=np.fft.rfft(np.pad(a,[(n,n) if q==ax else (0,0) for q in range(3)],'edge'),N*1,axis=ax)
        K=np.fft.rfft(np.roll(np.pad(k,(0,N-len(k))),-n)); f*=K.reshape([-1 if q==ax else 1 for q in range(3)])
        a=np.fft.irfft(f,N,axis=ax).take(range(n,n+m),axis=ax)
    return a
l=c@np.array([.2126,.7152,.0722]); s=np.clip((l-.85)/.5,0,1); s=(s*s*(3-2*s))[...,None]; b=np.minimum(c,6)*s
u=W/(1584 if kind=='banner' else 1200); g=sum(blur(b,r*u) for r in(2.5,6,14,32))
c=c+g*.06
k=.6; o=np.maximum(c-k,0); c=np.minimum(c,k)+(1-k)*o/(o+1-k)
c=np.where(c<=.0031308,c*12.92,1.055*np.maximum(c,1e-6)**(1/2.4)-.055)
c+=(np.random.default_rng(1).random((H,W,1))-.5)*1.6/255
p=Image.fromarray((np.clip(c,0,1)*255+.5).astype('uint8'))
F=os.path.dirname(os.path.abspath(__file__))+'/fonts/'; d=ImageDraw.Draw(p); WHITE,GREEN=(248,250,252),(52,211,153)
def font(name,size,weight): f=ImageFont.truetype(F+name,round(size*u)); f.set_variation_by_axes([weight]); return f
def track(x,y,t,f,fill,sp):
    for ch in range(len(t)): d.text(((x+sp*ch)*u+f.getlength(t[:ch+1])-f.getlength(t[ch]),y*u),t[ch],font=f,fill=fill,anchor='ls')
LINES='Full-stack engineer.','Agents included.'
if kind=='banner':
    for y,t in zip((92,163),LINES): track(478,y,t,font('SpaceGrotesk.ttf',69,700),WHITE,-1.6)
    track(481,212,'trevorleeman.com',font('JetBrainsMono.ttf',27,500),GREEN,0)
else:
    track(68,86,'Trevor Leeman',font('SpaceGrotesk.ttf',36,600),WHITE,-.4)
    for y,t in zip((182,272),LINES): track(64,y,t,font('SpaceGrotesk.ttf',88,700),WHITE,-2)
    track(68,326,'trevorleeman.com',font('JetBrainsMono.ttf',28,500),GREEN,0); p=p.resize((1200,630),Image.LANCZOS)
p.save(dst,**({'quality':95,'subsampling':0,'optimize':True} if dst.endswith('.jpg') else {}))
if '--guide' in sys.argv:
    q=p.convert('RGB'); d=ImageDraw.Draw(q)
    # measured from the profile page on a desktop: circle spans 3.1%-23.2% of the width, from 52% of the height down
    d.ellipse((.031*W,.52*H,.232*W,.52*H+.201*W),fill=(200,200,205),outline=(255,255,255),width=max(2,round(5*u))); root,ext=os.path.splitext(dst); q.save(root+'-guide'+ext)
