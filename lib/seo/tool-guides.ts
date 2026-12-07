import type { ToolSlug } from "./tool-metadata";

export type ToolGuide = {
  steps: readonly [string, string, string];
  example: string;
  result: string;
  related?: readonly ToolSlug[];
};

// Visible, server-rendered instructions. Examples describe actual tool workflows.
export const toolGuides = {
  "latex-editor": {
    steps: ["Edit the lab report template or open a UTF-8 .tex file.", "Compile the source with pdfLaTeX and review the preview or error log.", "Download the compiled PDF and save the .tex file for future edits."],
    example: "Use the Hooke’s law report to see section headings, a numbered equation, and a measurement table.",
    result: "A typeset PDF generated in your browser. The LaTeX source can be downloaded separately.",
    related: ["scientific-calculator", "markdown-to-pdf", "pdf-compressor"],
  },
  "caption-formatter": {
    steps: ["Paste a caption draft.", "Enter extra hashtags and check the preview.", "Copy the result into your social app."],
    example: "Paste a caption ending in #Campus, then enter campus, StudentLife as extra hashtags.",
    result: "The original hashtag remains in the caption and #StudentLife appears on its own line.",
    related: ["utm-link-builder", "character-counter", "image-resizer"],
  },
  "utm-link-builder": {
    steps: ["Paste the full destination URL.", "Fill in the campaign source, medium, and name.", "Copy the tagged URL into your post or newsletter."],
    example: "Use instagram as the source, social as the medium, and campus-event as the campaign.",
    result: "The URL includes the corresponding UTM parameters and retains existing unrelated parameters.",
    related: ["caption-formatter", "qr-code-generator", "base64-url"],
  },
  "cv-builder": {
    steps: ["Enter your name and contact information.", "Add relevant experience, projects, education, and skills.", "Download Word or open the print dialog to save the CV as PDF."],
    example: "Add a campus project under Experience & projects and describe one concrete result.",
    result: "A single-column CV with the sections you filled in.",
    related: ["word-to-pdf", "pdf-compressor", "pdf-merge-split"],
  },
  "job-application-tracker": {
    steps: [
      "Add an application with the company name and position, or load sample data to explore the workspace.",
      "Move cards across stages on the Kanban board or switch to List view, and schedule interviews or assessment deadlines inside each application.",
      "Review upcoming actions, export calendar events as .ics, and check Insights to measure response and conversion rates.",
    ],
    example: "Add a Frontend Engineer application, move it from Applied to Screening, and schedule an HR call with a 7-day follow-up reminder.",
    result: "Your pipeline, upcoming calendar, and recruitment funnel update automatically while keeping all records private in your browser.",
    related: ["cv-builder", "pdf-compressor", "pdf-merge-split"],
  },
  "watermark-ktp-kk": {
    steps: [
      "Upload JPG, PNG, WebP, or PDF documents (or open the fictional sample KTP to test).",
      "Choose a purpose preset such as Lamaran kerja, enter the recipient name and date, and pick a layout like Diagonal or Repeated Pattern.",
      "Download the watermarked image, flattened PDF, or ZIP archive directly from your browser.",
    ],
    example: "Select Lamaran kerja, enter PT Contoh Indonesia, and choose Repeated Pattern at 25% opacity.",
    result: "A flattened image or PDF with the watermark permanently composited into the pixels and metadata stripped.",
    related: ["image-compressor", "pdf-compressor", "pdf-editor"],
  },
  "pas-foto-studio": {
    steps: [
      "Upload a portrait photo, capture directly with your camera, or try the synthetic sample portrait.",
      "Choose a size preset (2x3, 3x4, 4x6 cm, or custom), remove and replace the background color, and fine-tune framing and lighting.",
      "Download a single digital file (with optional KB size target) or arrange multiple copies on a 4R or A4 print-ready PDF sheet.",
    ],
    example: "Select 3x4 cm at 300 DPI, remove the background, apply #DB1514 red, and export a 4R sheet with 8 copies.",
    result: "A properly proportioned digital photo or print-ready sheet with EXIF metadata stripped.",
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
    result: "Compare two estimates for credit completion and track the separate steps toward your thesis and academic clearance.",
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
      "Choose or drop one PDF up to 50 MB.",
      "Choose a compression level and select Compress PDF. If you have a size limit, open Check an Upload Limit first.",
      "Compare the sizes and download the compressed result when available.",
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
      "Choose an available voice, then adjust its speed and pitch.",
      "Play the text, pause or resume as needed, and listen for wording you want to revise.",
    ],
    example: "Read a draft announcement aloud at a slower speed to check its phrasing.",
    result:
      "Spoken playback using your browser's available voices. Some voices can use a remote speech service.",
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
  "class-schedule-maker": {
    steps: [
      "Start from a blank timetable, choose an example semester, or import a CSV or pasted class list.",
      "Add courses and weekly sessions, check automatic overlap and SKS insights, and organize your week.",
      "Switch to Schedule Designer or Export to pick a template and download a phone wallpaper, printable PDF, or ICS calendar.",
    ],
    example: "Pemrograman Web (3 SKS) on Monday 08:00-10:00 and Wednesday 13:00-15:00",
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
    related: ["hash-generator", "image-compressor", "pdf-merge-split"],
    steps: [
      "Choose Create ZIP & rename to add files, or Open ZIP to inspect an archive.",
      "Use the filename preview to check your prefix, suffix, replacement, or numbering.",
      "Download the new ZIP, download one archive entry, or extract to a folder in a supported browser.",
    ],
    example: "Add camera images and use a project prefix plus sequence numbers.",
    result: "A ZIP containing the renamed copies with their original extensions.",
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
    example:
      "Compare an API response before and after changing a field from draft to published.",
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
      "Review its browser-rendered preview and choose paper size, orientation, and margins.",
      "Generate a PDF and inspect its page breaks and formatting.",
    ],
    example: "Convert a short DOCX letter into an A4 PDF for sharing.",
    result:
      "A PDF based on the browser rendering. Complex Word layouts, fonts, and legacy DOC formatting may differ from Microsoft Word.",
  },
  "pdf-to-word": {
    steps: [
      "Open a PDF containing selectable text.",
      "Choose paragraph flow or original line breaks and an output format.",
      "Convert, download, and review the text and layout in your word processor.",
    ],
    example: "Extract the text of a report into DOCX so you can edit its paragraphs.",
    result:
      "An editable document reconstructed from PDF text. Image-only scans need OCR elsewhere, and complex layouts may require manual correction.",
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
  "date-calculator": {
    steps: [
      "Choose a date difference or add/subtract operation.",
      "Enter dates and select calendar or Monday–Friday business days.",
      "Check endpoint inclusion and copy the calculated result.",
    ],
    example:
      "Calendar difference from 2026-01-01 to 2026-01-08, without including both endpoints.",
    result:
      "7 calendar days. Business-day calculations exclude weekends but do not exclude public holidays.",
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
    example: "Compare #000000 text with a #FFFFFF background.",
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
      "Drop, choose, or paste one JPEG (.jpg or .jpeg) photo.",
      "Inspect camera details, capture time, orientation, GPS coordinates, and ICC color profile status.",
      "Click Download clean copy to strip EXIF, XMP, IPTC, comments, and thumbnails while keeping the ICC profile.",
    ],
    example:
      "Check a smartphone JPEG for embedded GPS location and strip all private metadata before sharing online.",
    result:
      "A verified clean JPEG (<name>-clean.jpg) with private metadata removed, visual orientation preserved, and ICC profile intact.",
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
} as const satisfies Record<ToolSlug, ToolGuide>;
