import sys
from PIL import Image
o=sys.argv[1]; fs=sys.argv[2:]; n=min(len(fs),2 if len(fs)<5 else 3); ims=[Image.open(f).convert('RGB') for f in fs]; w,h=ims[0].size; k=min(1,1900/n/w); w2,h2=int(w*k),int(h*k)
O=Image.new('RGB',(n*w2,((len(fs)+n-1)//n)*h2))
for i,im in enumerate(ims): O.paste(im.resize((w2,h2)),((i%n)*w2,(i//n)*h2))
O.save(o)
