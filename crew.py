"""Opt-in Hermes build telemetry: publish allowlisted action names, never args/results."""
import re,json,os
from pathlib import Path
PAT=re.compile(r'^(\d\d:\d\d:\d\d)\s+(tool|result)\s+\| (?:-> )?([a-z_]+)\b')
TOOLS=set('terminal read_file write_file patch search_files web_search web_extract execute_code browser_exec skill_view tool_call tool_describe'.split())
def markers(lines):
    out=[]
    for line in lines:
        m=PAT.match(line)
        if m and m[3] in TOOLS: out.append(dict(time=m[1],kind=m[2],tool=m[3]))
    return out

def snapshot():
    cfg=Path(__file__).parent/'data'/'crew.local.json'; out=[]
    if not cfg.exists(): return out
    for group in json.loads(cfg.read_text(encoding='utf8')):
        root=Path(group['directory']); manifest=root/'manifest.json'
        try: meta=json.loads(manifest.read_text(encoding='utf8'))
        except (OSError,ValueError): continue
        for i,(t,label) in enumerate(zip(meta['tasks'],group['roles'])):
            try:
                with (root/f'task-{i}.log').open('rb') as f:
                    f.seek(max(0,os.fstat(f.fileno()).st_size-65536)); actions=markers(f.read().decode('utf8','replace').splitlines())[-16:]
            except OSError: actions=[]
            out.append(dict(role=label,status=t.get('status','unknown'),started=meta.get('started'),actions=actions))
    return out
