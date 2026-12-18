import re,os,subprocess,sys,concurrent.futures as cf
B='/tmp/claude-0/s/515063359715/scratchpad/codex/images/lot7b'
G='/tmp/claude-0/s/515063359715/scratchpad/codex/images/lot7/_scripts/gen.sh'
jobs=[]
for f in ['FILE-agent2.md','FILE-abysses.md','FILE-agent3.md','FILE-agent1.md']:
    for l in open(os.path.join(B,f)):
        l=l.strip()
        if not l or l.startswith('#'): continue
        if ' | ' in l: d,fi,p=[x.strip() for x in l.split(' | ',2)]
        else:
            m=re.match(r'([^,]+),\s*([^,]+),\s*"(.*)"\s*$',l)
            if not m: continue
            d,fi,p=m.groups(); p='Génère une image : '+p+', format carré 1024 × 1024.'
        if not d.startswith('/'): d=os.path.join(B,d)
        if os.path.exists(os.path.join(d,fi)): continue
        jobs.append((d,fi,p))
print(len(jobs),'images à faire',flush=True)
stop=False; done=0
def run(j):
    d,fi,p=j; os.makedirs(d,exist_ok=True)
    subprocess.run([G,d,fi,p],capture_output=True)
    log=open(os.path.join(d,'log-'+fi+'.txt'),errors='ignore').read()[-3000:]
    return fi, os.path.exists(os.path.join(d,fi)), ('usage limit' in log.lower() or 'rate limit' in log.lower() or 'quota' in log.lower())
for i in range(0,len(jobs),3):
    with cf.ThreadPoolExecutor(3) as ex:
        res=list(ex.map(run,jobs[i:i+3]))
    for fi,ok,lim in res:
        print(fi,'OK' if ok else 'ÉCHEC',flush=True); done+=ok
        stop|= (lim and not ok)
    if stop: print('Limite de quota : arrêt',flush=True); break
print('générées',done,flush=True)
