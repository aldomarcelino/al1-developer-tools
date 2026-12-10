# LinkedIn Carousel Maker

Open `/tools/linkedin-carousel-maker`. Start blank, choose a template, or paste a draft. Review the split before creating slides. Put `===` or `<!-- slide -->` on its own line to place manual slide breaks. Markdown headings, paragraphs, and horizontal separators have their own split modes. Use Content for writing and slide order, Design for the shared theme and slide controls, and Preview & export to inspect the result.

## Product references

| Reference | Pattern used in Ramupod |
| --- | --- |
| [Canva carousel templates](https://www.canva.com/templates/s/linkedin-carousel/) and [Adobe Express carousel templates](https://www.adobe.com/express/templates/linkedin/carousel) | Show coordinated slide previews before asking users to commit to a template. |
| [Figma export](https://help.figma.com/hc/en-us/articles/360040028114-Export-from-Figma-Design) | Treat the slide as the export unit and expose page order. Use structured layouts to keep the editing controls focused. |
| [Gamma social documents](https://gamma.app/explore/content/guides/using-ai-for-social-media-to-generate-high-quality-graphics) | Connect a written draft, visual theme, document preview, and export in one workflow. |
| [Taplio](https://carousell.taplio.com/) and [Contentdrips](https://contentdrips.com/features/linkedin-carousel-generator/) | Keep author identity and theme edits simple, with document export after preview. |
| [aiCarousels](https://www.aicarousels.com/) and [PostNitro](https://postnitro.ai/) | Give carousel authors a focused entry point and let them inspect the deck before downloading. |
| [Boostio identity](https://uweweigel.com/boostio/) and [Linearity Curve](https://www.linearity.io/curve/) | Use expressive flat geometry for the landing illustration and a neutral editing surface around the slide. |

The studio uses Canvas 2D for preview and export. It measures text using the selected font and the slide's design dimensions. Image cropping, shapes, and layer order also use that renderer. PDF export creates one page per included slide using a high-resolution image. Text in the PDF is rasterized. The editable source stays available as a project backup.

## Publishing and limits

LinkedIn accepts document posts up to 100 MB and 300 pages. Give the document a title and upload the exported PDF using the document option in the post composer. The 1080 × 1350 px Ramupod preset is a design recommendation. [LinkedIn upload instructions](https://www.linkedin.com/help/linkedin/answer/a519831)

Ramupod edits up to 60 slides and 16 elements per slide. A custom canvas can be 480–2400 px per side, up to 4 megapixels. Large export batches render sequentially and can be cancelled. Use a lower resolution or fewer slides if an export hits the browser memory limit. Export blocks when text cannot fit in the rendered area and identifies the affected slide.

Projects and brand kits are stored in IndexedDB. Download a JSON backup before clearing browser data. Imported media is limited to local PNG, JPEG, and WebP files, and the editor runs without sending the source text or images to a rendering service.

## Browser fixture

With Ramupod running locally and Playwright available, run `node scripts/linkedin-carousel-e2e.mjs`. The fixture creates a Developer Mode deck with code, mixed English and Indonesian text, an uploaded image, and a canvas shape. It writes the PDF, PNG, ZIP, project backup, and desktop and mobile screenshots to the system temporary directory. Set `QA_CAROUSEL_ARTIFACTS` to choose the output directory. The script also accepts `QA_CAROUSEL_ORIGIN`, `QA_PLAYWRIGHT_PATH`, and `QA_CHROMIUM_EXECUTABLE`.
