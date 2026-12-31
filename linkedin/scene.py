"""LinkedIn banner: a heartbeat that starts behind the profile photo and builds the block heart.
  python scene.py out.exr [percent of 3168x792] [samples]
The picture is 24 x 6 units. At y=0, world x and z are picture coordinates: x -12..12, z LOW..LOW+6."""
import bpy, math, sys, random
import numpy as np
from mathutils import Euler, Vector
out=sys.argv[1]; pct=float(sys.argv[2]); spp=int(sys.argv[3])
random.seed(7)
bpy.ops.wm.read_factory_settings(use_empty=True)
S=bpy.context.scene; C=S.collection
D,H,LOW=40,2.9,-1.15
def lin(h):
    c=[int(h[i:i+2],16)/255 for i in (1,3,5)]
    return np.array([((v+.055)/1.055)**2.4 if v>.04045 else v/12.92 for v in c])
CANVAS=lin('#0b1120'); INDIGO=lin('#6366f1'); GREEN=lin('#34d399'); SLATE=lin('#1b2745')
def ramp(t):
    t=min(1,max(0,t)); return INDIGO*(1-t)+GREEN*t

# ---- one rounded cube, shared by every block
def cube(name,bevel,seg):
    import bmesh
    m=bpy.data.meshes.new(name); b=bmesh.new(); bmesh.ops.create_cube(b,size=1)
    bmesh.ops.bevel(b,geom=b.edges[:],offset=bevel,segments=seg,profile=.5,affect='EDGES')
    b.to_mesh(m); b.free(); m.polygons.foreach_set('use_smooth',[len(p.vertices)!=4 or p.area<.3 for p in m.polygons]); return m
def material(name,rough,coat,fog=False):
    m=bpy.data.materials.new(name); m.use_nodes=True; n=m.node_tree; b=n.nodes['Principled BSDF']
    i=n.nodes.new('ShaderNodeObjectInfo'); L=n.links.new
    L(i.outputs['Color'],b.inputs['Base Color']); L(i.outputs['Color'],b.inputs['Emission Color'])
    k=n.nodes.new('ShaderNodeMath'); k.operation='MULTIPLY'; k.inputs[1].default_value=10; L(i.outputs['Alpha'],k.inputs[0]); L(k.outputs[0],b.inputs['Emission Strength'])
    b.inputs['Coat Weight'].default_value=coat; b.inputs['Coat Roughness'].default_value=.3
    # polish that is never quite even
    t=n.nodes.new('ShaderNodeTexCoord'); z=n.nodes.new('ShaderNodeTexNoise'); z.inputs['Scale'].default_value=1.3; z.inputs['Detail'].default_value=5
    g=n.nodes.new('ShaderNodeNewGeometry'); L(g.outputs['Position'],z.inputs['Vector'])
    r=n.nodes.new('ShaderNodeMapRange'); r.inputs['To Min'].default_value=rough*.65; r.inputs['To Max'].default_value=rough*1.4; L(z.outputs[0],r.inputs[0]); L(r.outputs[0],b.inputs['Roughness'])
    if fog:
        s=n.nodes.new('ShaderNodeSeparateXYZ'); L(g.outputs['Position'],s.inputs[0])
        f=n.nodes.new('ShaderNodeMapRange'); f.interpolation_type='SMOOTHSTEP'; f.inputs['From Min'].default_value=0; f.inputs['From Max'].default_value=17; L(s.outputs[1],f.inputs[0])
        e=n.nodes.new('ShaderNodeEmission'); e.inputs[0].default_value=(*CANVAS,1)
        x=n.nodes.new('ShaderNodeMixShader'); L(f.outputs[0],x.inputs[0]); L(b.outputs[0],x.inputs[1]); L(e.outputs[0],x.inputs[2]); L(x.outputs[0],n.nodes['Material Output'].inputs[0])
    return m
BLOCK=cube('block',.1,3); BLOCK.materials.append(material('paint',.42,.22))
TILE=cube('tile',.0015,1); TILE.materials.append(material('floor',.1,0,fog=True))
def put(mesh,at,size,color,glow=0,rot=None):
    o=bpy.data.objects.new('o',mesh); C.objects.link(o); o.location=at
    o.scale=size if isinstance(size,tuple) else (size,)*3; o.color=(*color,glow/10)
    if rot:o.rotation_euler=rot
    return o

# ---- floor: the site's tiles, polished
P=.86
for i in range(-36,37):
    for j in range(-22,60):
        x,y=i*P,j*P
        if abs(x)>(D+y)*.33+1:continue
        put(TILE,(x,y,-.5+random.uniform(-.01,.01)),(P*.975,P*.975,1),SLATE*.3)

# ---- heart
HX,HZ,HS,PITCH,TURN=7.55,2.06,1.93,.148,math.radians(-16)
def inside(x,y,z):
    u,v,w=x/HS,z/HS,y/HS; b=u*u+2.25*w*w+v*v-1
    return b**3-u*u*v**3-.1125*w*w*v**3<=0
n=18; cells={(i,j,k) for i in range(-n,n+1) for j in range(-n,n+1) for k in range(-n,n+1) if inside(i*PITCH,j*PITCH,k*PITCH)}
low=min(k for _,_,k in cells)
while sum(c[2]==low for c in cells)<4:
    cells={c for c in cells if c[2]!=low}; low+=1
