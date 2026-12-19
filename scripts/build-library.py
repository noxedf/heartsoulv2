"""Rebuild the shared index from the included books, without changing their rules."""
from pathlib import Path
from html.parser import HTMLParser
import re,json
ROOT=Path(__file__).resolve().parent.parent
class Text(HTMLParser):
 def __init__(self):super().__init__();self.parts=[];self.skip=0
 def handle_starttag(self,tag,attrs):
  if tag in ('script','style','svg'):self.skip+=1
 def handle_endtag(self,tag):
  if tag in ('script','style','svg'):self.skip=max(0,self.skip-1)
 def handle_data(self,s):
  if not self.skip:self.parts.append(s)
def plain(s):
 p=Text();p.feed(s);return ' '.join(' '.join(p.parts).split())
def strings(v):
 if isinstance(v,str):return [v]
 if isinstance(v,list):return sum((strings(x) for x in v),[])
 if isinstance(v,dict):return sum((strings(x) for k,x in v.items() if k not in ('id','start','end','image','img','src')),[])
 return []
items=[]
for c in json.loads((ROOT/'regras.json').read_text()):
 text=plain(' '.join(strings(c)))
 excerpt=plain(c.get('subtitle') or ' '.join(strings(c.get('intro') or c.get('paragraphs') or [])))
 items.append(dict(system='heartsoul',title=c['title'],url='livro-de-regras.html#/'+c['id'],text=text,excerpt=(excerpt[:180]+'…') if len(excerpt)>180 else excerpt))
sh=(ROOT/'shinigamis-hollows/index.html').read_text()
pages=list(re.finditer(r'<div class="page(?: fxs)?" id="p-([^\"]+)"[^>]*>',sh))
titles={'sistema':'Sistema e fundamentos','regras':'Regras gerais e combate','shinigamis':'Shinigamis: técnicas e transformações','kido':'Kidō: Hadō, Bakudō e Kaidō','mundo':'Mundo espiritual','hollows':'Hollows e Arrancars','fullbringers':'Fullbringers','quincys':'Quincys: anomalias e técnicas'}
for i,p in enumerate(pages):
 key=p.group(1)
 if key not in titles:continue
 text=plain(sh[p.end():pages[i+1].start() if i+1<len(pages) else len(sh)])
 items.append(dict(system='shinigamis',title=titles[key],url='shinigamis-hollows/index.html#'+key,text=text,excerpt=text[:175]+'…'))
murim=(ROOT/'murim/index.html').read_text()
for title,hash_,start,end in [('Destinos de origem','#destinos','<div id="p-dest">','<section id="p-sis"'),('Cultivo, treinamento e calculadoras','#sistema','<section id="p-sis"','<section id="p-mat"'),('Materiais e metais','#materiais','<section id="p-mat"','<button id="top"')]:
 text=plain(murim[murim.index(start):murim.index(end)])
 if hash_=='#destinos':text+=' '+plain(murim.split('const D={',1)[1].split('const fold=',1)[0])
 if hash_=='#materiais':text+=' '+plain(murim.split('const MD={',1)[1].split('const CT=',1)[0])
 desc={'#destinos':'Consulte e sorteie destinos, filtre por raridade, atributos e efeitos.','#sistema':'Reinos de cultivo, requisitos de evolução, treinamento e calculadoras de Qi.','#materiais':'Catálogo de materiais, metais, madeiras, pedras, cristais e essências.'}[hash_]
 items.append(dict(system='murim',title=title,url='murim/index.html'+hash_,text=text,excerpt=desc))
(ROOT/'shared/library-index.json').write_text(json.dumps(items,ensure_ascii=False,separators=(',',':'))+'\n')
print(f'{len(items)} assuntos indexados')
