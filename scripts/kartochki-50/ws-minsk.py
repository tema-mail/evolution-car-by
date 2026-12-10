import json,subprocess,urllib.parse,pathlib,time,sys
e=dict(l.split('=',1) for l in pathlib.Path('~/.config/xmlriver/xmlriver.env').expanduser().read_text().split() if '=' in l)
out={}
for z in sys.argv[1:]:
    url='https://xmlriver.com/wordstat/new/json?'+urllib.parse.urlencode({'user':e['XMLRIVER_USER'],'key':e['XMLRIVER_KEY'],'query':z,'regions':'157'})
    d={}
    for _ in range(2):
        r=subprocess.run(['curl','-sS','--max-time','120','-K','-'],input=f'url = "{url}"',capture_output=True,text=True)
        try: d=json.loads(r.stdout)
        except ValueError: d={}
        if 'popular' in d: break
        time.sleep(3)
    out[z]={'total':d.get('totalValue'),'top':[(x['text'],x['value']) for x in (d.get('popular') or [])[:6]],'err':None if 'popular' in d else str(d)[:100]}
    print(z,'|',out[z]['total'],'|',out[z]['top'][:4],out[z]['err'] or '')
json.dump(out,open('ws157.json','w'),ensure_ascii=False,indent=1)
