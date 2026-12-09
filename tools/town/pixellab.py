"""PixelLab API helpers (https://api.pixellab.ai/v2; the token is injected by the session's network proxy, so the
Authorization header here is a placeholder). Owner's call: the protagonists' field / battle sprites are generated
from their illustrated portraits with PixelLab (not drawn by hand). See hero_pl.py for the pipeline."""
import base64, io, json, os, sys, time, urllib.request, urllib.error
from PIL import Image

API = 'https://api.pixellab.ai/v2'
HDR = {'Authorization': 'Bearer ' + os.environ.get('PIXELLAB_TOKEN', 'proxy-injected'), 'Content-Type': 'application/json'}


def call(method, path, body=None, raw=False, tries=3):
    data = json.dumps(body).encode() if body is not None else None
    for k in range(tries):
        req = urllib.request.Request(API + path, data=data, headers=HDR, method=method)
        try:
            with urllib.request.urlopen(req, timeout=300) as r:
                b = r.read()
                return b if raw else json.loads(b)
        except urllib.error.HTTPError as e:
            msg = e.read().decode('utf-8', 'replace')[:800]
            if e.code >= 500 and k < tries - 1:
                time.sleep(5); continue
            raise RuntimeError(f'{method} {path}: {e.code} {msg}')


def b64(im: Image.Image) -> dict:
    buf = io.BytesIO(); im.save(buf, 'PNG')
    return {'type': 'base64', 'base64': base64.b64encode(buf.getvalue()).decode(), 'format': 'png'}


def unb64(x) -> Image.Image:
    s = x['base64'] if isinstance(x, dict) else x
    if s.startswith('data:'): s = s.split(',', 1)[1]
    return Image.open(io.BytesIO(base64.b64decode(s))).convert('RGBA')


def wait(job_id, every=6, limit=900):
    t0 = time.time()
    while True:
        j = call('GET', f'/background-jobs/{job_id}')
        st = j.get('status')
        if st == 'completed': return j
        if st == 'failed': raise RuntimeError(f'job {job_id} failed: {json.dumps(j)[:800]}')
        if time.time() - t0 > limit: raise RuntimeError(f'job {job_id} timed out')
        time.sleep(every)


def job_of(r):
    return r.get('background_job_id') or r.get('job_id') or (r.get('data') or {}).get('background_job_id')
