"""The gang: five batteries bringing the cable over from Trevor to a flat one. Two moments of it:
  python scene.py banner out.exr [percent] [samples]   the LinkedIn banner, 3168x792: the plug is nearly in
  python scene.py card out.exr [percent] [samples]     the site's link preview, 2400x1260: it is in, and he is up
At y=0, world x and z are picture coordinates: x is 0 in the middle, z is 0 at the waterline."""
import bpy, math, os, sys
from mathutils import Vector
scene=sys.argv[1]; out=os.path.abspath(sys.argv[2]); pct=float(sys.argv[3]) if len(sys.argv)>3 else 40; spp=int(sys.argv[4]) if len(sys.argv)>4 else 48
bpy.ops.wm.read_factory_settings(use_empty=True)
S=bpy.context.scene; C=S.collection
D,H=44,1.55                                          # camera distance, and its height: the horizon is level with it
WIDE,LOW,PIXELS=(24,-1.2,(3168,792)) if scene=='banner' else (16,-1.3,(2400,1260))      # units across, z at the bottom edge

# ---------- materials ----------
def rgb(h):
    c=[int(h[i:i+2],16)/255 for i in (1,3,5)]
    return tuple(((v+.055)/1.055)**2.4 if v>.04045 else v/12.92 for v in c)+(1,)
INDIGO,GREEN,CANVAS=rgb('#6366f1'),rgb('#34d399'),rgb('#0b1120')
def mat(color,rough=.4,metal=0,coat=0,coatrough=.08,emit=0,ior=1.5,spec=.5,smudge=.25):
    """A polished surface whose polish is never quite even."""
    m=bpy.data.materials.new('m'); m.use_nodes=True; n=m.node_tree; b=n.nodes['Principled BSDF']; L=n.links.new
    color=rgb(color) if isinstance(color,str) else (*color[:3],1)
    for k,v in {'Base Color':color,'Metallic':metal,'Coat Weight':coat,'Coat Roughness':coatrough,'IOR':ior,'Specular IOR Level':spec,'Emission Color':color,'Emission Strength':emit}.items(): b.inputs[k].default_value=v
    t=n.nodes.new('ShaderNodeTexCoord'); z=n.nodes.new('ShaderNodeTexNoise'); z.inputs['Scale'].default_value=2.2; z.inputs['Detail'].default_value=6
    r=n.nodes.new('ShaderNodeMapRange'); r.inputs['From Min'].default_value=.3; r.inputs['From Max'].default_value=.7
    r.inputs['To Min'].default_value=rough*(1-smudge); r.inputs['To Max'].default_value=rough*(1+smudge)
    L(t.outputs['Object'],z.inputs['Vector']); L(z.outputs[0],r.inputs[0]); L(r.outputs[0],b.inputs['Roughness'])
    return m
def light(color,strength):
    m=bpy.data.materials.new('e'); m.use_nodes=True; n=m.node_tree; n.nodes.clear()
    e=n.nodes.new('ShaderNodeEmission'); e.inputs[0].default_value=color; e.inputs[1].default_value=strength
    n.links.new(e.outputs[0],n.nodes.new('ShaderNodeOutputMaterial').inputs[0]); return m
CERAMIC=mat('#c9d1de',.34,coat=1,coatrough=.05)
STEEL=mat((.72,.75,.8),.22,metal=1)
VISOR=mat('#04060c',.09,coat=.6,coatrough=.04,spec=.3)
RUBBER=mat('#10131c',.5)
HAND=mat('#f4f6fb',.4,coat=1)
FACE=light(rgb('#5df0b8'),1.7); BAND=light(GREEN,1.25); PRINT=mat('#f4f6fb',.4,coat=1)
paint=lambda c:mat(c,.36,coat=1,coatrough=.1)
NAVY=paint('#141a33')
SKINS={'indigo':(paint('#4b4fe0'),NAVY,BAND,PRINT),'white':(paint('#e8ecf4'),paint('#3b3fd0'),BAND,paint('#3b3fd0')),'night':(paint('#171d3a'),paint('#0a0e1e'),BAND,PRINT),
  'mint':(paint('#2fd198'),paint('#e8ecf4'),NAVY,NAVY),'amber':(paint('#f0a318'),NAVY,light(rgb('#fff0c2'),.9),PRINT),'coral':(paint('#f0566b'),NAVY,light(rgb('#ffd5db'),.9),PRINT)}

# ---------- shapes ----------
def group(at=(0,0,0),rot=(0,0,0),parent=None):
    e=bpy.data.objects.new('g',None); C.objects.link(e); e.location=at; e.rotation_euler=[math.radians(a) for a in rot]; e.parent=parent; return e
