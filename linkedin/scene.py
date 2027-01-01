"""LinkedIn banner: a heartbeat that starts behind the profile photo and runs on behind the parade from the site.
  python scene.py out.exr [percent of 3168x792] [samples]   # reads blocks.json from the same folder (blocks.mjs)
The picture is 24 x 6 units. At y=0, world x and z are picture coordinates: x -12..12, z LOW..LOW+6."""
import bpy, json, math, os, sys, random
import numpy as np
from mathutils import Vector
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

# ---- the site's own blocks, from blocks.mjs. Site x, y, z become x, -z, y here.
PALETTE=[lin(h) for h in ('#1b2745','#818cf8','#34d399','#fbbf24','#fb7185','#dbe4f3','#38bdf8','#dbe4f3','#0b1120',
    '#e3a684','#c08a62','#7a482f','#5b3520','#2a2230','#b4b8c2','#2f4280','#d9532b','#4a6bb5','#454d60')]
def paint(i):
    k=int(i); return PALETTE[k]*(1-i+k)+PALETTE[min(k+1,18)]*(i-k)
# the floor everyone stands on, in front of the heartbeat
HX,HY,SIZE,TURN=6.85,-2.7,.9,.16
def stand(x,y,z):
    x,y,z=x*SIZE,-z*SIZE,(y-.45)*SIZE
    return Vector((HX+x*math.cos(TURN)-y*math.sin(TURN),HY+x*math.sin(TURN)+y*math.cos(TURN),z))
for x,y,z,size,color,glow in json.load(open(os.path.join(os.path.dirname(os.path.abspath(out)),'blocks.json'))):
    put(BLOCK,stand(x,y,z),size*SIZE*.96,paint(color),glow*.9,(0,0,TURN))

# ---- the pulse, each beat taller than the last
B=.5; pts=[(-13.5,B)]
for x,h in((-5.3,.42),(-2.35,.6),(.6,.82)):
    pts+=[(x-.62,B),(x-.42,B+.14),(x-.25,B),(x-.14,B-.12),(x+.06,B+h),(x+.3,B-.26),(x+.44,B),(x+.68,B+.17),(x+.9,B)]
pts+=[(13.5,B)]
def near(px,pz):
    best=9
    for (ax,az),(bx,bz) in zip(pts,pts[1:]):
        dx,dz=bx-ax,bz-az; t=min(1,max(0,((px-ax)*dx+(pz-az)*dz)/(dx*dx+dz*dz))); best=min(best,math.hypot(px-ax-dx*t,pz-az-dz*t))
    return best
Q=.092
for i in range(int(-13.2/Q),int(13.2/Q)):
    for k in range(1,22):
        x,z=i*Q,k*Q
        if near(x,z)>.088:continue
        for j in(-1,0,1):
            t=(x+12)/17
            put(BLOCK,(x,j*Q,z),Q*.94,ramp(t*.7),.42+.5*max(0,t)**2)

# ---- light: softboxes, cool from the left, green from behind on the right
def panel(at,to,w,h,power,color,glossy=True):
    l=bpy.data.lights.new('p','AREA'); l.shape='RECTANGLE'; l.size=w; l.size_y=h; l.energy=power; l.color=color
    o=bpy.data.objects.new('p',l); C.objects.link(o); o.location=at; o.rotation_euler=(Vector(to)-Vector(at)).to_track_quat('-Z','Y').to_euler(); o.visible_glossy=glossy; o.visible_camera=False
panel((1.5,-14,9),(HX,HY,2.2),6,5,2600,(.95,.97,1),False)
panel((-1,4,6),(HX,HY,2.4),2,8,620,(.55,.6,1),False)
panel((13.5,4.5,5),(HX,HY,2.2),2,8,950,(.3,1,.72),False)
panel((HX,1,11),(HX,HY,2),7,3,300,(.9,.95,1),False)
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
print('objects',len(C.objects)); bpy.ops.render.render(write_still=True)
