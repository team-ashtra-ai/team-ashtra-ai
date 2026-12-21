# ASH-TRA

[ash-tra.com](https://ash-tra.com/) is served as static HTML from the root of `main` by Cloudflare Pages. The [maintainer guide](project002/PUBLIC-SCHOOLS.md) covers bilingual content, branding, page generation and verification. The [mission tracker](docs/visual-transformation/mission-tracker.md) records previous work.

Use Node 22 or 24, Python 3.11+ and a local virtual environment. From the repository root run the following commands.

```sh
python3 -m pip install -r project002/requirements.txt
npm ci
npm run public:build
npm run public:check
npm run check
npm run test:forms
npm start
```

Open [localhost:8080](http://localhost:8080/). Serve only on a trusted development machine. Pages applies the production redirects and security headers. The local preview does not enforce them.

Edit the sources under `project002/`, the shared identity assets under `assets/brand/` and business data under `assets/data/`. Commit the rebuilt output with its sources. No Node or Python runtime is required in production. The protected intake and Campus use the existing Supabase services. Keep credentials and student records out of the checkout.

After deployment compare [/release.json](https://ash-tra.com/release.json) and the versioned assets with the committed release. To roll back, revert the release commit on `main` and verify the resulting Pages deployment.
