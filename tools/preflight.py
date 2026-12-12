"""Exercise a release zip without touching local agent settings or a live server."""
from pathlib import Path
import os
import json
import subprocess
import sys
import tempfile
import shutil
import zipfile

node = shutil.which("node")
tmp_base = Path(os.environ.get("RUNNER_TEMP",".test")).resolve()
tmp_base.mkdir(parents=True,exist_ok=True)
with tempfile.TemporaryDirectory(dir=tmp_base) as tmp:
    root = Path(tmp)
    home = root / "Дом"
    kit = root / "VibeKit"
    with zipfile.ZipFile(sys.argv[1]) as archive:
        assert archive.testzip() is None
        assert not any(n.endswith(".env") or "/node_modules/" in n for n in archive.namelist())
        archive.extractall(root)
    agents = kit / "windows/agents.mjs"
    codex = home / ".codex"
    claude = home / ".claude"
    env = dict(os.environ, HOME=str(home), USERPROFILE=str(home), CODEX_HOME=str(codex),
               CLAUDE_CONFIG_DIR=str(claude), GIT_CEILING_DIRECTORIES=str(root))
    for path in [codex, claude]:
        path.mkdir(parents=True)
    (codex/"AGENTS.md").write_bytes(b"local rules\n")
    owned = claude/"skills/shadcn/SKILL.md"
    owned.parent.mkdir(parents=True)
    owned.write_text("custom")
    def install(action):
        # Simulate unavailable optional CLIs. No access to real agent binaries.
        subprocess.run([node, agents, action], check=True, env=dict(env, PATH=str(root)), cwd=root)
    for _ in range(2):
        install("install")
        for path, name in [(claude,"CLAUDE.md"),(codex,"AGENTS.md")]:
            assert (path/name).read_text().count("<!-- VibeKit:start -->")==1
        assert owned.read_text()=="custom"
    install("check")
    for kind in ["shop","saas","landing","bot","admin","mini"]:
        cwd = root/kind
        script = home/".agents/skills/vibe-build/new.mjs"
        subprocess.run([node,script,kind,cwd],env=env,cwd=root,check=True)
        assert f"PROFILE={kind}" in (cwd/".env").read_text()
        assert not subprocess.check_output(["git","status","--porcelain"],cwd=cwd,env=env)
        assert not subprocess.check_output(["git","ls-files",".env"],cwd=cwd,env=env)
        assert json.loads((cwd/"openapi.json").read_text())["paths"]["/api/items"]
        assert (cwd/"api/migrations/versions/001_start.py").exists()
        assert subprocess.run([node,script,kind,cwd],cwd=root,env=env,stderr=subprocess.PIPE).returncode
    audit=root/"audit"
    audit.mkdir()
    inventory=claude/"skills/re-build/inventory.mjs"
    subprocess.run([node,inventory,"init",root/"shop"],cwd=audit,check=True)
    data=audit/"rebuild"
    files=json.loads((data/"files.json").read_text())
    assert "api/main.py" in files and "web/app/page.tsx" in files and ".env" not in files
    entry=dict(id="F1",feature="catalog",priority="P0",source="works",observation="3 items",
               decision="keep",target="catalog",acceptance="3 items",status="pending",evidence="")
    def check(expected):
        (data/"parity.json").write_text(json.dumps([entry]))
        result=subprocess.run([node,inventory,"check"],cwd=audit,capture_output=True)
        assert result.returncode==expected, result.stderr
    check(1)
    entry.update(status="passed",evidence="../shop/.env")
    check(1)
    entry.update(evidence="rebuild/RELEASE.md")
    check(0)
    entry.update(status="waived",decision="retire")
    check(1)
    entry.update(approval="approved in fixture")
    check(0)
    install("remove")
    assert (codex/"AGENTS.md").read_text()=="local rules\n"
    assert owned.read_text()=="custom"
    assert not (claude/"skills/vibe-build").exists()
    print("Preflight passed")
