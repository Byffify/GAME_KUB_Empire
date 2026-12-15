"""Assemble a dependency-free Node runtime and check the extracted archive."""
from pathlib import Path
from tempfile import TemporaryDirectory
from zipfile import ZipFile, ZIP_DEFLATED
import json, subprocess, os, urllib.request, hashlib

root = Path(__file__).resolve().parents[1]
dest = root / "release"
dest.mkdir(exist_ok=True)
archive = dest / "Empires-Production.zip"
pkg = dict(name="empires-production", private=True, type="module",
           engines={"node": ">=22.19"}, scripts={"start":"node server/start.js"})
assert (root/"dist/index.html").is_file()
with ZipFile(archive, "w", ZIP_DEFLATED, compresslevel=6) as z:
    for folder in ("server","src/game","dist"):
        for f in sorted((root / folder).rglob("*")):
            if f.is_file() and f.suffix.lower() in {".js",".mjs",".html",".svg",".glb",".css",".woff",".woff2",".txt",".webp",".png",".json",".mp3"}:
                z.write(f, f.relative_to(root).as_posix())
    for lib in ("three","lucide","@fontsource/nunito","@fontsource/lilita-one"):
        z.write(root/"node_modules"/lib/"LICENSE","licenses/"+lib.replace("/","-")+".txt")
    z.write(root/"docs/PRODUCTION.th.md","README.th.md")
    z.write(root/"Start-Production.cmd","Start-Production.cmd")
    z.writestr("package.json",json.dumps(pkg,indent=2))
    z.writestr("Dockerfile","FROM node:22-alpine\nWORKDIR /game\nCOPY . .\nUSER node\nEXPOSE 3000\nCMD [\"node\",\"server/start.js\"]\n")
with TemporaryDirectory() as folder:
    with ZipFile(archive) as z:
        assert z.testzip() is None
        z.extractall(folder)
    p = subprocess.Popen(["node","server/start.js"], cwd=folder, env=dict(os.environ, HOST="127.0.0.1", PORT="0"),stdout=subprocess.PIPE,text=True)
    try:
        url=p.stdout.readline().strip().split()[-1]
        def fetch(path,data=None):
            req=urllib.request.Request(url+path, data=json.dumps(data).encode() if data else None, headers={"Content-Type":"application/json"})
            with urllib.request.urlopen(req, timeout=5) as r:
                return r.read()
        assert json.loads(fetch("/healthz"))["status"]=="ok"
        assert b"Empires" in fetch("/")
        assert fetch("/diorama/hex/hex_tiles.glb")[:4]==b"glTF"
        a=json.loads(fetch("/api/room",dict(op="create", name="Host",hidden=True)))
        b=json.loads(fetch("/api/room",dict(op="join",name="Crew",code=a["code"])))
        assert len(b["members"])==2
    finally:
        p.terminate()
        p.wait(timeout=10)
digest=hashlib.sha256(archive.read_bytes()).hexdigest()
archive.with_suffix(".sha256").write_text(digest+"  "+archive.name+"\n")
print("Verified ZIP, health, homepage, 3D asset and two seats", archive.stat().st_size, digest)
