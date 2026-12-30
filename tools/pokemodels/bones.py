# python3 -I bones.py <species ...>: bones, what they hang on, pivots, boxes as low corner / size @ place in the picture (~ turned, m mirrored)
import json,glob,sys,os
for s in sys.argv[1:]:
    f=os.path.join(os.path.dirname(os.path.abspath(__file__)),'base',s,'model.geo.json'); G=json.load(open(f,encoding='utf-8'))['minecraft:geometry'][0]; print('==',s,G['description']['texture_width'],G['description']['texture_height'])
    for b in G['bones']:
        c=b.get('cubes',[]); r=b.get('rotation'); t=' '.join('%s%s%s'%(','.join('%g'%round(v,1) for v in q['origin']),'/'+','.join('%g'%v for v in q['size']),('@%s'%(','.join('%g'%v for v in q['uv'])))+('~' if q.get('rotation') else '')+('m' if q.get('mirror') else '')) for q in c)
        print(b['name'],'<',b.get('parent','-'),'p',','.join('%g'%round(v,1) for v in b['pivot']),('r'+','.join('%g'%round(v) for v in r)) if r else '',t)