# a tidy point: three wide, then one
cells|={(i,j,low-1) for i in(-1,0,1) for j in(-1,0,1)}|{(0,0,low-2)}
def turn(x,y,z): return Vector((HX+x*math.cos(TURN)-y*math.sin(TURN),x*math.sin(TURN)+y*math.cos(TURN),HZ+z))
skin=[c for c in cells if any((c[0]+a,c[1]+b,c[2]+d) not in cells for a,b,d in((1,0,0),(-1,0,0),(0,1,0),(0,-1,0),(0,0,1),(0,0,-1)))]
top=lambda t:t*t*(3-2*t)
landing=[]; SK=set(skin)
for i,j,k in cells:
    x,y,z=i*PITCH,j*PITCH,k*PITCH; u,v=x/HS,z/HS
    # still being built: blocks at the left edge are missing or on their way in
    open_=top(min(1,max(0,(-u-.5-.2*math.sin(v*2.6+.4))/.6)))
    surface=(i,j,k) in SK
    if random.random()<open_*.85:
        if surface and j<=0:landing.append((x,y,z,.5+u*.42-v*.38))
        continue
    if not surface and open_<=0 and u>-.45:continue
    put(BLOCK,turn(x,y,z),PITCH*.955,ramp(.5+u*.42-v*.38),.05,(0,0,TURN))

# ---- the pulse, each beat taller than the last
B=.5; pts=[(-13.5,B)]
for x,h in((-5.3,.42),(-2.35,.6),(.6,.82)):
    pts+=[(x-.62,B),(x-.42,B+.14),(x-.25,B),(x-.14,B-.12),(x+.06,B+h),(x+.3,B-.26),(x+.44,B),(x+.68,B+.17),(x+.9,B)]
pts+=[(3.05,B),(3.28,B-.24),(4.1,B+2.45)]
def near(px,pz):
    best=9
    for (ax,az),(bx,bz) in zip(pts,pts[1:]):
        dx,dz=bx-ax,bz-az; t=min(1,max(0,((px-ax)*dx+(pz-az)*dz)/(dx*dx+dz*dz))); best=min(best,math.hypot(px-ax-dx*t,pz-az-dz*t))
    return best
Q=.092
for i in range(int(-13.2/Q),int(4.6/Q)):
    for k in range(1,36):
        x,z=i*Q,k*Q
        if near(x,z)>.088:continue
        for j in(-1,0,1):
            t=(x+12)/17
            put(BLOCK,(x,j*Q,z),Q*.94,ramp(t*.55),.42+.6*max(0,t)**2)

# ---- blocks on their way from the last beat into the heart
landing=[random.choice(landing) for _ in range(230)]; a=Vector((4.12,0,B+2.42))
for idx,(x,y,z,tint) in enumerate(landing[:330]):
    b=turn(x,y,z); t=random.random()**.8
    mid=(a+b)/2+Vector((-.1,-.4,.75+.45*math.sin(idx*1.7)))
    p=a*(1-t)**2+mid*2*t*(1-t)+b*t*t; loose=math.sin(math.pi*min(1,t*.96+.02))
    p+=Vector([random.gauss(0,.12) for _ in range(3)])*loose
    r=Euler([random.uniform(-1,1)*loose*1.1 for _ in range(3)]); r.z+=TURN*t
    put(BLOCK,p,(Q*(1-t)+PITCH*t)*.94*random.uniform(.8,1),ramp(.42*(1-t)+tint*t),.9*(1-t)+.1,r)

# ---- light: softboxes, cool from the left, green from behind on the right
def panel(at,to,w,h,power,color,glossy=True):
    l=bpy.data.lights.new('p','AREA'); l.shape='RECTANGLE'; l.size=w; l.size_y=h; l.energy=power; l.color=color
    o=bpy.data.objects.new('p',l); C.objects.link(o); o.location=at; o.rotation_euler=(Vector(to)-Vector(at)).to_track_quat('-Z','Y').to_euler(); o.visible_glossy=glossy; o.visible_camera=False
panel((1.5,-11,10),(HX,0,2.4),5,4,1850,(.95,.97,1),False)
panel((-1,4,6),(HX,0,2.4),2,8,620,(.55,.6,1),False)
panel((13.5,4.5,5),(HX,0,2.2),2,8,950,(.3,1,.72),False)
panel((HX,1,11),(HX,0,2),7,3,300,(.9,.95,1),False)
panel((-4,9,6),(-3,0,0),16,2,420,(.45,.5,1),False)
w=bpy.data.worlds.new('w'); S.world=w; w.use_nodes=True; t=w.node_tree; bg=t.nodes['Background']; bg.inputs[0].default_value=(*(CANVAS*1.0),1); bg.inputs[1].default_value=1

cam=bpy.data.cameras.new('c'); co=bpy.data.objects.new('c',cam); C.objects.link(co); S.camera=co
co.location=(0,-D,H); co.rotation_euler=(math.pi/2,0,0); cam.sensor_width=36; cam.lens=36*D/24; cam.shift_y=(LOW+3-H)/24
S.render.engine='CYCLES'; cy=S.cycles; cy.samples=spp; cy.use_denoising=True; cy.denoiser='OPENIMAGEDENOISE'; cy.sample_clamp_indirect=5; cy.max_bounces=6
pr=bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type='METAL'; pr.get_devices()
for d in pr.devices:d.use=d.type=='METAL'
cy.device='GPU'
S.render.resolution_x,S.render.resolution_y,S.render.resolution_percentage=3168,792,int(pct)
S.view_settings.view_transform='Raw'; S.render.image_settings.file_format='OPEN_EXR'; S.render.image_settings.color_depth='16'; S.render.filepath=out
print('objects',len(C.objects),'in flight',len(landing)); bpy.ops.render.render(write_still=True)
