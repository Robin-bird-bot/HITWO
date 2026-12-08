import json, sys, math
from PIL import Image, ImageDraw, ImageFont
P='/home/claude/hm2/public/assets/portraits/'
A=json.load(open('/home/claude/work22/anchors.json'))
HATS={'crown':dict(scale=0.78,sink=0.16),'pirate-hat':dict(scale=1.25,sink=0.42)}
def wear(name, hat, glasses=False, W=375, H=310):
    im=Image.open(P+name+'.png').convert('RGBA').resize((W,H),Image.LANCZOS)
    a=A[name]
    if glasses:
        g=Image.open('/home/claude/work22/hats/sunglasses.png')
        x,y,w,rot=a['eyes']; gw=w*W*1.35; gh=gw*g.height/g.width
        gi=g.resize((int(gw),int(gh)),Image.LANCZOS).rotate(-rot,expand=True,resample=Image.BICUBIC)
        im.alpha_composite(gi,(int(x*W-gi.width/2),int(y*H-gi.height/2)))
    if hat:
        h=Image.open(f'/home/claude/work22/hats/{hat}.png'); s=HATS[hat]
        for x,y,w,rot in a['head']:
            hw=w*W*s['scale']; hh=hw*h.height/h.width
            hi=h.resize((int(hw),int(hh)),Image.LANCZOS)
            # bottom-center pivot: place so the hat's bottom sits sink*hh below the head top
            big=Image.new('RGBA',(hi.width*3,hi.height*3)); big.alpha_composite(hi,(hi.width,hi.height*2-hi.height))
            # pivot at bottom center of hat = (1.5w, 2h)
            big=big.rotate(-rot,center=(hi.width*1.5,hi.height*2),resample=Image.BICUBIC)
            px=x*W; py=y*H+s['sink']*hh
            im.alpha_composite(big,(int(px-hi.width*1.5),int(py-hi.height*2)))
    return im
if __name__=='__main__':
    names=sys.argv[2].split(','); hat=sys.argv[3] if sys.argv[3]!='-' else None; gl=sys.argv[4]=='1'
    cols=8; W,H=187,155
    rows=(len(names)+cols-1)//cols
    out=Image.new('RGB',(W*cols,(H+18)*rows),(60,60,60)); d=ImageDraw.Draw(out)
    for i,n in enumerate(names):
        im=wear(n,hat,gl,W*2,H*2).resize((W,H),Image.LANCZOS)
        bg=Image.new('RGBA',(W,H),(190,200,190,255)); bg.alpha_composite(im)
        x=(i%cols)*W; y=(i//cols)*(H+18)
        out.paste(bg.convert('RGB'),(x,y+18)); d.text((x+4,y+3),n,fill=(255,255,0))
    out.save(sys.argv[1])
