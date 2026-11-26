# GitHub repository and Pages

Repository: https://github.com/Sparkmonster/genome-anomaly-lab

Expected Pages address after successful deployment:
https://Sparkmonster.github.io/genome-anomaly-lab/

## Publishing configuration

In the GitHub repository, open **Settings → Pages → Build and deployment** and select
**GitHub Actions** as the source. The tracked `.github/workflows/pages.yml` workflow
tests and builds on pushes to `main`, then deploys the generated viewer artifact.
The workflow can also be run manually from the Actions tab. A repository push and
a successful Pages deployment are separate steps; deployment is not yet verified.

The workflow installs the exact Three.js version from `web/dna-helix/package-lock.json`
using `npm ci`. It copies only the viewer's required files and Three.js modules into
an ignored `dist/` folder, changing the generated import map to `./vendor/three/`.
The Three.js MIT license is retained in that artifact. `node_modules/` stays untracked.
All viewer URLs remain relative, so `/genome-anomaly-lab/` does not break module or JSON loading.
There are no CDN dependencies or custom tokens required by the workflow.

Only the viewer artifact is deployed as the website. The notebooks, reports, and public
reference data remain available in the repository without being copied into the website.
The existing project structure and main README are retained.

## Local deployment build

From `web/dna-helix`:

```text
npm ci --ignore-scripts
npm test
npm run build
npm run check:pages
```

From the repository root, preview the deployment artifact with:

```powershell
.\.venv\Scripts\python.exe -m http.server 8000 --bind 127.0.0.1 --directory web/dna-helix/dist
```

The existing `Start-DNA-Viewer.cmd` continues to serve the development viewer.
Generated `dist/` files are not committed; GitHub Actions rebuilds them from source.
The build refuses unexpected existing files in its output rather than deleting or publishing them.

## First upload and subsequent updates

Before the initial push, review the staged file inventory and security/size checks.
The initial push requires the project owner's explicit confirmation. Never force-push.
Re-fetch before pushing: if a remote commit appears, review and integrate it before proceeding.
There was no remote `.gitignore` or history at the initial inspection; retain and merge any
remote files that appear later, rather than replacing them blindly.

For later phase updates, review changes, run relevant tests, commit, and push normally.
The workflow then rebuilds the viewer automatically. No repository license has been
added; the owner's choice to leave the project unlicensed is preserved. Third-party
licenses and scientific attribution remain applicable to their respective materials.
