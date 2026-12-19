"""Regression tests for an isolated archive and negative release checks."""
import tempfile
import unittest
from pathlib import Path
from acceptance import create, restore, validate
from build import build


class Release(unittest.TestCase):
    def test_recovery(self):
        with tempfile.TemporaryDirectory() as tmp:
            bundle=Path(tmp)/'package'
            result=create(bundle)
            self.assertFalse(result['production_approved'])
            self.assertEqual(result['fresh_directory_restore'],'passed')
            self.assertEqual(result['distinct_descriptions'],208)
            self.assertEqual(result['equivalent_pairs'],54)
            self.assertEqual(result['breadcrumbs'],206)
            self.assertEqual(result['rss_entries'],50)
            archive=bundle/'review.zip'
            archive.write_bytes(archive.read_bytes()+b'changed')
            target=Path(tmp)/'recovered'
            with self.assertRaisesRegex(ValueError,'digest mismatch'):restore(bundle,target)
            self.assertFalse(target.exists())

    def test_regressions(self):
        with tempfile.TemporaryDirectory() as tmp:
            site=Path(tmp)/'candidate'
            routes=build(site)
            page=site/'index.html'
            original=page.read_text()
            for before,after in [('noindex,nofollow','index,follow'),('href="#main"','href="#missing"'),
                                 ('og:locale','lost'),('class="skip"','class="missing"')]:
                page.write_text(original.replace(before,after))
                with self.assertRaises(ValueError):validate(site,routes)
            page.write_text(original)
            (site/'school.js').write_bytes(__import__('os').urandom(13000))
            with self.assertRaisesRegex(ValueError,'js'):validate(site,routes)


if __name__=='__main__':unittest.main()
