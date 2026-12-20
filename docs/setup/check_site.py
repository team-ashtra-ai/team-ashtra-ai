from pathlib import Path
from bs4 import BeautifulSoup

root = Path(__file__).resolve().parents[2]
redirects = {}
for line in (root / '_redirects').read_text(encoding='utf-8').splitlines():
    fields = line.split()
    if len(fields) >= 2 and not fields[0].startswith('#') and '*' not in fields[0]:
        redirects[fields[0]] = fields[1]
missing = []
ignored = {'.git', 'node_modules', '.tmp', 'docs', 'screenshots'}
files = [f for f in root.rglob('*.html') if not any(part in ignored for part in f.relative_to(root).parts)]
for f in files:
    soup = BeautifulSoup(f.read_text(encoding='utf-8'), 'html.parser')
    for tag, attr in [('a', 'href'), ('img', 'src'), ('script', 'src'), ('link', 'href')]:
        for node in soup.find_all(tag):
            value = node.get(attr, '')
            if not value or value.startswith(('http:', 'https:', 'mailto:', 'tel:', '#', 'data:')):
                continue
            value = value.split('#')[0].split('?')[0]
            if value in redirects:
                value = redirects[value]
            target = (root / value.lstrip('/')) if value.startswith('/') else (f.parent / value)
            if value.endswith('/'):
                target = target / 'index.html'
            if not target.exists():
                missing.append((str(f.relative_to(root)), value))
print(f'HTML files: {len(files)}')
if missing:
    print('Missing references:')
    for item in missing:
        print(item)
    raise SystemExit(1)
print('All local links, redirects and assets resolve.')
