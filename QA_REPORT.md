# QA Report — Context Portability Checkup

Date: 15 December 2026 (UTC+8)
Status: QA passed; public GitHub repository and Vercel production site are live.

## Scope

The prototype checks Markdown instruction files, Agent Skills frontmatter, common JSON configuration markers, and likely machine-specific paths. It intentionally does not claim vendor schema or runtime compatibility. Files are read in browser memory; the report contains file names and findings, not file contents.

## Results

- JavaScript syntax: node --check app.js passed.
- Vercel configuration: parsed as valid JSON.
- Local HTTP smoke check: http://127.0.0.1:4174/ returned HTTP 200.
- Sample audit: 4 sample files read; 5 ready findings and 2 manual-review findings; expected manual review is shown for vendor-specific schemas.
- Edge-case audit: malformed JSON was flagged; missing SKILL.md description and a machine-specific path were flagged for review.
- Report download: produced a Markdown blob named context-portability-report.md.
- Privacy surface: no external-origin resources loaded; no fetch, XMLHttpRequest, sendBeacon, eval, new Function, innerHTML, or dangerouslySetInnerHTML found.
- Layout: no horizontal overflow at mobile 375 px and desktop 1440 px viewports.

## Limits

- ZIP archives are not supported in this first version; choose files or a folder.
- The checks are structural and heuristic. Manifest formats vary by product, and runtime behavior must be tested in the destination agent.
- GitHub main is at commit 73732b4. The production URL returns HTTP 200 and serves the expected app title.
