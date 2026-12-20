"""Verify repository HTML references using the standard library."""
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urlsplit


class References(HTMLParser):
    def __init__(self):
        super().__init__()
        self.urls = []

    def handle_starttag(self, tag, attrs):
        attr = {'a':'href', 'img':'src', 'script':'src', 'link':'href'}.get(tag)
        if attr and (url := dict(attrs).get(attr)):
            self.urls.append(url)


root = Path(__file__).resolve().parents[2]
ignored = {'.git','project002','node_modules','.tmp','docs','screenshots','.pages-dist','.venv'}
missing = []
redirects = {}
redirect_file = root / '_redirects'
if redirect_file.exists():
    for line in redirect_file.read_text(encoding='utf-8').splitlines():
        parts = line.split()
        if len(parts) >= 2 and not any(mark in parts[0] for mark in ('*', ':')):
            redirects[parts[0]] = parts[1]

def local_file(path):
    target = root / path.lstrip('/')
    if path.endswith('/') or not target.suffix:
        target = target / 'index.html'
    return target

files = [p for p in root.rglob('*.html') if not ignored.intersection(p.relative_to(root).parts)]
for page in files:
    refs = References()
    refs.feed(page.read_text(encoding='utf-8'))
    for url in refs.urls:
        parsed = urlsplit(url)
        if parsed.scheme or parsed.netloc or not parsed.path:
            continue
        path = unquote(parsed.path)
        target = (root if path.startswith('/') else page.parent) / path.lstrip('/')
        if path.endswith('/'):
            target = target / 'index.html'
        if target.resolve().is_relative_to(root) and target.is_file():
            continue
        destination = redirects.get(path)
        if destination and destination.startswith('/'):
            redirected = local_file(destination)
            if redirected.resolve().is_relative_to(root) and redirected.is_file():
                continue
        missing.append((str(page.relative_to(root)), url))
print(f'HTML files: {len(files)}')
if missing:
    print('Missing references:', *missing, sep='\n')
    raise SystemExit(1)
print('All local links and assets resolve.')
