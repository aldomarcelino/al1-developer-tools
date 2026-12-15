# CV Studio

CV Studio runs at `/tools/cv-builder`. It uses the same document model for the editable canvas, rendered template thumbnails, clean preview, and exporters. The gallery and document library stay on the tool page. The editor opens in a full-viewport dialog with desktop sidebars and mobile bottom panels.

## Implementation map

- `features/cv-builder/lib/studio.ts` defines the version 2 document, design settings, safe rich-text subset, and migration from the version 1 draft. `lib/cv.ts` is the legacy parser.
- `features/cv-builder/lib/templates.ts` registers Essential, Harvard Style, Oxford Style, Graduate, Internship, Developer, Executive, Career Switch, Academic, Minimal, Modern, and Creative. Registry entries control column structure, header styling, default section order, typography, and photo availability. Switching templates keeps the document contents and visibility settings. The template order can be applied separately.
- `features/cv-builder/components/studio-gallery.tsx` renders live thumbnails as they approach the viewport. `cv-workspace.tsx`, `studio-panels.tsx`, `studio-paper.tsx`, `studio-copy.ts`, and the workspace CSS implement the editor, localized controls, and document rendering.
- `features/cv-builder/lib/pagination.ts` packs measured document blocks into A4 or US Letter pages. The clean preview and PDF renderer split oversized rich-text blocks at measured text boundaries and preserve supported inline markup.
- `features/cv-builder/lib/studio-review.ts` contains the local readiness checks and exact keyword matcher.
- `features/cv-builder/lib/studio-storage.ts` manages the local library. The existing draft migrates to the library only after the new version writes successfully. `lib/browser/tool-storage-keys.ts` and `features/settings/lib/local-data.ts` connect the library to **Manage local data**.
- `features/cv-builder/lib/print-cv.ts` prints clean HTML pages with selectable text and supported browser links. `studio-export.ts` creates editable Word paragraphs, headings, lists, and links. Text and JSON export use the canonical model.
- `config/tools.json`, Indonesian tool copy, and the tool metadata and guides retain the existing route and describe the upgraded workflow.

## Compatibility and trade-offs

There are no new runtime dependencies. Word export loads the existing `docx` package on demand. PDF uses the browser’s **Save as PDF** print destination. Font embedding and printed link behavior depend on the browser and its available fonts. Word uses a single-column layout and lets Word paginate, so it can differ from the canvas. Photo placement is available in the supported visual templates and print output.

Inline editing uses the browser’s HTML editing commands with a local allowlist for pasted markup. Undo operates within the active field and across committed document edits. The canvas keeps an oversized active block together while editing and shows a notice. Clean preview and PDF can reflow that block across pages. Layout and editing interactions were verified in Chromium.

## Regression checks

Run `npm run test:cv-studio` with the app running. The script accepts `QA_CV_ORIGIN`, `QA_CV_ARTIFACTS`, `QA_PLAYWRIGHT_PATH`, and `QA_CHROMIUM_EXECUTABLE`. It exercises gallery filters and realistic samples, direct editing and formatting, Japanese IME composition, template switching and hidden sections, local library storage and migration, mobile and dark mode, Word XML, print pagination, and PDF text extraction. It writes screenshots and sample Word/PDF files to the artifact folder.