def mesh(vs,fs,m,parent=None):
    d=bpy.data.meshes.new('m'); d.from_pydata(vs,[],fs); d.update(); d.polygons.foreach_set('use_smooth',[True]*len(d.polygons))
    o=bpy.data.objects.new('m',d); C.objects.link(o); d.materials.append(m); o.parent=parent; return o
def lathe(prof,m,parent,n=128):
    k=len(prof); vs=[(r*math.cos(2*math.pi*i/n),r*math.sin(2*math.pi*i/n),z) for i in range(n) for r,z in prof]
    return mesh(vs,[(i*k+j,((i+1)%n)*k+j,((i+1)%n)*k+j+1,i*k+j+1) for i in range(n) for j in range(k-1)],m,parent)
def ring(r,z0,z1,b,n=6):
    """Side of a cylinder with rounded edges, as a profile."""
    q=[math.pi/2*i/n for i in range(n+1)]
    return [(0,z0)]+[(r-b+b*math.sin(a),z0+b-b*math.cos(a)) for a in q]+[(r-b+b*math.cos(a),z1-b+b*math.sin(a)) for a in q]+[(0,z1)]
FLAT=False      # True while drawing on a flat front, where r is how far in front of the middle it is
def on(x,z,rr,r):
    return (x,-rr,z) if FLAT else (rr*math.sin(x/r),-rr*math.cos(x/r),z)
def decal(outline,r,m,parent,rings=12,lip=0):
    """A star-shaped outline (across, up) wrapped on a cylinder of radius r, facing -y."""
    cx=sum(p[0] for p in outline)/len(outline); cz=sum(p[1] for p in outline)/len(outline); n=len(outline); vs=[]
    for k in range(rings+1):
        t=k/rings; vs+=[on(cx+(x-cx)*t,cz+(z-cz)*t,r,r) for x,z in outline]
    if lip: vs+=[on(cx+(x-cx)*1.02,cz+(z-cz)*1.02,r-lip,r) for x,z in outline]
    R=rings+(1 if lip else 0)
    return mesh(vs,[(k*n+i,k*n+(i+1)%n,(k+1)*n+(i+1)%n,(k+1)*n+i) for k in range(R) for i in range(n)],m,parent)
def squircle(cx,cz,w,h,p=4,n=72):
    f=lambda c:math.copysign(abs(c)**(2/p),c)
    return [(cx+w/2*f(math.cos(2*math.pi*i/n)),cz+h/2*f(math.sin(2*math.pi*i/n))) for i in range(n)]
def stroke(pts,w,r,m,parent):
    """A line with round ends, wrapped on the cylinder."""
    vs,fs=[],[]
    for i,(x,z) in enumerate(pts):
        a=pts[max(i-1,0)]; b=pts[min(i+1,len(pts)-1)]; l=math.dist(a,b); nx,nz=-(b[1]-a[1])/l,(b[0]-a[0])/l
        for s in (-1,1): u=x+nx*w/2*s; v=z+nz*w/2*s; vs.append(on(u,v,r,r))
        if i: fs.append((2*i-2,2*i,2*i+1,2*i-1))
    mesh(vs,fs,m,parent)
    for x,z in (pts[0],pts[-1]): decal(squircle(x,z,w,w,2,24),r+.0005,m,parent,2)
def tube(pts,r,m,parent):
    c=bpy.data.curves.new('t','CURVE'); c.dimensions='3D'; c.bevel_depth=r; c.bevel_resolution=8; c.use_fill_caps=True
    s=c.splines.new('NURBS'); s.points.add(len(pts)-1); s.order_u=min(4,len(pts)); s.use_endpoint_u=True; s.resolution_u=16
    for p,q in zip(s.points,pts): p.co=(*q,1)
    o=bpy.data.objects.new('t',c); C.objects.link(o); c.materials.append(m); o.parent=parent
def ball(at,r,m,parent):
    o=lathe([(r*math.sin(math.pi*i/24),-r*math.cos(math.pi*i/24)) for i in range(25)],m,parent,48); o.location=at
def slab(outline,depth,m,parent,b=.07):
    """A flat outline (x,z) cut thick, its front at y=0, every edge rounded."""
    c=bpy.data.curves.new('s','CURVE'); c.dimensions='2D'; c.fill_mode='BOTH'; c.extrude=depth/2-b; c.bevel_depth=b; c.bevel_resolution=8; c.offset=-b
    s=c.splines.new('POLY'); s.points.add(len(outline)-1); s.use_cyclic_u=True
    for p,(x,z) in zip(s.points,outline): p.co=(x,z,0,1)
    o=bpy.data.objects.new('s',c); C.objects.link(o); c.materials.append(m); o.rotation_euler=(math.pi/2,0,0); o.location=(0,depth/2,0); o.parent=parent; return o

