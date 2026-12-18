import re,os,subprocess,sys,concurrent.futures as cf
B=sys.argv[1]
G='/tmp/claude-0/s/515063359715/scratchpad/codex/images/lot7/_scripts/gen.sh'
jobs=[]
for f in [sys.argv[2]]:
    for l in open(os.path.join(B,f)):
        l=l.strip()
        if not l or l.startswith('#'): continue
        if ' | ' in l: d,fi,p=[x.strip() for x in l.split(' | ',2)]
        else:
            m=re.match(r'([^,]+),\s*([^,]+),\s*"(.*)"\s*$',l)
            if not m: continue
            d,fi,p=m.groups(); pass
        if not d.startswith('/'): d='/tmp/claude-0/s/515063359715/scratchpad/'+d
        if os.path.exists(os.path.join(d,fi)): continue
        jobs.append((d,fi,p))
print(len(jobs),'images à faire',flush=True)
stop=False; done=0
def run(j):
    d,fi,p=j; os.makedirs(d,exist_ok=True)
    subprocess.run([G,d,fi,p],capture_output=True)
    log=open(os.path.join(d,'log-'+fi+'.txt'),errors='ignore').read()[-3000:]
    return fi, os.path.exists(os.path.join(d,fi)), ('usage limit' in log.lower() or 'rate limit' in log.lower() or 'quota' in log.lower())
import threading
lock=threading.Lock()
def work(j):
    global stop,done
    if stop: return
    fi,ok,lim=run(j)
    with lock:
        print(fi,'OK' if ok else 'ÉCHEC',flush=True); done+=ok
        if lim and not ok: stop=True; print('Limite de quota : arrêt',flush=True)
with cf.ThreadPoolExecutor(5) as ex:
    list(ex.map(work,jobs))
print('générées',done,flush=True)
