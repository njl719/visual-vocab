import json,sqlite3
from pathlib import Path
p=Path('.local/redbook-2027/unpacked-native/collection.anki21b')
c=sqlite3.connect(f'file:{p.as_posix()}?mode=ro',uri=True)
models=json.loads(c.execute('select models from col').fetchone()[0])
for mid,m in models.items():
 ns=[f['name'] for f in m.get('flds',[])]
 if 'Word' not in ns or '词汇' not in m.get('name','') or '合并' in m.get('name',''): continue
 ix={n:i for i,n in enumerate(ns)}
 rows=c.execute('select id,flds from notes where mid=? order by id',(int(mid),)).fetchall()
 bad=[]
 for nid,packed in rows:
  v=packed.split('\x1f'); meta=v[ix['Meta']]
  if not ('➫' in meta and ('必考词' in meta or '基础词' in meta or '超纲词' in meta)):
   bad.append({'note_id':str(nid),'word':v[ix['Word']],'meta':meta,'level':v[ix['Level']][:250]})
 print('TOTAL',len(rows),'BAD',len(bad))
 for x in bad[:100]: print(json.dumps(x,ensure_ascii=False))
 break
c.close()