def rect(cx,cz,w,h,n=14):
    a=[(-1+2*i/n,-1) for i in range(n)]+[(1,-1+2*i/n) for i in range(n)]+[(1-2*i/n,1) for i in range(n)]+[(-1,1-2*i/n) for i in range(n)]
    return [(cx+x*w/2,cz+z*h/2) for x,z in a]

def rounded(w,h,r,cz=0,n=12):
    return [(sx*(w/2-r)+r*math.cos(a),cz+sz*(h/2-r)+r*math.sin(a)) for sx,sz,q in ((1,1,0),(-1,1,1),(-1,-1,2),(1,-1,3)) for a in [math.pi/2*(q+i/n) for i in range(n+1)]]

# ---------- the agents: each one a real kind of battery ----------
def face(g,R,s,h,fz,mood,look,visor,color,wide=1.62,tall=.285):
    """A dark screen let into the front at R, with two eyes and a mouth. s sets the size of the features."""
    decal(squircle(0,fz,s*wide,h*tall,5),R+.022,visor,g,16,lip=.05); e=R+.027; ex,ez=look[0]*s,fz+h*.022+look[1]*h
    arc=lambda cx,cz,w,d:[(cx+w*(i/12-.5),cz+d*(1-(i/6-1)**2)) for i in range(13)]; F=color
    for k in (-1,1):
        x=ex+k*s*.36
        if mood=='wink' and k==1: stroke(arc(x,ez-.01,s*.34,s*.12),s*.1,e,F,g)
        elif mood=='effort': stroke([(x-k*s*.0+k*s*.13,ez+s*.14),(x-k*s*.12,ez),(x+k*s*.13,ez-s*.14)],s*.1,e,F,g); decal(squircle(x-k*s*.12,ez,s*.1,s*.1,2,20),e+.001,F,g,2)
        elif mood=='asleep': stroke(arc(x,ez,s*.34,-s*.1),s*.09,e,F,g)
        elif mood=='joy': stroke(arc(x,ez-.03,s*.36,s*.2),s*.11,e,F,g)
        else: decal(squircle(x,ez,s*.22,s*(.34 if mood=='wow' else .4),3.2),e,F,g,4)
    mz=fz-h*.07+look[1]*h
    if mood=='wow': decal(squircle(ex,mz,s*.18,s*.2,2),e,F,g,3)
    elif mood=='effort': stroke([(ex+s*.2*(i/12-.5)*2,mz+s*.035*math.sin(i/12*math.pi*3)) for i in range(13)],s*.085,e,F,g)
    elif mood=='asleep': stroke(arc(ex,mz,s*.16,.0001),s*.08,e,F,g)
    else: stroke(arc(ex,mz,s*(.5 if mood=='joy' else .42),-s*(.2 if mood=='joy' else .14)),s*.085,e,F,g)
def limbs(g,h,w,arms,legs,up=.42,thick=1,hip=.03):
    """arms and legs: for each side, where the hand is from the shoulder, or the foot from the hip, in heights."""
    g['hands']=[]; t=h*.018*thick
    bpy.context.view_layer.update(); back=g.matrix_world.inverted()
    for side,to in sorted((arms or {}).items()):
        a=(side*w*.97,-.02,h*up); ox,oy,oz=to if len(to)==3 else (back@Vector(to[1:])-Vector(a))/h; b=(a[0]+ox*h,a[1]+oy*h,a[2]+oz*h); mid=(a[0]+side*h*.11,a[1]+oy*h*.5,a[2]+min(oz,0)*h*.3-h*.03)
        tube([a,mid,((mid[0]+b[0])/2+side*h*.02,(mid[1]+b[1])/2,(mid[2]+b[2])/2),b],t,RUBBER,g); ball(b,h*.042*thick,HAND,g); g['hands']=list(g['hands'])+list(b)
    for side,(ox,oy,oz) in (legs or {}).items():
        a=(side*w*.45,0,h*hip); b=(a[0]+ox*h,oy*h,a[2]+(oz-.03)*h); k=((a[0]+b[0])/2+side*h*.02-ox*h*.15,-h*.03,(a[2]+b[2])/2)
        tube([a,k,b],t*1.15,RUBBER,g); f=lathe([(math.sin(math.pi*i/24),max(-math.cos(math.pi*i/24),-.55)) for i in range(25)],HAND,g,40); f.scale=(h*.062*thick,h*.085*thick,h*.05*thick); f.location=(b[0],b[1]-h*.02,b[2]+h*.028*thick)
