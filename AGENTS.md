<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Scroll boundaries

Keep native scrolling wherever content can overflow. Use `overscroll-none` on intentional scroll containers to prevent edge bounce and scroll chaining. Mark fixed-height guest screens with `data-guest-viewport` to pin the shell and block panning on its stationary controls while preserving pinch zoom. Leave document scrolling available on pages that grow with their content.
