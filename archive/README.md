# Website archive

The live site builds without this directory. Nothing here is copied into the public site. The archived Astro examples still import shared code from the main project and are kept for reference.

- `prototypes/` contains the standalone Chromecast card studies.
- `public/` holds the favicon comparison, unused icon and social card source.
- `src/` holds the Astro prototype routes, alternate résumé layouts, retired components, scripts, CSS and brand artwork. Paths mirror the original site structure.
- `scripts/` contains the PDF design generator and print styles. Generated reviews in `resume-review/` are ignored by Git.

## Regenerate the PDF proofs

Use Node 24 and Google Chrome. Run these commands at the repository root after installing the website dependencies with `npm ci`.

```sh
npm ci --prefix archive
npm run --prefix archive resume:review
npm run --prefix archive resume:review -- --monogram
```

These commands only write local proofs. The About page serves the approved Monogram PDF and the Timeline page serves the original PDF, both from the main site's `public/` directory.