def agent(at,h,turn=0,tilt=(0,0),mood='happy',look=(0,0),arms=None,parent=None,visor=VISOR,skin='indigo',ratio=.235,glow=None,legs=None):
    """A round cell h tall: AA at ratio .235, AAA at .18, D at .33. turn: which way it faces, in degrees (+ is to the right)."""
    JACKET,BASE,BAND,PRINT=SKINS[skin]; g=group(at,(tilt[0],tilt[1],turn),parent); r=h*ratio; top=h*.9
    lathe(ring(r*.955,0,h*.1,.03),STEEL,g)                                    # the flat end
    lathe(ring(r,h*.035,h*.27,.035),BASE,g)                                  # the printed sleeve, in two colours
    lathe(ring(r*1.002,h*.262,h*.283,.008),BAND,g)
    lathe(ring(r,h*.275,top-h*.02,.045),JACKET,g)
    # the crimped shoulder, the seal, and the button on top
    lathe([(0,top-.05),(r*.95,top-.05),(r*.955,top-.02),(r*.94,top+.012),(r*.9,top+.022),(r*.86,top+.01),(r*.83,top-.015),(0,top-.015)],STEEL,g)
    lathe(ring(r*.7,top-.03,top+.012,.01),RUBBER,g); n=min(r,h*.25)
    lathe([(0,top),(n*.4,top),(n*.37,top+.02),(n*.345,top+.05),(n*.34,h-.05),(n*.32,h-.015),(n*.28,h),(0,h+.004)],STEEL,g)
    face(g,r,r,h,h*.645,mood,look,visor,glow or FACE); pz=h*.395
    for w,l in ((.15,.48),(.48,.15)): decal(rect(0,pz,r*w,r*l),r+.004+.004*(w>l),PRINT,g,6)
    limbs(g,h,r,arms,legs); return g
def box(w,d,z0,z1,b,m,parent):
    o=slab([(x,z) for x,z in rounded(w,z1-z0,b,(z0+z1)/2)],d,m,parent,min(b,.06)); return o
def nine(at,h,turn=0,tilt=(0,0),mood='happy',look=(0,0),arms=None,legs=None,parent=None,skin='amber',visor=VISOR):
    """A 9-volt: a box, with its two terminals for ears."""
    global FLAT
    JACKET,BASE,BAND,PRINT=SKINS[skin]; g=group(at,(tilt[0],tilt[1],turn),parent); w,d=h*.6,h*.38; top=h*.87
    box(w*.97,d*.97,0,h*.1,.05,STEEL,g); box(w,d,h*.035,h*.25,.05,BASE,g); box(w*1.004,d*1.01,h*.243,h*.264,.008,BAND,g); box(w,d,h*.258,top-h*.015,.05,JACKET,g); box(w*.97,d*.97,top-h*.05,top+.01,.03,STEEL,g)
    a=lathe([(0,0),(h*.062,0),(h*.058,.02),(h*.055,h*.07),(h*.068,h*.085),(h*.068,h*.1),(h*.058,h*.112),(0,h*.112)],STEEL,g,64); a.location=(-w*.25,0,top)
    b=lathe([(0,0),(h*.07,0),(h*.072,.02),(h*.085,h*.09),(h*.092,h*.112),(h*.08,h*.112),(h*.066,h*.05),(0,h*.05)],STEEL,g,6); b.location=(w*.25,0,top); b.data.polygons.foreach_set('use_smooth',[False]*len(b.data.polygons))
    FLAT=True; R=d/2; face(g,R,w*.56,h,h*.61,mood,look,visor,FACE,1.5,.3); pz=h*.355; s=h*.105
    for cx,bars in ((-w*.25,((1,.3),)),(w*.25,((.3,1),(1,.3)))):
        for a,c in bars: decal(rect(cx,pz,s*a,s*c),R+.004+.004*(a>c),PRINT,g,4)
    FLAT=False; limbs(g,h,w/2,arms,legs); return g
