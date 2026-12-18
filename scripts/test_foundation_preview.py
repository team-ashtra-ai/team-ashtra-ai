import importlib.util
import tempfile
import unittest
from pathlib import Path
from html.parser import HTMLParser

spec = importlib.util.spec_from_file_location("foundation", Path(__file__).with_name("build_foundation_preview.py"))
foundation = importlib.util.module_from_spec(spec)
spec.loader.exec_module(foundation)

class Links(HTMLParser):
    def __init__(self):
        super().__init__()
        self.links = []
    def handle_starttag(self, tag, attrs):
        if tag in ("a", "link"):
            self.links.append(dict(attrs).get("href", ""))

class FoundationTests(unittest.TestCase):
    def test_six_experiences_and_links(self):
        with tempfile.TemporaryDirectory() as tmp:
            out = Path(tmp)/"preview"
            manifest = foundation.build(out)
            self.assertEqual(len(manifest), 6)
            self.assertEqual(len({r["route"] for r in manifest}), 6)
            for row in manifest:
                page = out/row["route"].strip("/")/"index.html"
                source = page.read_text()
                self.assertIn('lang="'+row["locale"]+'"', source)
                self.assertIn('data-brand="'+row["brand"]+'"', source)
                self.assertIn("noindex,nofollow", source)
                parser = Links()
                parser.feed(source)
                for link in parser.links:
                    if link.startswith("/"):
                        target = out/link.lstrip("/")
                        if link.endswith("/"):
                            target = target/"index.html"
                        self.assertTrue(target.is_file(), link)
            self.assertIn("Disallow: /", (out/"robots.txt").read_text())
            with self.assertRaises(FileExistsError):
                foundation.build(out)

    def test_repository_output_rejected(self):
        with self.assertRaises(ValueError):
            foundation.build(foundation.ROOT/"preview")

    def test_unknown_route_rejected(self):
        with self.assertRaises(ValueError):
            foundation.route("unknown", "en")

if __name__ == "__main__":
    unittest.main()
