# Transforme les rendus en dessins au trait : un contour partout où la partie ou l'angle change
import sys,numpy as np
from PIL import Image,ImageFilter
from concurrent.futures import ProcessPoolExecutor
W=sys.argv[1]
def go(m):
    a=np.asarray(Image.open(f'{W}/{m}-id.png').convert('RGBA')).astype(int)
    n=np.asarray(Image.open(f'{W}/{m}-nor.png').convert('RGB')).astype(np.float32)/127.5-1
    i=np.where(a[...,3]>0,a[...,0],0); e=np.zeros(i.shape,bool)
    for ax in (0,1):
        s=[slice(None)]*2; t=[slice(None)]*2; s[ax]=slice(5,None); t[ax]=slice(None,-5); s,t=tuple(s),tuple(t)
        e[t]|=(i[s]!=i[t])|(((n[s]*n[t]).sum(-1)<.86)&(i[s]>0)&(i[t]>0))
    glint=i==252; e&=~glint
    im=lambda x:Image.fromarray((x*255).astype(np.uint8))
    line=im(e).filter(ImageFilter.MaxFilter(15)).filter(ImageFilter.GaussianBlur(7)).point(lambda v:255 if v>70 else 0)
    ink=(np.asarray(line)>0)&~glint|(i==250)
    al=(i>0)|ink
    g=np.dstack([np.where(ink,0,255).astype(np.uint8),(al*255).astype(np.uint8)])
    o=Image.fromarray(g,'LA'); o=o.crop(o.getchannel('A').getbbox())
    o.resize((o.width*2//3,o.height*2//3),Image.LANCZOS).save(f'{W}/{m}.png')
    c=Image.open(f'{W}/{m}-col.png'); c.crop(c.getbbox()).save(f'{W}/{m}-c.png')
if __name__=='__main__':
    with ProcessPoolExecutor(3) as x: list(x.map(go,['chat','voiture','chateau','fusee','dino','licorne']))