def coin(at,R,turn=0,roll=0,mood='joy',look=(0,0),arms=None,legs=None,parent=None,skin='mint'):
    """A coin cell, standing on its edge. at is where it touches the ground."""
    global FLAT
    JACKET,BASE,BAND,PRINT=SKINS[skin]; g=group((at[0],at[1],at[2]+R),(0,roll,turn),parent); t=R*.42
    def disc(r,y0,y1,b,m): o=lathe(ring(r,y0,y1,b),m,g); o.rotation_euler=(math.pi/2,0,0); return o
    disc(R,-t/2,t*.3,.035,STEEL); disc(R*.93,t*.3,t/2,.03,JACKET); disc(R*.8,t/2-.01,t/2+.012,.01,STEEL)
    o=lathe([(R*.985,-.03),(R*1.006,-.03),(R*1.006,.03),(R*.985,.03)],BAND,g); o.rotation_euler=(math.pi/2,0,0)
    FLAT=True; face(g,t/2+.012,R*.72,R*2,R*.02,mood,look,VISOR,FACE,1.62,.43); FLAT=False
    limbs(g,R*2,R,arms,legs,up=-.02,thick=1.1,hip=-.42); return g

# ---------- the mark: the site's T and its cursor ----------
GLASS=mat('#14a874',.12,coat=1,coatrough=.03,emit=.42)
# lit from inside: strongest low in the middle, and deeper toward the edges, as thick glass is
n=GLASS.node_tree; q=n.nodes['Principled BSDF']; tc=n.nodes.new('ShaderNodeTexCoord'); mp=n.nodes.new('ShaderNodeMapping'); gr=n.nodes.new('ShaderNodeTexGradient'); gr.gradient_type='SPHERICAL'; mr=n.nodes.new('ShaderNodeMapRange')
mp.inputs['Location'].default_value=(-.5*1.35,-.3*1.15,0); mp.inputs['Scale'].default_value=(1.35,1.15,0); mr.inputs['To Min'].default_value=.1; mr.inputs['To Max'].default_value=1.15
n.links.new(tc.outputs['Generated'],mp.inputs[0]); n.links.new(mp.outputs[0],gr.inputs[0]); n.links.new(gr.outputs[1],mr.inputs[0]); n.links.new(mr.outputs[0],q.inputs['Emission Strength'])
TEE=((4,11),(4,6),(21,6),(21,11),(15,11),(15,26),(10,26),(10,11)); DOT=((17,26),(28,26),(28,21.7),(17,21.7))
def mark(at,u,depth,turn=0,parent=None,b=.07,tee=None,dot=None):
    g=group(at,(0,0,turn),parent)
    slab([((x-16)*u,(26-z)*u) for x,z in TEE][::-1],depth,tee or CERAMIC,g,b); slab([((x-16)*u,(26-z)*u) for x,z in DOT],depth,dot or GLASS,g,b); return g
def panel(at,to,w,h,power,color=(1,1,1),glossy=True):
    l=bpy.data.lights.new('p','AREA'); l.shape='RECTANGLE'; l.size=w; l.size_y=h; l.energy=power; l.color=color
    o=bpy.data.objects.new('p',l); C.objects.link(o); o.location=at; o.rotation_euler=(Vector(to)-Vector(at)).to_track_quat('-Z','Y').to_euler(); o.visible_glossy=glossy; o.visible_camera=False
def studio(x,key=1000,front=600):
    """Key high left, a tall strip each side for the steel, rims from behind in the two brand colours, a soft fill in front."""
    m=(x,0,2); panel((x-7,-11,9.5),m,7,5,key,(1,.96,.92),False); panel((x+7,-7,4.5),m,1.3,9,420,(.72,.8,1)); panel((x-6.5,-7,3.5),m,.8,8,230,(.85,.9,1))
    panel((x-4,6,5),m,2,8,760,(.5,.52,1),False); panel((x+6,6,5),m,2,8,520,(.35,1,.75),False); panel((x-9,-15,7),m,3.2,7,front,(.93,.96,1),False); panel((x,-2,9),m,8,2,260,(.8,.88,1),False)
