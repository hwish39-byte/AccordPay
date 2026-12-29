import json,pathlib,re,difflib
root=pathlib.Path(__file__).resolve().parents[2];tmp=root/'work/demo-video/revision';out=root/'deliverables/demo-video/final'
timeline=json.loads((tmp/'timeline.json').read_text());asr=json.loads((tmp/'asr-repaired.json').read_text())
rows=[r for scene in timeline for r in scene[3]]
def norm(s):
 s=s.lower().replace('a court pay','accordpay').replace('accord pay','accordpay').replace('demo u s d','demousd').replace('demo usd','demousd').replace('demmausd','demousd')
 for a,b in [('twenty four','24'),('sixty four','64'),('eighty four','84'),('twenty','20'),('ten','10'),('two','2'),('seven','7'),('one','1'),('zero','0')]:s=re.sub(r'\b'+a+r'\b',b,s)
 s=s.replace('demousd','demo usd')
 return re.findall(r'[a-z0-9]+',s)
target=[];bounds=[]
for row in rows:
 st=len(target);target+=norm(row);bounds.append((st,len(target)))
heard=[];wordmeta=[]
for w in asr['words']:
 for token in norm(w['word']):heard.append(token);wordmeta.append(w)
matcher=difflib.SequenceMatcher(None,target,heard,autojunk=False)
mapping={}
for block in matcher.get_matching_blocks():
 for k in range(block.size):mapping[block.a+k]=block.b+k
aligned=[]
for i,(a,b) in enumerate(bounds):
 ids=[mapping[j] for j in range(a,b) if j in mapping]
 if not ids:raise RuntimeError(f'Unaligned sentence {i}')
 first=wordmeta[min(ids)];last=wordmeta[max(ids)]
 aligned.append({'index':i,'text':rows[i].replace('Demo U S D','DemoUSD'),'start':max(0,round(first['start']-.08,2)),'end':min(270,round(last['end']+.12,2)),'matched_words':len(ids),'total_words':b-a,'recognized':' '.join(heard[min(ids):max(ids)+1])})
# Cross-check low-confidence sentence boundaries with separately decoded windows.
windows=json.loads((tmp/'window-asr.json').read_text())
for r in aligned:
 if r['matched_words']/r['total_words']>=.96:continue
 tokens=[];meta=[]
 for w in windows['words']:
  if r['index']*9-2 <= w['start'] < (r['index']+1)*9+2:
   for token in norm(w['word']):tokens.append(token);meta.append(w)
 target_row=norm(rows[r['index']]);pairs=[]
 for block in difflib.SequenceMatcher(None,target_row,tokens,autojunk=False).get_matching_blocks():
  pairs.extend((block.a+k,block.b+k) for k in range(block.size))
 if len(pairs)>r['matched_words']:
  ids=[j for _,j in pairs]
  r.update(start=max(0,round(meta[min(ids)]['start']-.08,2)),end=min(270,round(meta[max(ids)]['end']+.12,2)),matched_words=len(pairs),recognized=' '.join(tokens[min(ids):max(ids)+1]),cross_checked=True)
for i in range(len(aligned)-1):
 if aligned[i]['end']>aligned[i+1]['start']:
  midpoint=round((aligned[i]['end']+aligned[i+1]['start'])/2,2);aligned[i]['end']=midpoint;aligned[i+1]['start']=midpoint
for r in aligned:print(r['index'],r['start'],r['end'],round(r['matched_words']/r['total_words'],2),r['recognized'])
(tmp/'aligned.json').write_text(json.dumps(aligned,indent=2)+'\n')
def stamp(t):
 t=round(t*1000);return f'{t//3600000:02}:{t//60000%60:02}:{t//1000%60:02},{t%1000:03}'
(out/'accordpay-demo-en-final.srt').write_text('\n'.join(f'{i+1}\n{stamp(r["start"])} --> {stamp(r["end"])}\n{r["text"]}\n' for i,r in enumerate(aligned)))
