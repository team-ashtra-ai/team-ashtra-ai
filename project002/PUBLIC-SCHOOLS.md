# Public schools

The 228 briefs remain a planning inventory. English is the active website language. The Portuguese School describes the subject being taught. The older translated sources remain available for future editorial review. The release redirects their public URLs temporarily.

Change the hourly tuition amount once in `project002/catalog.py` using `RATE`. Rebuild the site. The Pricing page resolves the rate and its calculator reads the same HTML data attribute. Keep all other pages and search cards free of price amounts. Use links to `/pricing/`.

Edit `navigation.json` for menus, hidden routes and the active notice. Set its start and expiry as ISO dates with time zones, choose gold, green or blue, and give a changed announcement a new ID. Edit `english.json` for school copy and `letters.json` for stories. The release step in `student_release.py` controls redirects, generated files and the public content boundary. Archived inputs are never a deployment directory.

Run the following in the complete repository before a release.

```sh
npm run public:build
npm run public:check
python3 project002/test_registry.py
npm run test:forms
node --check navigation.js
node --check requests.js
```

School enquiries and newsletter requests use Turnstile and the dedicated school intake. Only a valid 202 receipt indicates acceptance. Newsletter interest requires separate consent. A receipt does not prove delivery, subscription activation, confirmed scheduling or payment. Staff must verify receipt and the existing approved Resend process before relying on email delivery.

## Later Campus work

Keep new lesson content outside the static tree. Match verified payment to an active enrolment, grant access to the assigned course, check access on each file request and revoke it when the enrolment expires or is refunded. Test signed-out, pending, wrong-course, paid, refunded and expired accounts. Keep billing support available. Do not restore the retired public notebooks as a login overlay.