def night():
    w=mesh([(-90,-30,0),(90,-30,0),(90,160,0),(-90,160,0)],[(0,1,2,3)],mat((.0012,.0022,.0042),.05,ior=1.5))
    n=w.data.materials[0].node_tree; b=n.nodes['Principled BSDF']; b.inputs['Roughness'].default_value=.05
    for l in list(b.inputs['Roughness'].links): n.links.remove(l)
    geo=n.nodes.new('ShaderNodeNewGeometry'); last=None
    for sc,st in (((.12,.8,1),.8),((.55,2.4,1),.28)):
        mp=n.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=sc; nz=n.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value=1; nz.inputs['Detail'].default_value=3
        bp=n.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=st; bp.inputs['Distance'].default_value=.012
        n.links.new(geo.outputs['Position'],mp.inputs[0]); n.links.new(mp.outputs[0],nz.inputs['Vector']); n.links.new(nz.outputs[0],bp.inputs['Height'])
        if last: n.links.new(last.outputs[0],bp.inputs['Normal'])
        last=bp
    n.links.new(last.outputs[0],b.inputs['Normal'])

        # the sky: the site's navy, with the last of the light along the horizon, indigo to green ----------
    sky=mesh([(-130,150,-5),(130,150,-5),(130,150,80),(-130,150,80)],[(0,1,2,3)],light(CANVAS,1)); n=sky.data.materials[0].node_tree; L=n.links.new
    def node(t,**k):
        q=n.nodes.new('ShaderNode'+t)
        for a,v in k.items(): setattr(q,a,v)
        return q
    geo=node('NewGeometry'); sep=node('SeparateXYZ'); L(geo.outputs['Position'],sep.inputs[0])
    def ramp(src,lo,hi,stops):
        r=node('MapRange'); r.inputs[1].default_value=lo; r.inputs[2].default_value=hi; L(src,r.inputs[0]); q=node('ValToRGB'); q.color_ramp.interpolation='EASE'
        for i,(p,c) in enumerate(stops):
            e=q.color_ramp.elements[i] if i<2 else q.color_ramp.elements.new(p); e.position=p; e.color=c
        L(r.outputs[0],q.inputs[0]); return q.outputs[0]
    g1=lambda v:(v,v,v,1)
    hue=ramp(sep.outputs[0],-53,53,[(0,INDIGO),(1,GREEN),(.55,rgb('#3f7fe0'))])
    up=ramp(sep.outputs[2],H,H+13,[(0,g1(.06)),(1,g1(0)),(.14,g1(.03)),(.42,g1(.008))])
    mul=node('MixRGB',blend_type='MULTIPLY'); mul.inputs[0].default_value=1; L(hue,mul.inputs[1]); L(up,mul.inputs[2])
    add=node('MixRGB',blend_type='ADD'); add.inputs[0].default_value=1; L(mul.outputs[0],add.inputs[1]); add.inputs[2].default_value=tuple(v*.62 for v in CANVAS[:3])+(1,)
    L(add.outputs[0],[q for q in n.nodes if q.type=='EMISSION'][0].inputs[0])




def cord(pts,r,m,n=14):
    """A cable through every point (Catmull-Rom), so that a loop stays where it is put."""
    P=[Vector(p) for p in pts]; P=[2*P[0]-P[1]]+P+[2*P[-1]-P[-2]]; c=[]
    for a,b,d,e in zip(P,P[1:],P[2:],P[3:]):
        c+=[.5*((2*b)+(d-a)*t+(2*a-5*b+4*d-e)*t*t+(3*b-a-3*d+e)*t**3) for t in [k/n for k in range(n)]]
    u=bpy.data.curves.new('cord','CURVE'); u.dimensions='3D'; u.bevel_depth=r; u.bevel_resolution=10; u.use_fill_caps=True
    q=u.splines.new('POLY'); q.points.add(len(c)); q.use_smooth=True
    for p,v in zip(q.points,c+[P[-2]]): p.co=(*v,1)
    o=bpy.data.objects.new('cord',u); C.objects.link(o); u.materials.append(m); return o
def live(x0,x1,strength):
    """The cable's own white, with the charge still bright in it near x0 and gone by x1."""
    m=mat('#dfe5ef',.4,coat=1); n=m.node_tree; b=n.nodes['Principled BSDF']; q=lambda t:n.nodes.new('ShaderNode'+t)
    g,p,k=q('NewGeometry'),q('SeparateXYZ'),q('MapRange'); k.interpolation_type='SMOOTHSTEP'
    k.inputs['From Min'].default_value=x0; k.inputs['From Max'].default_value=x1; k.inputs['To Min'].default_value=strength; k.inputs['To Max'].default_value=0
    b.inputs['Emission Color'].default_value=GREEN; n.links.new(g.outputs['Position'],p.inputs[0]); n.links.new(p.outputs[0],k.inputs[0]); n.links.new(k.outputs[0],b.inputs['Emission Strength']); return m

# LinkedIn shows the banner at 4:1 and the photo at a fixed 152 px, 28 px in from the left, so the photo covers more of a
# small banner than of a big one. Measured January 1, 2027, on banners 375 to 792 px wide. PLUG is behind it in all of them.
PLUG=-8.85

