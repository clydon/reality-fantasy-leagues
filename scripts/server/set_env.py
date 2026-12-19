# python3 set_env.py <KEY> <file> <quote|bare> : sets one setting in a settings file from a value on stdin, never printed
# (docs/DEPLOY.md, Settings). Replaces KEY's line or adds it, keeps <file>.bak-<date> (root only) the first time each day, and keeps
# the file's owner and permissions. Used by set-setting.ps1, and to move a value from one machine to another through a pipe.
import sys, re, shutil, os, datetime
key, path, style = sys.argv[1], sys.argv[2], sys.argv[3]
if not re.fullmatch(r"[A-Z][A-Z0-9_]*", key):
    sys.exit(f"{key}: not a setting name")
# A byte-order mark first (Windows PowerShell's pipe adds one) isn't whitespace to Python's strip(): take it off, or the value
# keeps an invisible first character (2026-12-18: seven settings went in as "\ufeffon").
v = sys.stdin.read().lstrip("\ufeff").strip()
if not v or "\n" in v:
    sys.exit(f"{key}: no usable value came in; nothing written")
if style == "quote" and ('"' in v or "\\" in v):
    sys.exit(f"{key}: the value has quotes or backslashes; nothing written")
line = f'{key}="{v}"' if style == "quote" else f"{key}={v}"
s = open(path).read()
bak = f"{path}.bak-{datetime.date.today()}"
if not os.path.exists(bak):
    shutil.copy2(path, bak); os.chown(bak, 0, 0); os.chmod(bak, 0o600)
new, n = re.subn(rf"^{re.escape(key)}=.*$", lambda m: line, s, flags=re.M)
if n == 0:
    new = s + ("" if s.endswith("\n") else "\n") + line + "\n"
with open(path, "w") as f:
    f.write(new)
print(f"{key} {'replaced' if n else 'added'} in {path}")
