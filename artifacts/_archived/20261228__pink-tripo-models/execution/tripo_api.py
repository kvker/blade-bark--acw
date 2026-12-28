#!/usr/bin/env python3
"""Tripo CN API 小工具：上传参考图、创建 multiview/image-to-model 任务、轮询并下载结果。"""
import json, pathlib, re, sys, time, urllib.request, urllib.error

CFG_PATH = pathlib.Path('/Users/zweizhao/project/self/my-ai-config/aksk/tripo.jsonc')

def load_cfg():
    text = CFG_PATH.read_text()
    text = re.sub(r'("(?:\\.|[^"\\])*")|//[^\n]*', lambda m: m.group(1) or '', text)
    cfg = json.loads(text)
    domain = cfg.get('TRIPO_DOMAIN', 'com')
    return {'key': cfg['TRIPO_API_KEY'], 'base': f'https://openapi.tripo3d.{domain}/v3'}

def upload_image(path, cfg):
    import requests
    p = pathlib.Path(path)
    mime = {'.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp'}[p.suffix.lower()]
    with p.open('rb') as f:
        r = requests.post(f"{cfg['base']}/files",
                          headers={'Authorization': f"Bearer {cfg['key']}", 'User-Agent': 'pink-tripo-script/1.0'},
                          files={'file': (p.name, f, mime)}, timeout=60)
    data = r.json()
    if data.get('code') not in (0, None) or not data.get('data', {}).get('file_token'):
        raise RuntimeError(f"upload failed {r.status_code}: {sanitize(data, cfg)}")
    return data['data']['file_token']

def sanitize(obj, cfg):
    s = json.dumps(obj, ensure_ascii=False)
    return s.replace(cfg['key'], '<REDACTED>')[:800]

def post_json(path, payload, cfg):
    req = urllib.request.Request(cfg['base'] + path, data=json.dumps(payload).encode(),
        headers={'Authorization': 'Bearer ' + cfg['key'], 'Content-Type': 'application/json', 'User-Agent': 'pink-tripo-script/1.0'}, method='POST')
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            body = json.loads(r.read().decode())
    except urllib.error.HTTPError as e:
        body = json.loads(e.read().decode('utf-8', 'replace'))
    if body.get('code') not in (0, None) or not body.get('data', {}).get('task_id'):
        raise RuntimeError(f"create task failed: {sanitize(body, cfg)}")
    return body['data']['task_id']

def get_task(task_id, cfg):
    req = urllib.request.Request(f"{cfg['base']}/tasks/{task_id}",
        headers={'Authorization': 'Bearer ' + cfg['key'], 'User-Agent': 'pink-tripo-script/1.0'})
    with urllib.request.urlopen(req, timeout=30) as r:
        body = json.loads(r.read().decode())
    if body.get('code') not in (0, None):
        raise RuntimeError(f"get task failed: {sanitize(body, cfg)}")
    return body['data']

def wait_task(task_id, cfg, timeout=900):
    start = time.time(); last = None
    while time.time() - start < timeout:
        data = get_task(task_id, cfg)
        status = data.get('status'); progress = data.get('progress')
        if (status, progress) != last:
            print(f"task {task_id} status={status} progress={progress}", flush=True)
            last = (status, progress)
        if status == 'success':
            return data
        if status in ('failed', 'cancelled', 'banned', 'expired'):
            raise RuntimeError(f"task failed: {sanitize(data, cfg)}")
        time.sleep(2.5)
    raise TimeoutError('task timeout')

def download(url, dest):
    req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'})
    with urllib.request.urlopen(req, timeout=120) as r, open(dest, 'wb') as f:
        while True:
            chunk = r.read(1 << 16)
            if not chunk: break
            f.write(chunk)
    return pathlib.Path(dest).stat().st_size

if __name__ == '__main__':
    cfg = load_cfg()
    cmd = sys.argv[1]
    if cmd == 'upload':
        print(upload_image(sys.argv[2], cfg))
    elif cmd == 'multiview':
        # args: front side back out_dir [model] [quality]
        model = sys.argv[6] if len(sys.argv) > 6 else 'v3.1-20260211'
        quality = sys.argv[7] if len(sys.argv) > 7 else 'detailed'
        front, side, back, out = sys.argv[2:6]
        tf = upload_image(front, cfg); ts = upload_image(side, cfg); tb = upload_image(back, cfg)
        print('tokens', tf, ts, tb, flush=True)
        payload = {
            'model': model,
            'inputs': [{'front': tf}, {'left': ts}, {'back': tb}],
            'texture': True, 'pbr': True, 'texture_quality': quality,
        }
        tid = post_json('/generation/multiview-to-model', payload, cfg)
        print('TASK_ID', tid, flush=True)
        data = wait_task(tid, cfg)
        outd = pathlib.Path(out); outd.mkdir(parents=True, exist_ok=True)
        (outd / 'task.json').write_text(json.dumps(data, ensure_ascii=False, indent=2))
        print('OUTPUT', json.dumps(data.get('output', {}), ensure_ascii=False)[:1200])
        out = data.get('output') or {}
        for key, val in out.items():
            if isinstance(val, str) and val.startswith('http'):
                dest = outd / (key + pathlib.Path(val).suffix.split('?')[0][:8])
                print('DOWNLOAD', key, dest, download(val, dest))
    elif cmd == 'image':
        # args: image out_dir [model] [quality]
        model = sys.argv[4] if len(sys.argv) > 4 else 'v3.1-20260211'
        quality = sys.argv[5] if len(sys.argv) > 5 else 'detailed'
        tok = upload_image(sys.argv[2], cfg)
        payload = {'model': model, 'input': tok, 'texture': True, 'pbr': True, 'texture_quality': quality}
        tid = post_json('/generation/image-to-model', payload, cfg)
        print('TASK_ID', tid, flush=True)
        data = wait_task(tid, cfg)
        outd = pathlib.Path(sys.argv[3]); outd.mkdir(parents=True, exist_ok=True)
        (outd / 'task.json').write_text(json.dumps(data, ensure_ascii=False, indent=2))
        print('OUTPUT', json.dumps(data.get('output', {}), ensure_ascii=False)[:1200])
        out = data.get('output') or {}
        for key, val in out.items():
            if isinstance(val, str) and val.startswith('http'):
                dest = outd / (key + pathlib.Path(val).suffix.split('?')[0][:8])
                print('DOWNLOAD', key, dest, download(val, dest))
    elif cmd == 'poll':
        data = wait_task(sys.argv[2], cfg)
        print(json.dumps(data, ensure_ascii=False, indent=2))
    elif cmd == 'task':
        print(json.dumps(get_task(sys.argv[2], cfg), ensure_ascii=False, indent=2))
