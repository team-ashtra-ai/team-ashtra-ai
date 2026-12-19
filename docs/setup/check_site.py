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
        if not target.resolve().is_relative_to(root) or not target.is_file():
            missing.append((str(page.relative_to(root)), url))
print(f'HTML files: {len(files)}')
if missing:
    print('Missing references:', *missing, sep='\n')
    raise SystemExit(1)
print('All local links and assets resolve.')
