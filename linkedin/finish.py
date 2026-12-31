"""Adds the glow, tone and words, and saves the banner.
  python finish.py in.exr out.png|out.jpg [--guide]   # --guide also saves a copy showing where the profile photo sits"""
import sys,os,bpy,numpy as np
from PIL import Image,ImageDraw,ImageFont,ImageFilter
src,dst=sys.argv[1:3]; im=bpy.data.images.load(os.path.abspath(src)); im.colorspace_settings.name='Non-Color'; W,H=im.size
c=np.array(im.pixels[:],dtype=np.float32).reshape(H,W,4)[::-1,:,:3]
def blur(a,r):
    n=int(r*3)+1; k=np.exp(-.5*(np.arange(-n,n+1)/r)**2); k/=k.sum()
    for ax in(0,1):
        m=a.shape[ax]; N=m+2*n; f=np.fft.rfft(np.pad(a,[(n,n) if q==ax else (0,0) for q in range(3)],'edge'),N*1,axis=ax)
        K=np.fft.rfft(np.roll(np.pad(k,(0,N-len(k))),-n)); f*=K.reshape([-1 if q==ax else 1 for q in range(3)])
        a=np.fft.irfft(f,N,axis=ax).take(range(n,n+m),axis=ax)
    return a
l=c@np.array([.2126,.7152,.0722]); s=np.clip((l-.5)/.5,0,1); s=(s*s*(3-2*s))[...,None]; b=np.minimum(c,6)*s
u=W/1584; g=sum(blur(b,r*u) for r in(2.5,6,14,32))
c=c+g*.09
k=.6; o=np.maximum(c-k,0); c=np.minimum(c,k)+(1-k)*o/(o+1-k)
c=np.where(c<=.0031308,c*12.92,1.055*np.maximum(c,1e-6)**(1/2.4)-.055)
c+=(np.random.default_rng(1).random((H,W,1))-.5)*1.6/255
p=Image.fromarray((np.clip(c,0,1)*255+.5).astype('uint8'))
F=os.path.dirname(os.path.abspath(__file__))+'/fonts/'
d=ImageDraw.Draw(p); f=ImageFont.truetype(F+'SpaceGrotesk.ttf',round(69*u)); f.set_variation_by_axes([700]); m=ImageFont.truetype(F+'JetBrainsMono.ttf',round(27*u)); m.set_variation_by_axes([500])
x=478*u
def track(x,y,t,f,fill,sp):
    for ch in range(len(t)):
        d.text((x+f.getlength(t[:ch+1])-f.getlength(t[ch])+sp*ch,y),t[ch],font=f,fill=fill,anchor='ls')
track(x,92*u,'From first idea',f,(248,250,252),-1.6*u); track(x,163*u,'to live product.',f,(248,250,252),-1.6*u)
d.text((x+3*u,212*u),'trevorleeman.com',font=m,fill=(52,211,153),anchor='ls')
p.save(dst,**({'quality':95,'subsampling':0,'optimize':True} if dst.endswith('.jpg') else {}))
if '--guide' in sys.argv:
    q=p.convert('RGB'); d=ImageDraw.Draw(q)
    # measured from the profile page on a desktop: circle spans 3.1%-23.2% of the width, from 52% of the height down
    d.ellipse((.031*W,.52*H,.232*W,.52*H+.201*W),fill=(200,200,205),outline=(255,255,255),width=max(2,round(5*u))); root,ext=os.path.splitext(dst); q.save(root+'-guide'+ext)
