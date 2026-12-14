# Context Portability Checkup

Small browser-only utility for a first-pass structural review of agent project files.

## What it checks

- Finds AGENTS.md files and checks for readable Markdown structure.
- Checks SKILL.md frontmatter for the required name and description fields.
- Parses common JSON configuration files and looks for a few general MCP/plugin markers.
- Flags likely machine-specific paths for a person to review.
- Downloads a Markdown report containing filenames and findings, never file contents.

## Privacy and limits

Files are read in browser memory. The app makes no API calls and does not upload or persist file contents. The current version accepts individual text files, folders, and drag-and-drop; ZIP archives are not supported. Files are limited to 5 MB each and 20 MB total.

This is a structural check, not a compatibility or security guarantee. Vendor-specific manifest schemas and runtime behavior are not validated. The report explicitly marks those areas for manual review.

## Run locally

Serve this folder with any static HTTP server. For example, from PowerShell:

    py -m http.server 4174

Then open http://127.0.0.1:4174.

## Deploy readiness

The folder contains a Vercel static-site configuration and security headers. Deployment and public repository creation are intentionally left for the release approval step.

## Sources behind the MVP

- Interoperable Context letter: https://interoperable-context.org/letter
- Agent Skills overview: https://agentskills.io/home
- AGENTS.md format: https://agents.md/