def boot(x,z,r,l,y=0,turn=0,m=None): o=lathe(ring(r,0,l,min(.04,r*.4)),m or RUBBER,None); o.location=(x,y,z); o.rotation_euler=(0,math.radians(90),math.radians(turn))
def source(x0=PLUG,u=.075):
    """Where the cable starts: in the cursor of the mark. On the banner the photo covers it."""
    k=u/.075; mark((x0,0,0),u,.42*k,0,None,.022*k); x,z=x0+12*u,2.15*u+.02; boot(x-.02,z,.125*k,.36*k)
    panel((x0+.2,-3.2,2.6),(x0,0,.5),1.6,1.6,60*k,(.95,.97,1),False); panel((-1,-10,7),(-1,0,.4),14,3,700,(.9,.95,1),False); return [(x+.3*k,0,z),(x+.9*k,0,.1)]
def hoop(x,R,y=0,lean=.3):
    return [(x+R*1.05*math.sin(a),y+lean*(a/math.pi-1),.08+R-R*math.cos(a)) for a in [2*math.pi*k/14 for k in range(15)]]
WIRE=.07




def sleeper(x0,lit,awake=False,k=1):
    """The big one, on a charger, with a socket in its side. Gives where a plug would go."""
    g=group((x0,.1,0),(0,0,0)); g.scale=(k,k,k); slab(rounded(2.9,.75,.26,.375),2.1,CERAMIC,g,.13); o=lathe(ring(1.06,.7,.77,.03),RUBBER,g)
    for i in range(4): slab([((i-1.5)*.24+a,b) for a,b in rounded(.16,.16,.07,.36)],.04,(light(GREEN,1.7) if awake else light(rgb('#ff8a3d'),1.7)) if i<lit else mat('#8f99ab',.5),g,.01).location.y=-1.05
    agent((0,0,.62),3.35,turn=-5 if awake else 6,tilt=(0,-2 if awake else 3),mood='joy' if awake else 'asleep',look=(-.08,0) if awake else (0,-.012),parent=g,skin='night',ratio=.3,glow=light(rgb('#5df0b8'),2.1 if awake else .5),
        arms={1:(.1,-.05,.28)} if awake else {1:(.05,-.05,-.19)})
    z=1.95*k; X=x0-1.0*k
    for r0,l,m in ((.27,.1,STEEL),(.2,.12,RUBBER)): o=lathe(ring(r0*k,0,l,.02),m,None); o.location=(X+.06,-.05,z); o.rotation_euler=(0,math.radians(-90),0)
    return X-.06,-.05,z
def plug(x,y,z,tip=True):
    """Its back at x, facing right. About .68 long."""
    boot(x,z,.1,.14,y,0,HAND); boot(x+.1,z,.175,.36,y,0,HAND); boot(x+.3,z,.18,.05,y,0,BAND)
    for d in (-.075,.075): boot(x+.44,z+d,.034,.24,y,0,STEEL)
def snore(x,z):
    for i,(dx,dz,k) in enumerate(((0,0,.115),(-.36,.3,.15),(-.82,.62,.195))):
        o=slab([(a*k,b*k) for a,b in ((-.95,1),(.95,1),(.95,.55),(-.3,-.55),(.95,-.55),(.95,-1),(-.95,-1),(-.95,-.55),(.3,.55),(-.95,.55))][::-1],.05,light(rgb('#5df0b8'),.75-.12*i),None,.006)
        o.location=(x+dx,-.4,z+dz); o.rotation_euler=(math.pi/2,math.radians((-8,7,-10)[i]),0)
AT=lambda x,y,z:('at',x,y,z)
def banner():
    """Nearly there. One strains, one rides, one trips, one has the plug an inch from the socket."""
    p=source(); sx,sy,sz=sleeper(9.85,1); snore(8.95,3.72)
    agent((-4.0,-.9,.16),1.3,turn=10,tilt=(0,15),mood='effort',skin='white',ratio=.2,arms={-1:AT(-4.35,-1.0,.62),1:AT(-3.1,-1.0,.8)},legs={-1:(-.02,0,-.13),1:(.24,0,-.04)})
    coin((0,-.95,.62),.5,turn=-6,roll=-13,mood='joy',skin='mint',arms={-1:(-.16,-.05,.3),1:(.13,-.05,.34)},legs={-1:(-.16,-.16,-.06),1:(.16,-.16,-.02)})
    agent((2.0,-1.0,.2),1.62,turn=-4,tilt=(0,3),mood='wink',skin='coral',ratio=.33,arms={-1:AT(1.3,-1.0,1.86),1:AT(2.78,-1.0,1.92)},legs={-1:(-.08,0,-.12),1:(.13,.02,-.1)})
    nine((3.95,-1.35,.5),2.1,turn=8,tilt=(0,27),mood='wow',look=(.1,.01),skin='amber',arms={-1:AT(3.72,-1.2,1.72),1:(.2,-.08,.16)},legs={-1:(-.24,.02,.0),1:(.05,0,-.16)})
    agent((6.45,-1.0,.42),2.5,turn=16,tilt=(0,11),mood='joy',look=(.12,0),skin='indigo',arms={-1:AT(5.85,-1.1,1.3),1:AT(7.62,-.5,sz)},legs={-1:(-.17,0,-.13),1:(.14,0,-.1)})
    cord(p+[(-5.9,-.6,.1),(-5.1,-.95,.4),(-4.35,-.98,.62),(-3.7,-.6,.7),(-3.1,-.98,.8),(-2.2,-.95,.5),(-1.2,-.95,.4),(0,-.95,.55),(.7,-1,1.05),(1.3,-.98,1.87),(2.05,-.9,1.97),(2.78,-.98,1.93),(3.3,-1.1,1.6),(3.72,-1.17,1.72),(4.3,-.3,1.5),(5.2,-.3,1.05),(5.85,-1.07,1.3),(6.0,-.1,1.55),(6.8,-.1,1.8),(7.62,-.48,sz),(7.8,-.3,sz)],WIRE,live(-8,2,.9))
    plug(7.75,-.2,sz); night(); studio(8.5)

