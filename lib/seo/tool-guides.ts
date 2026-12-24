import type { ToolSlug } from "./tool-metadata";

export type ToolGuide = {
  steps: readonly [string, string, string];
  example?: string;
  result: string;
  related?: readonly ToolSlug[];
};

// Visible, server-rendered instructions. Examples describe actual tool workflows.
export const toolGuides = {
  "color-palette": {
    steps: [
      "Edit any color in Manual mode, or choose Automatic to generate a recommendation based on your mood.",
      "Lock colors you want to keep and check how your palette looks on the website and dashboard previews.",
      "Check text contrast, then copy the color values or CSS variables.",
    ],
    example: "Set Primary to #6750A4, select Calm, and choose Match primary.",
    result: "Six editable color roles and CSS variables ready to use in your project.",
    related: ["color-tools"],
  },
  "habit-tracker": {
    steps: [
      "Start with an editable template or create a habit and choose a schedule you can keep.",
      "Check in from Today or the weekly calendar. Record actual values for measurable habits and use the calendar to correct earlier entries.",
      "Review eligible days in Insights. If a day is missed, try the next check-in or adjust the target. Download a JSON backup in Settings.",
    ],
    example:
      "Choose the Study session template, set a 30-minute target, and record 20 minutes today.",
    result:
      "Today shows partial progress. Your streak advances only once the daily target is met.",
    related: ["pomodoro", "timer", "class-schedule-maker", "notes"],
  },
  "latex-editor": {
    steps: [
      "Edit the lab report template or open a UTF-8 .tex file.",
      "Compile the source with pdfLaTeX and review the preview or error log.",
      "Download the compiled PDF and save the .tex file for future edits.",
    ],
    example:
      "Use the Hooke’s law report to see section headings, a numbered equation, and a measurement table.",
    result:
      "A typeset PDF generated in your browser. The LaTeX source can be downloaded separately.",
    related: ["scientific-calculator", "markdown-to-pdf", "pdf-compressor"],
  },
  "linkedin-carousel-maker": {
    steps: [
      "Choose a template or paste a draft and review the slide split.",
      "Edit the content, keep one main idea on each slide, and review the preview on a narrow screen.",
      "Download the PDF and add it to your LinkedIn post as a document. Copy the document title and caption from the publishing panel.",
    ],
    example:
      "Open Developer Mode for a cover, a code example, a comparison, and a closing slide.",
    result:
      "A document with one page per exported slide, ready to review and upload to LinkedIn.",
    related: [
      "code-to-image",
      "markdown-editor",
      "image-compressor",
      "image-resizer",
      "pdf-compressor",
      "pdf-merge-split",
      "color-tools",
      "qr-code-generator",
      "caption-formatter",
    ],
  },
  "caption-formatter": {
    steps: [
      "Paste a caption draft.",
      "Enter extra hashtags and check the preview.",
      "Copy the result into your social app.",
    ],
    example:
      "Paste a caption ending in #Campus, then enter campus, StudentLife as extra hashtags.",
    result:
      "The original hashtag remains in the caption and #StudentLife appears on its own line.",
    related: ["utm-link-builder", "character-counter", "image-resizer"],
  },
  "utm-link-builder": {
    steps: [
      "Paste the full destination URL.",
      "Fill in the campaign source, medium, and name.",
      "Copy the tagged URL into your post or newsletter.",
    ],
    example:
      "Use instagram as the source, social as the medium, and campus-event as the campaign.",
    result:
      "The URL includes the corresponding UTM parameters and retains existing unrelated parameters.",
    related: ["caption-formatter", "qr-code-generator", "base64-url"],
  },
  "cv-builder": {
    steps: [
      "Choose a template or open a locally saved CV.",
      "Edit the content on the page and use the Sections, Design, and Review panels.",
      "Download Word or open the print dialog to save the CV as PDF.",
    ],
    example: "Add a campus project under Projects and describe one concrete result.",
    result: "A CV in the selected template with the visible sections you filled in.",
    related: ["word-to-pdf", "pdf-compressor", "pdf-merge-split"],
  },
  "job-application-tracker": {
    steps: [
      "Add an application with the company name and position, or load sample data to explore the workspace.",
      "Move cards across stages on the Kanban board or switch to List view, and schedule interviews or assessment deadlines inside each application.",
      "Review upcoming actions, export calendar events as .ics, and check Insights to measure response and conversion rates.",
    ],
    example:
      "Add a Frontend Engineer application, move it from Applied to Screening, and schedule an HR call with a 7-day follow-up reminder.",
    result:
      "Your pipeline, upcoming calendar, and recruitment funnel update automatically while keeping all records private in your browser.",
    related: ["cv-builder", "pdf-compressor", "pdf-merge-split"],
  },
  "interview-preparation-studio": {
    steps: [
      "Create an interview project with the company, role, and optional job description (or import from Job Application Tracker).",
      "Draft structured answers using STAR, CAR, PREP, or PATO in the Answer Workshop and link reusable experiences from your Personal Story Bank.",
      "Run timed text, audio, or video mock interviews, review your notes, and export a PDF Preparation Pack or Cheat Sheet.",
    ],
    example:
      "Create a Frontend Developer project, paste the job description to get recommended questions, draft a STAR story, and complete a 15-minute mock session.",
    result:
      "A personalized interview preparation notebook, practice history, and printable PDF pack saved privately on your device.",
    related: ["job-application-tracker", "cv-builder", "ats-resume-checker"],
  },
  "content-planner": {
    steps: [
      "Create a workspace from a preset or load the sample creator workspace.",
      "Capture ideas in the Idea Bank, balance content pillars, and schedule posts on the editorial calendar or production Kanban board.",
      "Draft scripts in the editor, spawn linked derivative drafts in the Repurposing Studio, and log manual 24h or 7d snapshots in Analytics.",
    ],
    example:
      "Start a LinkedIn Growth workspace with 3 pillars, capture a case-study idea, and repurpose the finished carousel into a short video draft and Instagram image card.",
    result:
      "Synced editorial calendar, production board, repurposing relationship tree, and portable CSV, PDF, ICS, or JSON exports.",
    related: [
      "linkedin-carousel-maker",
      "teleprompter",
      "caption-formatter",
      "utm-link-builder",
    ],
  },
  "assignment-tracker": {
    steps: [
      "Capture an assignment immediately using Quick Add or import subjects from Class Schedule Maker.",
      "Review Today's Focus to see deadline slack warnings, break down large papers with templates, and preview a realistic study plan.",
      "Track focused study sessions, confirm actual upload dates separately in Submission Tracker, and export PDF, CSV, ICS, or JSON backups.",
    ],
    example:
      "Add a CS204 Programming Lab with a 4-hour estimate due tomorrow, break it into 3 subtasks, and schedule evening study sessions around existing classes.",
    result:
      "Synchronized Today's Focus queue, List & Kanban board, Calendar, Workload Heatmap, and weighted subject grade summary stored locally.",
    related: [
      "class-schedule-maker",
      "pomodoro",
      "document-submission-assistant",
      "flashcard-maker",
    ],
  },
  "watermark-ktp-kk": {
    steps: [
      "Upload JPG, PNG, WebP, or PDF documents (or open the fictional sample KTP to test).",
      "Choose a purpose preset such as Lamaran kerja, enter the recipient name and date, and pick a layout like Diagonal or Repeated Pattern.",
      "Download the watermarked image, flattened PDF, or ZIP archive directly from your browser.",
    ],
    example:
      "Select Lamaran kerja, enter PT Contoh Indonesia, and choose Repeated Pattern at 25% opacity.",
    result:
      "A flattened image or PDF with the watermark permanently composited into the pixels and metadata stripped.",
    related: ["image-compressor", "pdf-compressor", "pdf-editor"],
  },
  "pas-foto-studio": {
    steps: [
      "Upload a portrait photo, capture directly with your camera, or try the synthetic sample portrait.",
      "Choose a size preset (2x3, 3x4, 4x6 cm, or custom), remove and replace the background color, and fine-tune framing and lighting.",
      "Download a single digital file (with optional KB size target) or arrange multiple copies on a 4R or A4 print-ready PDF sheet.",
    ],
    example:
      "Select 3x4 cm at 300 DPI, remove the background, apply #ff0000 red, and export a 4R sheet with 8 copies.",
    result:
      "A properly proportioned digital photo or print-ready sheet with EXIF metadata stripped.",
    related: ["image-compressor", "image-resizer", "watermark-ktp-kk"],
  },
  "graduation-thesis-planner": {
    steps: [
      "Choose an academic level, then enter your completed credits, required total, current semester, and credit limit.",
      "Compare workloads and add any thesis requirements confirmed by your university.",
      "Open milestone details from the roadmap or timeline to track progress and adjust dates.",
    ],
    example: "Try the S1 example with 96 out of 144 credits completed.",
    related: ["scientific-calculator", "notes", "markdown-to-pdf"],
    result:
      "Compare two estimates for credit completion and track the separate steps toward your thesis and academic clearance.",
  },
  "screen-recorder": {
    steps: [
      "Install Ramupod Companion in desktop Chrome and open the tab you want to record.",
      "Choose Record this tab in the extension popup. Controls start hidden; Alt+Shift+H toggles the on-page dock.",
      "Finish from the popup or with Alt+Shift+S, then review and download the video here.",
    ],
    example:
      "Demonstrate a three-step signup flow with a zoom on the final confirmation.",
    result:
      "Use the dock's zoom tool to focus on part of the page. Hide it again with Alt+Shift+H for a clean view; any visible dock, drawings, or camera bubble is included in the video.",
  },
  "image-compressor": {
    steps: [
      "Add JPG, PNG, WebP, or GIF images from your device.",
      "Choose an output format, quality, and optional resize settings.",
      "Compare the preview and encoded size, then download one result or a ZIP.",
    ],
    example:
      "Prepare a large JPG photo for a website by selecting WebP and a smaller width.",
    result:
      "A converted image with its measured output size. Compression savings depend on the source image and settings.",
  },
  "speech-to-text": {
    steps: [
      "Choose a recognition language in a browser that supports speech recognition.",
      "Allow microphone access and start dictation in a quiet environment.",
      "Stop recording, correct recognition errors, and copy or export the transcript.",
    ],
    example: "Dictate a short meeting summary and review names before sharing it.",
    result:
      "An editable transcript. Your browser may send audio to its recognition service; offline support is not guaranteed.",
  },
  "pdf-compressor": {
    steps: [
      "Choose or drop one PDF up to 50 MiB.",
      "Choose a compression level and select Compress PDF. Enter an upload limit if you want to check whether the result fits.",
      "Compare sizes and download the result. If the file stays the same size, you can download the original.",
    ],
    example:
      "Need to submit a PDF under 1 MB? Choose Balanced and enter 1 as the upload limit.",
    result:
      "Compare the original and compressed sizes. If the result is still too large, try Strong and check that the images are clear enough.",
    related: ["pdf-merge-split", "image-to-pdf", "pdf-to-image"],
  },
  "pdf-merge-split": {
    steps: [
      "Add the static PDF files you want to combine or split.",
      "Select and reorder pages, or choose Merge front & back scans to alternate between two source PDFs.",
      "Export a merged PDF or download selected pages as separate PDFs in a ZIP.",
    ],
    example: "Combine pages 1 and 3 of a report with a one-page cover sheet.",
    result:
      "A new PDF containing only the chosen pages, in the displayed order. Review the exported document before sharing it.",
  },
  "json-formatter": {
    steps: [
      "Paste a JSON document or open a local JSON file.",
      "Choose indentation and format the document, or minify it for compact output.",
      "Resolve any parse error, then copy or download the result.",
    ],
    example: '{"name":"Ramupod","tools":["JSON","PDF"]}',
    result:
      "Formatted JSON with readable indentation. Formatting does not validate your application's business rules.",
  },
  "text-to-speech": {
    steps: [
      "Enter the text you want to hear.",
      "Choose the language, preview a voice, and adjust the speed.",
      "Play the text, pause or resume as needed, and listen for wording you want to revise.",
    ],
    example: "Read a draft announcement aloud at a slower speed to check its phrasing.",
    result: "Listen to the generated speech or download it as a WAV file.",
  },
  "qa-bug-report": {
    steps: [
      "Start capture with the Ramupod Chrome extension before reproducing a bug.",
      "Open the captured evidence in the viewer and inspect requests and screenshots.",
      "Review redaction, add reproduction details, and export the report.",
    ],
    example:
      "Record a failed form submission and attach its HTTP status and reproduction steps.",
    result:
      "A report based on captured evidence. Missing bodies and redacted values remain explicit; review screenshots separately for secrets.",
  },
  "qr-code-generator": {
    steps: [
      "Choose a URL, text, or Wi-Fi payload.",
      "Enter the content and generate the QR code.",
      "Download PNG or SVG and scan it with a phone before printing.",
    ],
    example: "https://ramupod.com",
    result:
      "A QR code containing the website URL. A static code retains that exact address and does not track scans.",
  },
  "barcode-generator": {
    steps: [
      "Select a barcode format such as CODE 128 for inventory or EAN-13 for retail.",
      "Enter your value or switch to Bulk Generate for CSV or sequential batches.",
      "Customize bar dimensions, colors, and quiet zone, then download SVG, PNG, JPEG, PDF, or print labels.",
    ],
    example: "SKU-00001 (CODE 128) or 5901234123457 (EAN-13)",
    result:
      "A crisp vector or high-resolution barcode with automatic check-digit calculation and scan reliability checks.",
    related: ["qr-code-generator", "invoice-generator", "pdf-editor"],
  },
  "real-cost-calculator": {
    steps: [
      "Pick a calculation mode or product preset (Smartphone, Laptop, Motorcycle, Coffee Machine, or Custom).",
      "Enter the purchase price, ownership duration, expected usage, and optional recurring, maintenance, or resale values.",
      "Review the net ownership cost, cost per use, working hours required, break-even timeline, or export a shareable card or PDF.",
    ],
    example:
      "Rp15,000,000 smartphone over 3 years + Rp2,400,000 accessories & care - Rp4,500,000 resale = Rp12,900,000 net cost",
    result:
      "Transparent lifetime cost breakdown, monthly equivalent, cost per use, and side-by-side comparison across up to three options.",
    related: ["percentage-calculator", "invoice-generator", "unit-converter"],
  },
  "flashcard-maker": {
    steps: [
      "Create your first flashcards in Quick Create, load a curated template deck, or bulk-import CSV, TSV, or structured Q&A text.",
      "Study with interactive flip cards, spaced repetition ratings (Again, Hard, Good, Easy), written recall, multiple-choice quizzes, or matching games.",
      "Track upcoming reviews in Progress, print double-sided flashcards as a physical PDF, or export Anki-compatible TSV and JSON backups.",
    ],
    example:
      "Cloze: The process by which plants convert light into chemical energy is called {{photosynthesis}}.",
    result:
      "An interactive study deck with separate review states, quiz distractors, and print-ready duplex card sheets.",
    related: ["pomodoro", "class-schedule-maker", "citation-generator"],
  },
  "split-pptx": {
    steps: [
      "Upload a .pptx presentation to inspect its slides, dimensions, titles, notes, and embedded assets locally.",
      "Choose a split mode: Extract Selected Slides, Split by Range (such as 1-5, 6-10), Split Every N Slides, or Split All Slides.",
      "Download individual .pptx files or grab every split presentation in one ZIP archive.",
    ],
    example:
      "23-slide lecture deck split every 5 slides -> 5 valid PPTX files bundled in a ZIP.",
    result:
      "Valid .pptx files preserving each slide's layout, theme, notes, media, and hyperlinks.",
    related: ["merge-pptx", "pdf-merge-split", "zip-tool"],
  },
  "merge-pptx": {
    steps: [
      "Upload two or more .pptx presentations with matching slide dimensions (such as 16:9 Widescreen).",
      "Choose Merge Whole Decks to reorder entire files, or Custom Slide Merge to pick, reorder, and duplicate individual slides.",
      "Generate and download one combined .pptx presentation with preserved themes, masters, notes, and media.",
    ],
    example:
      "Intro (3 slides) + Chapter 2 (8 slides) -> Combined 11-slide PPTX with both slide masters preserved.",
    result:
      "A single structurally validated .pptx file ready to open in PowerPoint, Keynote, or Google Slides.",
    related: ["split-pptx", "pdf-merge-split", "zip-tool"],
  },
  "class-schedule-maker": {
    steps: [
      "Start from a blank timetable, choose an example semester, or import a CSV or pasted class list.",
      "Add courses and weekly sessions, check automatic overlap and SKS insights, and organize your week.",
      "Switch to Schedule Designer or Export to pick a template and download a phone wallpaper, printable PDF, or ICS calendar.",
    ],
    example:
      "Academic Writing (3 credits) on Monday 08:00-10:00 and Wednesday 13:00-15:00",
    result:
      "A conflict-checked weekly timetable with credit totals, free-time windows, and export-ready wallpaper or PDF files.",
    related: ["graduation-thesis-planner", "pomodoro", "notes"],
  },
  "citation-generator": {
    steps: [
      "Paste a DOI, ISBN, PMID, website URL, or article title into the universal lookup bar, or enter details manually.",
      "Review retrieved metadata, mark Indonesian single-name or institutional authors if needed, and choose your citation style.",
      "Copy the formatted bibliography, in-text citation, or footnote, or add references to a project and export DOCX, PDF, BibTeX, or RIS.",
    ],
    example: "10.1038/s41586-020-2649-2 (DOI) or 9780134685991 (ISBN)",
    result:
      "Standards-based CSL bibliography entries, parenthetical and narrative in-text citations, and quality completeness checks.",
    related: ["graduation-thesis-planner", "notes", "latex-editor"],
  },
  "svg-optimizer": {
    steps: [
      "Paste SVG markup or open a local SVG file.",
      "Adjust cleanup and precision settings while comparing the previews.",
      "Export the optimized SVG or choose a code format such as JSX.",
    ],
    example: "Clean up a design-exported icon, then export it as a React component.",
    result:
      "Sanitized SVG or component code. Check fine details after reducing precision, and use unique IDs for repeated gradient icons.",
  },
  "sql-formatter": {
    steps: [
      "Paste the SQL query you want to make readable.",
      "Choose indentation and keyword casing, then format or minify.",
      "Copy the result and review it in your database's own tooling.",
    ],
    example: "select id, name from users where active = true order by name;",
    result:
      "A query laid out for easier reading. No database connection is opened and the query is not executed.",
  },
  "curl-to-code": {
    steps: [
      "Paste a cURL command with its URL and request options.",
      "Select a target language or request library.",
      "Copy the generated code and review headers, credentials, and unsupported options.",
    ],
    example: "curl https://example.com/api/items",
    result:
      "Request code for your selected target. Generation does not contact the endpoint or run the request.",
  },
  "json-to-typescript": {
    steps: [
      "Paste a representative JSON response or object.",
      "Choose interfaces or type aliases and your field options.",
      "Generate the types and review them before adding them to your project.",
    ],
    example: '{"id":1,"name":"Ramupod","active":true}',
    result:
      "A type describing numeric id, string name, and boolean active. A sample cannot reveal every optional field or possible value.",
  },
  "json-yaml-converter": {
    steps: [
      "Choose JSON, YAML, or .env for the input and result. Use the same format to reformat.",
      "Paste a document or open a UTF-8 file, then convert it.",
      "Review validation messages and copy or download the output.",
    ],
    example: "APP_NAME=Ramupod\nPORT=3000",
    result: 'Converting .env to JSON yields {"APP_NAME":"Ramupod","PORT":"3000"}.',
  },
  "invoice-generator": {
    related: ["percentage-calculator", "pdf-editor", "pdf-merge-split"],
    steps: [
      "Choose Invoice to bill a client or Kwitansi to document a payment received.",
      "Enter the parties, document number, and date, then add the items and amounts.",
      "Review the total and download the A4 PDF.",
    ],
    example:
      "Add two photography sessions at Rp350.000 each and one editing service at Rp150.000.",
    result:
      "The PDF lists the parties and items and shows a total of Rp850.000 before any tax or discount.",
  },
  "zip-tool": {
    related: ["unzip", "hash-generator", "image-compressor"],
    steps: [
      "Add or drop the files you want to archive.",
      "Use the Bulk Rename Rules to preview prefix, suffix, replacement, or numbering changes.",
      "Review the updated filenames and download your new ZIP archive.",
    ],
    example: "Add camera images and use a project prefix plus sequence numbers.",
    result: "A ZIP containing the renamed copies with their original extensions.",
  },
  unzip: {
    related: ["zip-tool", "hash-generator", "image-compressor"],
    steps: [
      "Drop or select a ZIP archive up to 100 MiB to inspect its contents.",
      "Click any file to preview images, text, or PDFs on the right, or double-click a filename to rename it.",
      "Download individual entries or extract all supported files into a folder in a supported browser.",
    ],
    example:
      "Open a project ZIP, preview screenshots inside, and rename the one you need before downloading.",
    result:
      "Extracted files saved locally with your chosen filenames and intact folder structure.",
  },
  "csv-json-converter": {
    steps: [
      "Drop, choose, or paste CSV/TSV data (or switch to JSON → CSV mode).",
      "Inspect the paginated table, search or filter per column, and run cleaning actions with undo.",
      "Export the full cleaned dataset as CSV or JSON, or convert JSON arrays back to CSV.",
    ],
    example: 'id,name,phone\n00123,"Ari, Dev",08123456789',
    result:
      "A clean CSV or JSON dataset where leading zeros (00123) and phone numbers stay strings, and filters only affect the preview.",
  },
  "fake-data-generator": {
    steps: [
      "Choose a template or define the fields in your mock schema.",
      "Set a row count, locale, and optional null probabilities, then generate.",
      "Inspect the records and export the format your test fixture needs.",
    ],
    example:
      "Create 25 rows with an ID, a full name, and an email field for a table mockup.",
    result:
      "Synthetic records for development or demos. Generated identities and credentials are not real or security-grade values.",
  },
  "diff-viewer": {
    steps: [
      "Paste the original text on one side and the changed version on the other.",
      "Choose text or JSON comparison and adjust whitespace or case options.",
      "Review additions and removals in the side-by-side or unified result.",
    ],
    result:
      "Highlighted differences between the two inputs. Comparison does not merge the documents or decide which version is correct.",
  },
  "regex-tester": {
    steps: [
      "Enter a JavaScript regular expression and select its flags.",
      "Add test text and inspect the matches and capture groups.",
      "Try a replacement and verify it against representative input.",
    ],
    example: "Pattern: \\d+ · Flags: g · Text: Order 12, item 34",
    result:
      "The numeric sequences 12 and 34 match. Syntax and behavior follow JavaScript regular expressions.",
  },
  "background-remover": {
    steps: [
      "Choose, drop, or paste a JPG, PNG, or WebP photo.",
      "Compare the automatic cutout with the original. Keep the background transparent or pick a color.",
      "Download the result as a PNG at the source dimensions.",
    ],
    result: "A PNG of the main subject on a transparent or solid-color background.",
    related: ["image-resizer", "image-compressor", "pas-foto-studio"],
  },
  "image-resizer": {
    steps: [
      "Open a JPG, PNG, or WebP image and choose a crop area.",
      "Set an aspect ratio and output dimensions; lock proportions to avoid stretching.",
      "Generate the result, inspect the preview, and download your chosen format.",
    ],
    example:
      "Create a square profile image with a 1:1 crop and 512 × 512 output dimensions.",
    result:
      "An image at the requested dimensions. Enlarging a small source cannot restore missing detail.",
  },
  "heic-to-jpg": {
    steps: [
      "Add HEIC or HEIF photos from your device.",
      "Choose JPG and its quality setting, or PNG for lossless output encoding.",
      "Convert the photos and download successful results individually or as a ZIP.",
    ],
    example:
      "Convert phone photos to JPG before attaching them to a form that does not accept HEIC.",
    result:
      "Shareable still images. Photo metadata, Live Photo motion, and HDR information are not preserved.",
  },
  "image-to-pdf": {
    steps: [
      "Add JPG or PNG images and arrange them in page order.",
      "Choose a paper size, orientation, and margins.",
      "Generate the PDF and check its pages before downloading or sharing.",
    ],
    example: "Combine three receipt photos into one A4 PDF, one receipt per page.",
    result:
      "A PDF containing the selected images. Image-to-PDF conversion does not recognize text or make scans editable.",
  },
  "pdf-to-image": {
    steps: [
      "Open a PDF and wait for its pages to load.",
      "Choose JPG, PNG, or WebP and a rendering resolution.",
      "Preview the pages and download individual images or a ZIP archive.",
    ],
    example: "Export a PDF presentation as PNG images for slide thumbnails.",
    result:
      "Raster images of the rendered pages. Higher resolutions use more memory and do not add detail absent from the source.",
  },
  "word-to-pdf": {
    steps: [
      "Open a DOCX or supported legacy DOC document.",
      "Keep the original page settings or choose a paper size, orientation, and margins.",
      "Generate a PDF and inspect its page breaks and formatting.",
    ],
    example: "Convert a short DOCX letter into an A4 PDF for sharing.",
    result:
      "A PDF based on the browser rendering. Complex Word layouts, fonts, and legacy DOC formatting may differ from Microsoft Word.",
  },
  "image-to-text": {
    steps: [
      "Drop, select, or paste one or more JPG, PNG, or WebP images, then choose Indonesian, English, or both.",
      "Optionally rotate the image, select a specific crop area, or turn on grayscale, contrast, and noise reduction.",
      "Extract the text, review and edit it directly, then copy or download as TXT or DOCX.",
    ],
    example:
      "Paste a screenshot of a receipt, select only the itemized total area, and extract it to editable text.",
    result:
      "Editable text with line breaks and paragraph spacing preserved, confidence feedback, and local TXT or DOCX export.",
    related: ["pdf-to-word", "image-resizer", "text-cleaner"],
  },
  "pdf-to-word": {
    steps: [
      "Open a PDF. For a scan, turn on OCR and choose the language printed on the page.",
      "Keep the default DOCX layout to edit text line by line, or choose paragraph flow to rewrap text.",
      "Convert, download, and review the text and layout in your word processor.",
    ],
    example: "Extract the text of a report into DOCX so you can edit its paragraphs.",
    result:
      "The default DOCX places editable lines over the original graphics. The image-only layout preserves the page as a picture.",
    related: ["image-to-text", "word-to-pdf", "pdf-to-markdown"],
  },
  "markdown-editor": {
    steps: [
      "Write or paste Markdown into the editor.",
      "Check headings, lists, tables, and code blocks in the live preview.",
      "Review external links and images, then export your work.",
    ],
    example: "# Release notes\n\n- Fixed the export button\n- Added a JSON example",
    result:
      "A preview with a heading and a bullet list. External image URLs may contact their hosts when previewed.",
  },
  notes: {
    steps: [
      "Create a note with a descriptive title.",
      "Write your content with headings, lists, or checklists and wait for the saved indicator.",
      "Export a JSON backup so you can restore your notes later.",
    ],
    example: "Create a meeting note with Decisions and Next steps sections, then pin it.",
    result:
      "A note saved in this browser. It does not sync across devices, and clearing site data removes the local copy.",
  },
  "lorem-ipsum-generator": {
    steps: [
      "Choose paragraphs, sentences, or words and enter an amount.",
      "Choose whether to start with Lorem ipsum dolor sit amet, then select Generate text.",
      "Copy the result into your design or download it as a TXT file.",
    ],
    example: "Generate three paragraphs to test the layout of an article preview.",
    related: ["character-counter", "text-cleaner", "markdown-editor"],
    result:
      "Three blocks of sample text separated by blank lines, ready to paste into your mockup.",
  },
  "character-counter": {
    steps: [
      "Paste or type the text you want to measure.",
      "Compare character, word, line, and UTF-8 byte counts.",
      "Edit your text and watch the counts update before copying it.",
    ],
    example: "Hello world",
    result:
      "11 visible characters including the space, and 2 words. Emoji and combining marks can differ from JavaScript string length.",
  },
  "text-cleaner": {
    steps: [
      "Paste text containing inconsistent spacing, repeated lines, or mixed case.",
      "Choose the cleanup operations and a case style.",
      "Inspect the result before copying or downloading it.",
    ],
    example: "Convert Hello World to snake_case.",
    result:
      "hello_world. Cleanup operations run before case conversion, so review their combined effect.",
  },
  "jwt-decoder": {
    steps: [
      "Paste a JWT whose claims you want to inspect.",
      "Review the decoded header, payload, and any expiration information.",
      "Validate signatures and authorization separately in your own authentication system.",
    ],
    example:
      "Inspect whether a test token contains an exp claim and the expected audience.",
    result:
      "Readable token claims. A decoded token can still be forged, expired, or issued for a different application.",
  },
  "uuid-generator": {
    steps: [
      "Choose a UUID, password, or key format.",
      "Adjust the available length or format settings and generate a value.",
      "Copy it securely and store production secrets in a secret manager.",
    ],
    example: "Generate a UUID to use as a synthetic record ID in a test fixture.",
    result:
      "A newly generated random identifier. Generating another value does not retrieve the previous one.",
  },
  "hash-generator": {
    steps: [
      "Choose text input or a local file.",
      "Select SHA-256, SHA-384, or SHA-512 and generate the digest.",
      "Copy the digest or compare it with a checksum from a trusted source.",
    ],
    example: "SHA-256 of the UTF-8 text abc, with no newline.",
    result:
      "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad. Changing whitespace changes the digest.",
  },
  "base64-url": {
    steps: [
      "Choose Base64, Base64URL, URL encoding, or hexadecimal text.",
      "Select encode or decode and enter the source text.",
      "Inspect and copy the converted value.",
    ],
    example: "Encode Hello as Base64.",
    result: "SGVsbG8=. Encoding is reversible and does not encrypt the text.",
  },
  "cron-builder": {
    steps: [
      "Build or enter a numeric five-field cron expression.",
      "Choose the IANA timezone used for the preview.",
      "Read the explanation and check the next execution times before configuring your scheduler.",
    ],
    example: "0 9 * * 1-5",
    result:
      "09:00 Monday through Friday in the selected timezone. This tool previews dates and never schedules or runs a job.",
  },
  "timestamp-converter": {
    steps: [
      "Choose timestamp-to-date or date-to-timestamp conversion.",
      "Enter the value and confirm whether the timestamp unit is seconds or milliseconds.",
      "Compare UTC, local time, and ISO output before copying a result.",
    ],
    example: "Unix timestamp: 0 seconds",
    result:
      "1970-01-01T00:00:00.000Z in UTC. Its local calendar date and time depend on the timezone.",
  },
  "holiday-leave-planner": {
    steps: [
      "Choose a country, region, year, and working schedule.",
      "Explore holidays or enter your leave allowance to find useful dates.",
      "Save the vacations you want and export the plan to your calendar.",
    ],
    example: "Find a long weekend that uses at most one day of annual leave.",
    result:
      "Each result lists consecutive days away, holidays, and the exact working date to request.",
    related: ["date-calculator", "planner", "timezone-planner"],
  },
  "date-calculator": {
    steps: [
      "Choose date difference or add/subtract days.",
      "Open working day settings to choose a country, set your working week, or include either endpoint.",
      "Review the exclusions and copy the result.",
    ],
    example:
      "Add one business day to 23 December 2026 using Indonesia’s calendar with Cuti Bersama excluded.",
    result:
      "28 December 2026. The offset skips Cuti Bersama on 24 December, Christmas Day, and the weekend.",
    related: ["holiday-leave-planner", "planner", "timezone-planner"],
  },
  "timezone-planner": {
    steps: [
      "Choose a reference city and a local date and time.",
      "Add the cities whose times you want to compare.",
      "Inspect date changes and UTC offsets, or find a shared weekday work slot.",
    ],
    example: "Compare 09:00 in Jakarta with London before arranging a remote meeting.",
    result:
      "Local times for the same instant. London's offset can change with daylight saving, so choose the actual meeting date.",
  },
  "percentage-calculator": {
    steps: [
      "Choose percentage of a number, percentage change, or a discount calculation.",
      "Enter the two values required by that operation.",
      "Review and copy the result, checking which value is the original or base.",
    ],
    example: "What is 15% of 200?",
    result: "30. A 15% discount on 200 instead produces a final price of 170.",
  },
  "unit-converter": {
    steps: [
      "Choose length, weight, temperature, area, or data size.",
      "Enter the value and select its source and destination units.",
      "Read the result, swap units if useful, and copy the value.",
    ],
    example: "Convert 1 kilometer to meters.",
    result:
      "1,000 meters. For data sizes, decimal MB and binary MiB use different conversion factors.",
  },
  "color-tools": {
    steps: [
      "Enter an opaque HEX, RGB, or HSL color.",
      "Inspect its other representations or choose a second color for contrast.",
      "Copy a format and check the contrast result for your intended text size.",
    ],
    example: "Compare #191a15 text with a #ffffff background.",
    result:
      "A 21:1 contrast ratio. A passing color pair alone does not establish accessibility for an entire page.",
  },
  "ip-inspector": {
    steps: [
      "Open the tool to inspect available public-IP and browser information.",
      "Optionally enter another public IP or explicitly run the WebRTC candidate check.",
      "Review which service supplied each result and copy the information you need.",
    ],
    example: "Compare your public network address before and after changing networks.",
    result:
      "Information about the network exit point, not a precise personal location. Optional IP lookup and WebRTC checks contact external services.",
  },
  "pdf-to-markdown": {
    steps: [
      "Select or drop a PDF file from your device.",
      "Review the extracted Markdown and customize conversion options like page dividers or heading levels.",
      "Copy the formatted Markdown to your clipboard or download it as a .md file.",
    ],
    example:
      "Convert an architectural whitepaper PDF into a clean Markdown README for your GitHub repository.",
    result:
      "Structured Markdown text with headings (#, ##), bullet lists, bold and italic styling, ready for Obsidian, Notion, or LLM prompts.",
  },
  "pdf-editor": {
    steps: [
      "Select or drop a static PDF file up to 50 MB.",
      "Use the toolbar to insert text, highlight, whiteout, draw shapes, or stamp your signature.",
      "Review your edits, adjust page rotation or order, and click Export PDF to save.",
    ],
    example:
      "Fill out a PDF consent form and add a drawn signature before downloading it.",
    result:
      "A finalized, professional PDF document with all vector text, highlights, shapes, and signature stamps embedded directly into the file.",
    related: ["pdf-merge-split", "pdf-compressor", "pdf-to-image"],
  },
  "scientific-calculator": {
    steps: [
      "Type a math expression directly using your keyboard or click the interactive on-screen keypad.",
      "Switch between DEG and RAD angle modes, or toggle 2nd for inverse trigonometry and powers.",
      "Press Enter or = to calculate, view live preview results, and recall past expressions from the history tape.",
    ],
    example:
      "Compute sin(45) * sqrt(100) + ln(e^2) in degree mode with real-time live preview.",
    result:
      "Instant numerical evaluation formatted with high precision, automatic parenthesis balancing, and one-click copy to clipboard.",
    related: ["percentage-calculator", "unit-converter", "date-calculator"],
  },
  "markdown-to-pdf": {
    steps: [
      "Type or paste your Markdown in the editor, or upload an existing .md file.",
      "Select your preferred document theme (Modern, GitHub, Academic, or Minimal), paper size (A4, Letter), and margins.",
      "Review the live document sheet preview and click Download PDF or Print PDF to save your file.",
    ],
    example:
      "Transform a GitHub README or technical project specification into a beautifully formatted A4 PDF report with custom tables, code blocks, and headers.",
    result:
      "A clean, professional PDF document ready for printing, sharing, or archiving with zero server uploads.",
    related: ["pdf-to-markdown", "markdown-editor", "word-to-pdf", "pdf-editor"],
  },
  "html-playground": {
    steps: [
      "Write your HTML markup, CSS styles, and JavaScript in their respective editor panes.",
      "Watch the live preview update automatically as you type, with a short debounce delay.",
      "Open the console panel to inspect logs and errors, or copy your code to share it.",
    ],
    example:
      "Build a quick landing page prototype with a gradient background, flexbox layout, and a click counter button.",
    result:
      "A live, sandboxed preview of your HTML page with console output. Perfect for rapid prototyping and learning.",
    related: ["markdown-editor", "diff-viewer", "json-formatter"],
  },
  "code-to-image": {
    steps: [
      "Paste your code snippet or type directly into the editor and choose a programming language.",
      "Customize the theme, gradient background, padding, window frame, and line numbers.",
      "Copy the image directly to your clipboard or download high-resolution PNG, WebP, or SVG.",
    ],
    example:
      "Turn a TypeScript function or React component into an eye-catching card ready for Twitter, LinkedIn, or documentation.",
    result:
      "A high-resolution, pixel-perfect code snapshot image with beautiful syntax highlighting, elegant drop shadows, and window borders.",
    related: ["diff-viewer", "curl-to-code", "json-to-typescript"],
  },
  "screenshot-studio": {
    steps: [
      "Drop, choose, paste from clipboard, or hand off a PNG, JPG, or WebP screenshot from QA Bug Report.",
      "Draw arrows, highlight boxes, and solid censor boxes, then adjust padding, background, rounded corners, shadow, or browser frame.",
      "Export a full-resolution PNG where censor boxes permanently overwrite underlying pixels.",
    ],
    example:
      "Prepare a QA bug screenshot by pointing an arrow at a broken button, redacting user tokens with solid boxes, and exporting clean visual evidence.",
    result:
      "A crisp PNG at the screenshot's native resolution (plus padding and optional frame) with aligned annotations and irreversible pixel censoring.",
    related: ["qa-bug-report", "image-resizer", "code-to-image"],
  },
  "exif-viewer-remover": {
    steps: [
      "Drop, select, or paste JPEG, PNG, or WebP images.",
      "Review the metadata inventory or check the embedded Content Credentials.",
      "Choose which metadata blocks to remove, then review and download the verified result.",
    ],
    example:
      "Check a photo for GPS coordinates and remove the EXIF block before sharing it.",
    result:
      "A verified copy with selected metadata blocks removed and compressed image data preserved.",
    related: ["image-compressor", "image-resizer", "heic-to-jpg"],
  },
  "pdf-compare": {
    steps: [
      "Drop or choose the Original PDF and Revised PDF (or load the bundled sample PDFs).",
      "Review the comparison summary, smart-matched pages, and switch between Side-by-Side, Overlay, Swipe, Blink, Visual Diff, and Text Diff.",
      "Navigate detected changes and export a local PDF report, CSV diff list, or PNG snapshot.",
    ],
    example:
      "Compare two contract or proposal revisions to spot changed numbers, added clauses, inserted pages, and layout shifts.",
    result:
      "A clear page-by-page breakdown of text and visual differences with synchronized navigation and shareable local reports.",
    related: ["pdf-editor", "pdf-merge-split", "diff-viewer"],
  },
  "graphing-calculator": {
    steps: [
      "Enter one or more functions (such as f(x) = x^2 - 4, sin(x), or 1/(x-1)) in the expression editor and adjust parameter sliders.",
      "Pan, zoom, inspect roots and function intersections, or view the interactive table of values.",
      "Switch to Algebra, Calculus, or Calculator mode to simplify, factor, solve equations, differentiate, integrate, or check your answers.",
    ],
    example:
      "Plot f(x) = x^2 - 4 and g(x) = x + 2 to inspect their intersection points (-2, 0) and (3, 5), or verify a quadratic factorization.",
    result:
      "Interactive Cartesian graphs with exact or numerical roots, intersections, symbolic derivations, and exportable PNG, SVG, and CSV outputs.",
    related: ["scientific-calculator", "percentage-calculator", "unit-converter"],
  },
  pomodoro: {
    steps: [
      "Choose Focus, Short Break, or Long Break, or pick a routine preset such as Classic Pomodoro (25/5/15) or Deep Work (50/10/20).",
      "Click Start (or press Space) to begin the session; switch to Stopwatch or other tools anytime while the timer keeps running.",
      "Customize durations, alarm sounds, and browser notifications in the Settings dialog.",
    ],
    example:
      "Run four 25-minute Focus sessions with 5-minute Short Breaks in between, followed by a 15-minute Long Break.",
    result:
      "Timestamp-accurate focus cycles with visual progress, coordinated Web Audio alarms, and optional browser notifications.",
    related: ["stopwatch", "timer", "notes"],
  },
  stopwatch: {
    steps: [
      "Click Start (or press Space) to begin measuring elapsed time.",
      "Click Lap (or press L) while running to record split times and label each lap.",
      "Copy your lap summary or export all recorded laps as a CSV file.",
    ],
    example:
      "Track multiple sprint intervals, compare fastest and slowest splits automatically, and download stopwatch-laps.csv.",
    result:
      "Precise elapsed time and split history that survives tab switches and navigation.",
    related: ["timer", "pomodoro", "date-calculator"],
  },
  timer: {
    steps: [
      "Enter hours, minutes, and seconds, paste a duration like 5m or 10:00, or click a quick preset.",
      "Click Start and use +10s, +30s, +1m, or +5m controls anytime to extend the remaining time.",
      "Receive a Web Audio chime and optional browser notification when the countdown finishes.",
    ],
    example:
      "Start a 10-minute presentation countdown and add +1m on the fly if Q&A runs long.",
    result:
      "Reliable countdown tracking with tab-title updates, fullscreen mode, and cross-tab alarm deduplication.",
    related: ["pomodoro", "stopwatch", "timestamp-converter"],
  },
  planner: {
    steps: [
      "Add tasks to your Inbox or click Quick Add (N) to capture tasks and scheduled time blocks.",
      "Drag tasks onto the Daily or Weekly timeline, set your Top 3 Priorities, and review the workload bar.",
      "Open Print Studio to customize a printable PDF or PNG, or export JSON and ICS backups.",
    ],
    example:
      "Type 'Study Calculus tomorrow 2pm for 90 min' in Quick Add, drag it into your week, and export an A4 PDF planner.",
    result:
      "A clear, realistic schedule stored privately in your browser with zero account setup.",
    related: ["habit-tracker", "pomodoro", "class-schedule-maker"],
  },
  "ats-resume-checker": {
    steps: [
      "Upload a PDF, DOCX, or TXT resume (or paste resume text directly).",
      "Optionally paste a target job description to unlock keyword and requirement matching.",
      "Review your diagnostic breakdown, inspect 'What an ATS might read', and export a PDF report.",
    ],
    example:
      "Upload your CV and paste a Software Engineer job posting to spot missing skills and multi-column reading risks.",
    result:
      "An explainable compatibility breakdown, prioritized checklist, and extracted text preview processed locally.",
    related: ["cv-builder", "job-application-tracker", "pdf-to-markdown"],
  },
  "gpa-ipk-simulator": {
    steps: [
      "Choose your grading scale preset (Indonesian 4.0, AB/BC, Standard 4.0, or Custom).",
      "Enter your completed or planned courses by semester, or use Quick Target Simulation.",
      "Explore What-If scenarios, grade combinations, and course retake impacts, then export a PDF summary.",
    ],
    example:
      "Enter 60 completed credits at 3.25 GPA and 24 upcoming credits to see the exact required GPA and maximum achievable GPA.",
    result:
      "Clear cumulative GPA projections, trajectory charts, and actionable semester plans stored privately in your browser.",
    related: ["graduation-thesis-planner", "class-schedule-maker", "planner"],
  },
  "document-submission-assistant": {
    steps: [
      "Choose a starter template (Job, Scholarship, CPNS, University, or Custom) or paste submission requirements.",
      "Upload your documents individually or in bulk to validate formats, file sizes, page counts, and aspect ratios.",
      "Use built-in fixes (compress PDF, crop photo, convert format, auto-rename) and download your final ZIP package.",
    ],
    example:
      "Validate a 2.8 MB transcript against a 1 MB limit, compress it in one click, and export CompanyA_Application.zip.",
    result:
      "Verified, properly named submission files packaged into a clean ZIP locally in your browser.",
    related: ["ats-resume-checker", "pdf-compressor", "pas-foto-studio"],
  },
  "video-studio": {
    steps: [
      "Drop one or more video, audio, or image files, or choose a quick action to start.",
      "Trim, split, resize, crop, adjust speed, or add watermarks and subtitles on the non-destructive timeline.",
      "Open Export, choose MP4, WebM, GIF, or an audio format, and download the result locally.",
    ],
    example:
      "Import a screen recording, trim the first 3 seconds, resize to 9:16, and export a balanced MP4.",
    result:
      "A ready-to-share video rendered locally in your browser without server uploads.",
    related: ["screen-recorder", "video-compressor", "video-to-gif"],
  },
  "video-trimmer": {
    steps: [
      "Upload a video file to open the trimmer workspace.",
      "Drag the timeline trim handles or enter exact start and end timestamps.",
      "Choose Fast trim or Precise trim and export your clipped video.",
    ],
    example: "Set start to 00:05 and end to 00:25 on a 1-minute clip.",
    result: "A 20-second trimmed video downloaded directly from your browser.",
    related: ["video-splitter", "video-studio", "screen-recorder"],
  },
  "video-splitter": {
    steps: [
      "Upload the video you want to divide into segments.",
      "Choose equal parts or split every N seconds and review the segment list.",
      "Run Split Video Now and download individual parts or a combined ZIP.",
    ],
    example: "Split a 90-second lecture into 3 equal 30-second parts.",
    result: "Three sequentially named video files packaged in a ZIP archive.",
    related: ["video-trimmer", "video-merger", "video-studio"],
  },
  "video-merger": {
    steps: [
      "Upload two or more video clips to add them sequentially to the timeline.",
      "Reorder clips, trim edges, and choose Fit with padding or Fill crop.",
      "Click Export to combine all clips into a single MP4 or WebM file.",
    ],
    example: "Combine an intro clip and a screen recording into one 1080p MP4.",
    result: "One continuous video with normalized resolution and synchronized audio.",
    related: ["video-studio", "video-trimmer", "video-compressor"],
  },
  "video-compressor": {
    steps: [
      "Upload the video you want to shrink.",
      "Pick a quality preset (High, Balanced, Small) or enter a target size in MB.",
      "Click Compress & Export to compare before and after file sizes.",
    ],
    example: "Set a 25 MB target on a 60 MB screen recording.",
    result: "A smaller MP4 file with clear size reduction statistics.",
    related: ["video-studio", "video-converter", "video-resizer"],
  },
  "video-converter": {
    steps: [
      "Upload your source video (MP4, WebM, MOV, MKV, or AVI).",
      "Choose MP4, WebM, or GIF as the output format.",
      "Click Convert & Export to transcode locally in your browser.",
    ],
    example: "Convert a WebM screen recording to MP4 for mobile playback.",
    result: "A compatible MP4 file encoded locally without uploading.",
    related: ["video-to-gif", "video-compressor", "video-studio"],
  },
  "video-resizer": {
    steps: [
      "Upload a video and choose an aspect ratio or social preset.",
      "Select Fit with padding, Fill crop, or Stretch and pick a background style.",
      "Export your resized video at the chosen resolution.",
    ],
    example: "Resize a 16:9 landscape demo to 9:16 vertical with a blurred background.",
    result: "A vertical video ready for Reels, Shorts, or TikTok.",
    related: ["video-cropper", "video-studio", "video-compressor"],
  },
  "video-cropper": {
    steps: [
      "Upload a video to open the interactive crop editor.",
      "Drag the crop rectangle or use Rotate and Flip controls.",
      "Export the cropped and oriented video locally.",
    ],
    example:
      "Crop out browser tabs from a screen recording and rotate 90 degrees if needed.",
    result: "A cleanly framed video matching your crop selection.",
    related: ["video-resizer", "video-studio", "video-trimmer"],
  },
  "video-to-gif": {
    steps: [
      "Upload a short video or screen recording.",
      "Trim the range, pick 5 to 24 FPS, and toggle looping.",
      "Click Export GIF to generate a dithered animated GIF.",
    ],
    example: "Convert a 5-second bug reproduction into a 10 FPS looping GIF.",
    result: "A crisp animated GIF ready for GitHub issues or documentation.",
    related: ["screen-recorder", "qa-bug-report", "video-converter"],
  },
  "extract-audio": {
    steps: [
      "Upload a video file containing an audio track.",
      "Optionally trim the range and choose MP3, WAV, AAC, M4A, OGG, or FLAC.",
      "Click Extract & Download Audio to save the audio file.",
    ],
    example: "Extract a 192 kbps MP3 soundtrack from a recorded presentation.",
    result: "A standalone audio file decoded and encoded locally.",
    related: ["remove-audio", "video-studio", "screen-recorder"],
  },
  "extract-video-frames": {
    steps: [
      "Upload a video and choose Current frame, Every N sec, or N evenly spaced frames.",
      "Select PNG, JPG, or WebP output format.",
      "Download frames individually, as a ZIP, or open one in Image Compressor.",
    ],
    example: "Extract 5 evenly spaced PNG thumbnails from a product demo.",
    result: "High-resolution still images named with their exact timestamps.",
    related: ["image-compressor", "image-resizer", "screenshot-studio"],
  },
  "remove-audio": {
    steps: [
      "Upload the video whose audio you want to mute or remove.",
      "Keep Remove audio track on export checked.",
      "Click Export Video to save a silent video file.",
    ],
    example: "Strip background microphone noise from a UI demo recording.",
    result: "A clean video file with no audio stream.",
    related: ["extract-audio", "video-studio", "screen-recorder"],
  },
  "video-speed-controller": {
    steps: [
      "Upload a video clip and select a speed preset from 0.25x to 4x.",
      "Preview the new output duration and playback.",
      "Export the speed-adjusted video with pitch-preserved audio.",
    ],
    example:
      "Set playback speed to 1.5x to shorten a 60-second walkthrough to 40 seconds.",
    result: "A faster video with synchronized, natural-sounding audio.",
    related: ["video-trimmer", "video-studio", "video-to-gif"],
  },
  "video-watermark": {
    steps: [
      "Upload your video and add a text overlay or upload a PNG/JPG/WebP logo.",
      "Drag the watermark on the preview canvas and adjust opacity.",
      "Export the video with the watermark composited into the frames.",
    ],
    example: "Place a 75% opacity brand logo in the top-right corner.",
    result: "A watermarked video matching the preview layout.",
    related: ["video-studio", "subtitle-editor", "watermark-ktp-kk"],
  },
  "subtitle-editor": {
    steps: [
      "Upload a video and import an SRT or WebVTT file, or add segments manually.",
      "Edit text, shift timestamps, or search and replace across segments.",
      "Download SRT/VTT files or enable Burn subtitles into video on export.",
    ],
    example:
      "Import captions.srt, shift all timestamps by +0.5s, and burn them into an MP4.",
    result: "Updated subtitle files or a video with hardcoded captions.",
    related: ["video-studio", "video-watermark", "screen-recorder"],
  },
  "key-pair-generator": {
    steps: [
      "Choose an algorithm (Ed25519, ECDSA P-256/P-384, or RSA 2048/4096).",
      "Enter an optional OpenSSH key comment and pick OpenSSH, PEM, or JWK format.",
      "Click Generate Key Pair, then copy or download your public and private keys.",
    ],
    example: "Generate an Ed25519 SSH key pair for GitHub authentication.",
    result:
      "An OpenSSH public key, PKCS#8 private key, and SHA-256 fingerprint generated locally.",
    related: ["uuid-generator", "hash-generator", "jwt-generator"],
  },
  "totp-generator": {
    steps: [
      "Paste a Base32 secret or import an otpauth://totp/ URI, or generate a random secret.",
      "Review the issuer, account, digit count, and refresh period.",
      "Copy the live 6- or 8-digit TOTP code or scan the setup QR code.",
    ],
    example: "Paste a Base32 secret to verify 30-second 6-digit authenticator codes.",
    result: "A live countdown TOTP code and matching setup QR image.",
    related: ["qr-code-generator", "hash-generator", "key-pair-generator"],
  },
  "jwt-generator": {
    steps: [
      "Select a signing algorithm (HS256/384/512, RS256, or ES256).",
      "Edit the JSON header and payload claims, then supply an HMAC secret or generate a key pair.",
      "Click Sign JWT to produce and copy the signed token.",
    ],
    example: "Sign an HS256 token with sub and exp claims for local API testing.",
    result: "A standards-compliant three-part JWT signed in your browser.",
    related: ["jwt-decoder", "key-pair-generator", "base64-url"],
  },
  "subnet-calculator": {
    steps: [
      "Enter an IPv4 address and CIDR prefix such as 192.168.1.0/24.",
      "Inspect the network, broadcast, usable host range, and binary mask.",
      "Optionally split the network into smaller prefixes or expand/compress an IPv6 address.",
    ],
    example:
      "Split 192.168.1.0/24 into /26 subnets to see 4 networks of 62 usable hosts each.",
    result: "Complete IPv4 subnet breakdown and split table.",
    related: ["ip-inspector", "unit-converter", "hex-viewer"],
  },
  "chmod-calculator": {
    steps: [
      "Toggle Read, Write, and Execute permissions for Owner, Group, and Others.",
      "Optionally enable SetUID, SetGID, or Sticky Bit, or pick a preset like 755 or 600.",
      "Copy the resulting chmod command or check umask defaults.",
    ],
    example: "Select 600 for an SSH private key file.",
    result: "The exact chmod 600 command and -rw------- symbolic string.",
    related: ["key-pair-generator", "subnet-calculator", "hash-generator"],
  },
  "hex-viewer": {
    steps: [
      "Open any local file up to 20 MB to inspect its raw bytes.",
      "Browse 16-byte rows with hex and ASCII columns, or search for hex/text sequences.",
      "Click any byte to inspect UInt8, Int8, binary, UInt16, and UInt32 values.",
    ],
    example: "Search 89504E47 to verify the PNG magic header at offset 0x0.",
    result: "Instant byte-level inspection without uploading files.",
    related: ["base64-url", "hash-generator", "exif-viewer-remover"],
  },
  "xml-formatter": {
    steps: [
      "Paste raw XML into the editor.",
      "Check the live validation banner for any syntax errors.",
      "Click Format (2 or 4 spaces) or Minify and copy the output.",
    ],
    example: "Format a single-line Maven pom.xml or RSS feed into indented 2-space XML.",
    result: "Clean, validated XML output ready to copy.",
    related: ["json-formatter", "json-yaml-converter", "diff-viewer"],
  },
  "json-path": {
    steps: [
      "Paste your JSON document in the left editor.",
      "Choose JSONPath Query and enter an expression like $.store.book[*].title, or switch to Infer JSON Schema.",
      "Copy the matched values or generated Draft 2020-12 schema.",
    ],
    example: "Query $.store.book[*].price to extract all book prices into a JSON array.",
    result: "Filtered JSON results or a ready-to-use JSON Schema.",
    related: ["json-formatter", "json-to-typescript", "csv-json-converter"],
  },
  "favicon-generator": {
    steps: [
      "Upload a logo image or enter a 1-2 character monogram or emoji.",
      "Customize background color, text color, and corner radius.",
      "Click Download Favicon ZIP and copy the HTML head tags.",
    ],
    example: "Create a rounded #f6fa70 favicon set with letter R.",
    result:
      "A ZIP containing favicon.ico, PNG sizes 16-512px, Apple Touch icon, and site.webmanifest.",
    related: ["og-image-maker", "image-resizer", "svg-optimizer"],
  },
  "og-image-maker": {
    steps: [
      "Pick a color theme and enter your eyebrow badge, headline, subtitle, and domain.",
      "Preview the 1200x630 Canvas layout in real time.",
      "Export as PNG, WebP, or JPG for your HTML og:image meta tag.",
    ],
    example: "Design a 1200x630 release announcement card in Electric Lime.",
    result: "A crisp 1200x630 social preview image rendered locally.",
    related: ["favicon-generator", "code-to-image", "image-compressor"],
  },
  "css-clamp-calculator": {
    steps: [
      "Enter minimum and maximum sizes in px along with min and max viewport widths.",
      "Choose rem or px output and check the live scaling typography preview.",
      "Copy the generated clamp() formula into your stylesheet.",
    ],
    example: "Scale font size from 16px at 375px viewport to 40px at 1440px viewport.",
    result: "An accessible rem-based CSS clamp() expression.",
    related: ["unit-converter", "color-tools", "html-playground"],
  },
  "database-schema-designer": {
    steps: [
      "Start with a blank canvas, choose one of 12 starter database templates, or import SQL/DBML.",
      "Add tables and columns, then drag yellow column handles to connect Crow's Foot relationships.",
      "Run schema validation and export DDL SQL (PostgreSQL, MySQL, SQLite, SQL Server), DBML, PNG, SVG, or Markdown.",
    ],
    example:
      "Open the E-Commerce Store template, switch to Split View, and export PostgreSQL DDL.",
    result:
      "A validated relational schema with dependency-ordered CREATE TABLE statements and a full ERD diagram.",
    related: ["sql-formatter", "json-to-typescript", "diff-viewer"],
  },
  "research-citation-manager": {
    steps: [
      "Create a research project or explore the demo project, then add references via DOI, ISBN, BibTeX, RIS, or manual entry.",
      "Track reading status, attach PDFs for local reading and annotations, and write citation-aware research notes.",
      "Compare papers side by side in the Literature Review Matrix and export your bibliography in APA 7, IEEE, Chicago, or DOCX.",
    ],
    example:
      "Import 10 papers via DOI or BibTeX, fill methodology and findings in the Literature Matrix, and export an APA 7 bibliography.",
    result:
      "An organized, local-first academic workspace connecting your references, notes, chapters, and bibliography.",
    related: ["citation-generator", "graduation-thesis-planner", "gpa-ipk-simulator"],
  },
  teleprompter: {
    steps: [
      "Write or paste your script in Write mode, or import a TXT, Markdown, SRT, or VTT file.",
      "Switch to Rehearse to customize font size, scroll speed, reading guide, or Mirror mode.",
      "Optionally open Record mode, enable your camera and microphone, and export your clean video take.",
    ],
    example:
      "Paste a 3-minute presentation script, set Timed Delivery to 180 seconds, and rehearse with [PAUSE 3s] cues.",
    result:
      "Smooth, distraction-free script delivery with accurate timing logs and private local camera recording.",
    related: ["screen-recorder", "video-studio", "speech-to-text"],
  },
  "image-color-picker": {
    steps: [
      "Upload, drag and drop, or paste an image from your clipboard, or try the built-in sample image.",
      "Inspect exact pixels with the 1x1, 3x3, or 5x5 magnifier and copy HEX, RGB, HSL, OKLCH, or CMYK values.",
      "Refine the extracted palette with extraction modes, color locking, preview roles, WCAG contrast checks, and CSS, Tailwind, SVG, or PNG exports.",
    ],
    example:
      "Upload a photo or brand illustration, switch extraction mode to Vibrant with 6 colors, lock your primary accent, and export a PNG palette card or CSS variables.",
    result:
      "A curated, contrast-checked color palette with exact pixel coordinates and ready-to-use design tokens.",
    related: ["color-tools", "image-compressor", "image-resizer"],
  },
  "salary-offer-comparator": {
    steps: [
      "Choose Current Job vs New Offer or Compare Multiple Offers, or load the built-in Indonesian example.",
      "Enter base salary, gross/net status, work arrangement, deductions, and monthly work or commuting expenses.",
      "Review real monthly income, effective hourly pay, benefits, weighted priority scores, negotiation targets, and export a PDF or PNG summary.",
    ],
    example:
      "Compare an IDR 15,000,000 on-site offer with IDR 2,500,000 monthly commuting expenses against an IDR 13,000,000 remote offer with IDR 300,000 expenses.",
    result:
      "The remote offer delivers IDR 12,000,000/month in real income versus IDR 11,500,000/month on-site, a IDR 6,000,000 annual advantage.",
    related: ["job-application-tracker", "real-cost-calculator", "ats-resume-checker"],
  },
  "cover-letter-builder": {
    steps: [
      "Create a new cover letter or open the example to see a completed letter.",
      "Add your name, email, company, and role. Expand Experience and motivation to personalize the draft.",
      "Generate the draft, edit paragraphs directly in the preview, then save or download the letter.",
    ],
    example:
      "Open the Junior Frontend Engineer example to see how a recent graduate describes a campus project and its results.",
    result:
      "A clean, selectable-text PDF or editable DOCX cover letter that highlights your real projects without fabricating unsupported skills.",
    related: ["cv-builder", "ats-resume-checker", "job-application-tracker"],
  },
  "subtitle-studio": {
    steps: [
      "Upload a video or audio file, import an existing SRT/VTT/ASS subtitle file, or try the built-in sample project.",
      "Create and synchronize cues on the interactive waveform timeline, adjust styling presets, and run quality validation.",
      "Export clean SRT, VTT, ASS, or timestamped transcripts, or render burned-in subtitles into MP4 or WebM locally.",
    ],
    example:
      "Import a 00:00:02,000 to 00:00:05,000 SRT cue, shift timing by +1500 ms, apply the Accessible style preset, and export VTT.",
    result:
      "All cues shift cleanly to 00:00:03,500 - 00:00:06,500 while preserving the 3,000 ms duration across timeline, preview, and export.",
    related: ["video-studio", "screen-recorder", "video-compressor"],
  },
  "api-client": {
    steps: [
      "Choose an HTTP method and enter a target http:// or https:// endpoint URL, or click Import cURL.",
      "Optionally configure query Params, Headers, JSON/Text/Form Body, or Bearer/Basic/API Key Auth.",
      "Press Send (or Cmd/Ctrl+Enter) to inspect status, timing, size, syntax-highlighted JSON, raw output, and response headers.",
    ],
    example:
      "Send a GET request to https://jsonplaceholder.typicode.com/todos/1 or import a POST cURL snippet with a JSON body.",
    result:
      "A formatted 200 OK JSON response with timing, payload size, and copyable cURL/Fetch snippets without leaving your browser.",
    related: ["curl-to-code", "json-formatter", "jwt-decoder"],
  },
  "personal-journal-studio": {
    steps: [
      "Start writing freely, log an optional mood check-in from Overview, or choose from 10 guided journal templates.",
      "Organize reflections with tags and collections, explore your Mood Calendar and Year in Pixels, and review local insights.",
      "Enable optional AES-GCM vault encryption in Privacy & Vault, and download JSON backups, PDFs, or shareable Year in Pixels PNGs.",
    ],
    example:
      "Log a Calm mood check-in, write a Gratitude entry with three highlights, and preview a 1080 × 1350 Year in Pixels poster.",
    result:
      "Your entry autosaves locally to IndexedDB, updates your Mood Calendar and Year in Pixels immediately, and exports a clean PNG with zero private text.",
    related: ["habit-tracker", "planner", "notes", "pomodoro"],
  },
} as const satisfies Record<ToolSlug, ToolGuide>;