def card():
    """Plugged in. The charge is in the whole cable, and so is the party."""
    p=source(-6.45,.1); k=1.42; sx,sy,sz=sleeper(5.78,4,True,k)
    agent((-4.3,-.9,.42),1.55,turn=6,tilt=(0,-8),mood='joy',skin='white',ratio=.2,arms={-1:(-.2,-.05,.26),1:(.2,-.05,.3)},legs={-1:(-.14,0,-.08),1:(.12,0,-.14)})
    coin((-2.62,-.95,.14),.66,turn=-6,roll=17,mood='joy',skin='mint',arms={-1:(-.14,-.05,.22),1:(.14,-.05,.28)})
    agent((-.95,-1.0,.24),1.8,turn=-4,tilt=(0,-5),mood='joy',skin='coral',ratio=.33,arms={-1:(-.1,-.05,.2),1:(.1,-.05,.22)},legs={-1:(-.08,0,-.12),1:(.15,.02,-.08)})
    nine((.78,-1.3,.68),1.75,turn=8,tilt=(0,11),mood='joy',skin='amber',arms={-1:(-.12,-.05,.26),1:(.14,-.05,.28)},legs={-1:(-.16,0,-.06),1:(.12,0,-.14)})
    agent((2.42,-1.0,.33),2.85,turn=12,tilt=(0,2),mood='wink',look=(.06,0),skin='indigo',arms={-1:(-.07,-.05,.3),1:AT(3.42,-.3,sz-.1)},legs={-1:(-.1,0,-.11),1:(.1,0,-.11)})
    cord(p+[(-4.4,-.1,.08),(-3.3,-.6,.08),(-2.62,-.95,.08),(-1.6,-.3,.08),(-.6,.3,.08),(.5,.5,.08),(1.5,.5,.25),(2.4,.45,1.5),(2.95,.15,sz-.22),(3.42,-.06,sz-.04),(3.75,sy,sz)],.085,live(5,30,1.15)); plug(sx-.56,sy,sz); night(); studio(4.6)
    panel((3.0,-6,5),(5.78,0,3),3,4,300,(.5,1,.8),False)

AMBIENT=(.006,.009,.018,1)
{'banner':banner,'card':card}[scene]()
w=bpy.data.worlds.new('w'); S.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=AMBIENT

cam=bpy.data.cameras.new('c'); co=bpy.data.objects.new('c',cam); C.objects.link(co); S.camera=co; cam.clip_end=500
co.location=(0,-D,H); co.rotation_euler=(math.pi/2,0,0); cam.sensor_width=36; cam.lens=36*D/WIDE; cam.shift_y=(LOW+WIDE*PIXELS[1]/PIXELS[0]/2-H)/WIDE
S.render.engine='CYCLES'; cy=S.cycles; cy.samples=spp; cy.use_denoising=True; cy.denoiser='OPENIMAGEDENOISE'; cy.denoising_input_passes='RGB_ALBEDO_NORMAL'; cy.sample_clamp_indirect=5; cy.max_bounces=8; cy.transparent_max_bounces=24
pr=bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type='METAL'; pr.get_devices()
for d in pr.devices: d.use=d.type=='METAL'
cy.device='GPU'
S.render.resolution_x,S.render.resolution_y,S.render.resolution_percentage=*PIXELS,int(pct)
S.view_settings.view_transform='Raw'; S.render.image_settings.file_format='OPEN_EXR'; S.render.image_settings.color_depth='16'; S.render.filepath=out
bpy.ops.render.render(write_still=True)
