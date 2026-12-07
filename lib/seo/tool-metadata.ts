export const toolSeo = {
  "latex-editor": {
    title: "LaTeX Editor - Compile Lab Reports to PDF",
    description: "Write LaTeX equations, open a .tex file, or start with a lab report template. Compile locally with pdfLaTeX, preview each page, and download the PDF.",
    note: "The first compile downloads the pdfLaTeX engine and bundled TeX Live packages from Siglum. This editor accepts one UTF-8 .tex file up to 128 KB and a PDF result up to 25 MB. Compilation runs locally with shell escape disabled. The available packages are those included in the runtime bundles. Download the .tex file to keep your editable source.",
  },
  "caption-formatter": {
    title: "Social Caption Formatter - Clean Line Breaks and Hashtags",
    description: "Format captions for social posts, tidy line breaks, remove duplicate additional hashtags, and copy the result in your browser.",
    note: "The formatter keeps a blank line between paragraphs, cleans trailing whitespace, and deduplicates extra hashtags against tags in the caption. Character counts use visible text characters. The receiving platform may count characters differently.",
  },
  "utm-link-builder": {
    title: "UTM Link Builder - Create Tagged Campaign URLs",
    description: "Add source, medium, campaign, content, and term parameters to a shareable URL without sending the link to a server.",
    note: "Source, medium, and campaign must be present in the final URL. Filled fields replace their matching parameters. Blank fields keep any existing values, and the URL fragment stays in place. The tool creates the URL without opening it.",
  },
  "cv-builder": {
    title: "CV Builder - Create a Résumé in Word or PDF",
    description: "Build a single-column CV with a live preview, editable DOCX download, and a browser print option for saving a PDF.",
    note: "Optional sections are omitted when empty. The Word export uses editable text. To save a PDF, use the browser print dialog and review its preview. Drafts stay in this tab and are cleared when you reload it.",
  },
  "job-application-tracker": {
    title: "Free Job Application Tracker - Organize Your Job Search",
    description: "Track job applications, interviews, technical assessments, follow-ups, and job offers in one free, private workspace.",
    note: "All job application records, notes, salary details, and schedules stay in your browser using local storage (IndexedDB/localStorage). Clearing browser data removes local records, so export a JSON backup periodically.",
  },
  "watermark-ktp-kk": {
    title: "Watermark KTP & KK Online Gratis - Tanpa Upload Server",
    description: "Lindungi dokumen pribadimu seperti KTP, KK, SIM, NPWP, dan paspor dengan watermark permanen langsung di browser tanpa mengirim file ke server.",
    note: "Semua file diproses di memori sementara browser dan tidak pernah dikirim ke server atau disimpan di localStorage. Ekspor PDF merasterisasi halaman agar watermark menyatu permanen, sehingga teks PDF tidak dapat dicari lagi.",
  },
  "pas-foto-studio": {
    title: "Pas Foto Studio Online Gratis - Edit Ukuran 2x3, 3x4, 4x6 & Background",
    description: "Ubah foto biasa menjadi pas foto profesional, ganti warna background merah atau biru, atur ukuran pixel & DPI, kompres target KB, dan susun lembar siap cetak 4R/A4.",
    note: "Semua foto diproses lokal di browser dan hanya disimpan di memori sementara. Persyaratan ukuran serta warna background dapat berbeda pada setiap instansi; pastikan memeriksa ketentuan instansi tujuan sebelum mencetak atau mengunggah.",
  },
  "graduation-thesis-planner": {
    title: "Graduation & Thesis Planner - Credit and Semester Roadmap",
    description: "Calculate your remaining university credits, compare semester workloads, and track thesis milestones with a personal roadmap and timeline.",
    note: "The planner saves your plan in this browser. Dates are estimates based on your selected workload and milestone settings.",
  },
  "heic-to-jpg": {
    title: "HEIC to JPG & PNG Converter - Convert HEIC Online",
    description:
      "Convert HEIC and HEIF photos to JPG or PNG locally in your browser. Adjust JPG quality, convert a batch, and download individual images or a ZIP without uploads.",
    note: "Choose up to 20 HEIC/HEIF photos, 20 MB each and 100 MB combined. Convert to JPG for smaller shareable images or PNG for lossless output encoding. PNG is usually larger and ignores the JPG quality setting. Files are decoded one at a time in browser workers, with a 90-second deadline per image. Images are limited to 40 megapixels and 12,000 pixels per side; batch results are limited to 150 MB. Only the primary still image is exported: photo metadata, HDR data, depth maps, and Live Photo motion are not preserved. Unsupported or corrupt files fail individually. Files remain on your device, and ZIP downloads include successful results only.",
  },
  "image-resizer": {
    title: "Image Resizer & Cropper - Resize to Custom Dimensions",
    description:
      "Resize and crop JPG, PNG, and WebP images online without uploads. Choose aspect ratios, set custom pixel dimensions, lock proportions, and export locally.",
    note: "Choose one JPG, PNG, or WebP up to 30 MB and 40 megapixels. Drag the crop selection, resize its handles, or use keyboard arrows on a focused handle. Choose free crop, a custom ratio, 1:1, 4:5, 16:9, 3:4, or 4:6. Editor zoom changes only the display. Lock proportions to calculate width and height together; unlock them to stretch to independent dimensions. Output is limited to 8,192 pixels per side and 16 megapixels. Generate the image to see actual encoded size and preview before downloading as JPG, PNG, or WebP. PNG ignores quality; JPG flattens transparency over white. Metadata and animation are not preserved. Photo presets describe aspect ratios only: for a 4 by 6 inch print at 300 DPI, use 1200 by 1800 pixels and set print resolution in your print software. No passport or identity-photo compliance is claimed. Everything runs locally in your browser.",
  },
  "screen-recorder": {
    title: "Interactive Screen Recorder - Record SaaS Demos",
    description:
      "Record your screen and create engaging SaaS demos with zoom, click highlights, annotations, drawing, and spotlight controls. Process recordings locally in your browser.",
    note: "Install Ramupod Companion in desktop Chrome 120 or later using Load unpacked, then record the application tab from the extension popup. Browser system pages cannot be recorded. The dock starts fully hidden; Alt+Shift+H or Show floating controls in video in the popup toggles it. Visible on-page controls, pen drawings, zoom effects, and the optional camera bubble are included in the captured tab pixels. Hiding the dock does not hide drawings or the camera. Pause or resume from the popup or Alt+Shift+P; finish from the popup or Alt+Shift+S. Shortcuts require the recorded tab to have focus and may be intercepted by the operating system. Recordings are encoded locally in an offscreen extension document and transferred directly to this viewer for WebM preview and download without server uploads. Review the video and save it before closing the page.",
  },
  "qa-bug-report": {
    title: "QA Bug Capture & Handoff - Local Request Evidence & Reports",
    description:
      "Capture HTTP evidence and annotated screenshots with the Chrome extension, review results locally, redact secrets, and export reports with POSIX cURL.",
    note: "Quick capture uses the desktop Chrome extension toolbar and Chrome debugging permission. Keep DevTools closed in quick mode; the alternative DevTools panel requires DevTools open. Start recording before reproducing the bug; prior requests are not recovered. Import the local capture JSON or HAR into this viewer. Missing, oversized, binary, and streaming bodies are explicitly marked. The web viewer does not access other tabs, fetch imported URLs, replay requests, upload evidence, or infer root cause. Review automatic redaction and screenshots before exporting; it is not a guarantee that all sensitive data is removed. Environment and build version are manual inputs. Reports may require fresh credentials and matching application state to reproduce.",
  },
  "svg-optimizer": {
    title: "SVG Optimizer, Viewer & JSX Converter",
    description:
      "Optimize SVG files in your browser with SVGO. Compare previews, adjust precision, and export optimized SVG, React JSX/TSX, Vue, or Data URIs without uploads.",
    note: "Upload one SVG up to 512 KB, paste raw code, or load the sample. Choose cleanup options, precision from 1 to 5, responsive dimensions, and optional monochrome currentColor. SVG processing uses a local browser worker with a five-second deadline, 10,000-element and 64-level limits. Both previews and exports remove scripts, event handlers, animation, embedded or external resources, and unsupported CSS; original preview therefore uses a passive representation. Responsive conversion needs a viewBox or numeric/px dimensions. Titles and descriptions are preserved. Export SVG, modern React JSX/TSX, a literal Vue template, or UTF-8/Base64 Data URIs. React props spread onto the root SVG; use unique IDs when rendering repeated icons with gradients or masks. Review low-precision path changes and monochrome conversion visually. All input stays on your device.",
  },
  "ip-inspector": {
    title: "What Is My IP & System Inspector - IP, Device & WebRTC",
    description:
      "Inspect your public IP, approximate network location, ASN, browser and device details. Look up another IP or run an optional WebRTC candidate check.",
    note: "Your IP and connection metadata come from Cloudflare's edge, when available. Custom public IP lookups are sent to ipapi.co through our endpoint and are subject to its free service limits. Locations describe network exit points and are approximate. Device details stay in your browser. The optional WebRTC check contacts Google's STUN service without camera or microphone access; a different IP is not proof of a VPN leak, and no exposed candidates does not guarantee VPN safety. Copy All as JSON includes your visitor information, custom lookup, device, and WebRTC results. Local development cannot supply live Cloudflare metadata.",
  },
  "fake-data-generator": {
    title: "Fake Data & Mock Generator - JSON, CSV, SQL & TypeScript",
    description:
      "Create localized mock data with a visual schema builder, templates, null probabilities, and exports to JSON, CSV, SQL INSERT, and TypeScript. Runs in your browser.",
    note: "Choose a template or define up to 40 fields, set null probabilities and a locale, then generate 1–1,000 rows. After the first generation, edits regenerate the preview; output format changes retain the same data. Faker locales load on demand with English fallbacks for missing definitions. SQL uses standard quoted identifiers; review your database dialect before executing. CSV nulls become empty cells and optional formula protection prefixes risky strings. Names, contact details, financial identifiers, and passwords are synthetic test data, not verified identities or secure credentials. No schema or generated records are uploaded.",
  },
  "unit-converter": {
    title: "Unit Converter - Length, Weight, Temperature, Area & Data",
    description:
      "Convert common units of length, weight, temperature, area, and decimal or binary data sizes locally in your browser. Swap units and copy precise results.",
    note: "Choose a category, enter a number, and select source and destination units. Results update automatically; swap exchanges the units while retaining your input. Length supports negative displacements. Weight, area, and data size must be non-negative; temperatures cannot fall below absolute zero. KB, MB, GB, and TB use powers of 1,000; KiB, MiB, GiB, and TiB use powers of 1,024. Results display up to 15 significant digits; copying retains JavaScript floating-point precision. Out-of-range values are rejected. All processing stays in your browser.",
  },
  "cron-builder": {
    title: "Cron Builder & Explainer - Five-Field Cron & Timezones",
    description:
      "Build and explain standard five-field cron expressions and preview the next 10 executions in an IANA timezone. Local browser processing with DST handling.",
    note: "Use Builder or enter a numeric five-field expression: minute, hour, day of month, month, day of week. Supports *, lists, ascending ranges, and / steps; no seconds, aliases, Quartz, or extensions. Sunday is 0 or 7. When both day fields differ from *, either can match (OR); otherwise the restricted field must match. Month always applies. Unrepresentable expressions stay unchanged when switching modes. Preview uses cron-parser 5.10.2 and IANA timezone data: skipped DST hours move forward and repeated hours run once. Other schedulers may differ. Search is limited to 50 years and 3 seconds in a browser worker; sparse schedules may return fewer than 10 dates. This tool only previews schedules and never executes jobs or sends your input to a server.",
  },
  "json-yaml-converter": {
    title: "JSON, YAML & .env Formatter and Converter",
    description:
      "Format and convert between JSON, YAML, and .env locally in your browser. Open UTF-8 configuration files and copy or download results.",
    note: "Choose JSON, YAML, or .env as input and output. Choose the same format to reformat. Input is limited to 512 KB and output to 2 MB. JSON and YAML support nested data. Export to .env requires a flat object with environment variable names and string, number, or boolean values. .env values remain strings on import and variable references are kept literal. Formatting and conversion omit comments. YAML uses 1.2 core types. Processing stays on your device.",
  },
  "invoice-generator": {
    title: "Free Invoice & Kwitansi Generator – Download PDF",
    description:
      "Create an invoice or kwitansi with line items, tax, and discounts. Download a PDF in IDR, USD, or EUR without an account.",
    note: "Use Invoice for a bill and Kwitansi to document payment received. Add up to 50 items and set optional tax and discount percentages. Tax is calculated on the discounted subtotal. PDF export supports Indonesian, English, and common Latin accents. The form data stays in this browser tab, and PDF generation runs on your device.",
  },
  "zip-tool": {
    title: "ZIP, Unzip & Bulk Renamer Online",
    description:
      "Create, inspect, and extract ZIP archives in your browser. Preview batch filename changes and download renamed files in a ZIP.",
    note: "Choose up to 1,000 files and 100 MiB of input. Preview changes to names with find and replace, prefix, suffix, and numbering. Extensions are kept. Open ZIP archives to inspect entries, download individual files, or extract supported entries to a new folder where supported by the browser. Extract up to 200 MiB per operation. Password-protected entries and symbolic links are listed without extraction. Files stay on your device.",
  },
  "image-to-pdf": {
    title: "Image to PDF - Convert JPG & PNG to PDF",
    description:
      "Convert JPG and PNG images into one PDF in your browser. Reorder pages, choose A4, Letter or image-sized pages, and set orientation and margins locally.",
    note: "Add up to 20 JPG or PNG images, with a maximum of 10 MB each and 50 MB combined. Images are limited to 16 megapixels and 12,000 px per side, with 64 megapixels combined; prepared images and PDF output are limited to 75 MB. Use arrow buttons to order pages, then choose A4, US Letter, or image-sized pages at 96 pixels per inch, orientation, and margins. One image fits on each page without cropping or stretching. Auto orientation follows each image; image-sized pages ignore the orientation setting. Images are re-encoded locally to apply orientation and remove metadata. JPG may change slightly; PNG remains lossless and transparency appears over white. The PDF is downloaded locally without uploads.",
  },
  "pdf-to-image": {
    title: "PDF to Image - Convert PDF to JPG, PNG, or WebP",
    description:
      "Convert PDF pages into JPG, PNG, or WebP images in your browser. Select resolution scale, preview pages, and download single images or a ZIP archive.",
    note: "Upload one PDF file up to 50 MB and 100 pages. Pages are rendered directly in your browser using Mozilla PDF.js into canvas elements at Standard (1x, ~72 DPI), High (2x, ~144 DPI), or Ultra Crisp (3x, ~216 DPI) resolution. Choose JPG for smaller file sizes, PNG for lossless graphics, or WebP for modern web compression. Download individual page images or all pages in a single ZIP archive. All processing occurs locally on your device without server uploads.",
  },
  "word-to-pdf": {
    title: "Word to PDF - Convert DOCX & DOC Documents to PDF",
    description:
      "Convert Microsoft Word DOCX and DOC documents to PDF format locally in your browser. Choose page size, orientation, and margins with instant preview.",
    note: "Upload one DOCX or DOC file up to 25 MB. Documents are parsed and rendered directly in your browser with formatting preserved, including headings, tables, bullet lists, and embedded images. Customize paper size (A4, Letter, Legal), orientation, and margins before instant PDF compilation. No files are uploaded to any server.",
  },
  "pdf-to-word": {
    title: "PDF to Word - Convert PDF to Editable DOCX & DOC",
    description:
      "Convert PDF documents to editable Microsoft Word files (.docx and .doc) locally in your browser with layout reconstruction and paragraph flow controls.",
    note: "Upload one PDF file up to 50 MB and 100 pages. Text, headings, formatting (bold, italic), and paragraph structure are extracted and converted directly into editable Word documents in your browser. Choose between Flow Paragraphs for comfortable editing or Exact Line Breaks to preserve original visual line boundaries. 100% private in-browser conversion without server uploads.",
  },
  "date-calculator": {
    title: "Date Calculator - Date Difference & Business Days",
    description:
      "Calculate the difference between dates, add or subtract calendar days, and count Monday–Friday business days. Date-only calculations run locally in your browser.",
    note: "Compare two dates or add/subtract a whole number of calendar days. Business days are Monday–Friday without public-holiday exclusions. By default, count dates after the earlier date through the later date; Include both dates also counts the earlier date. Reverse ranges return negative counts. Equal dates return zero unless both endpoints are included. Date-only calculations avoid timezone and daylight-saving shifts. Dates must be between years 0001 and 9999, with day offsets limited to −100,000 through 100,000. Use today follows your device’s local calendar date.",
  },

  "pdf-compressor": {
    title: "PDF Compressor Online - Reduce PDF File Size",
    description:
      "Compress PDF files up to 50 MB in your browser. Choose a compression level, compare file sizes, and check the result against your upload limit.",
    note: "Start with Balanced for most PDFs. Strong can make images less sharp, while selectable text stays selectable. PDFs with large JPEG images usually have more room to shrink. Text-only files or PDFs that are already optimized may stay close to their original size. Files stay on your device. Use an unsigned, unencrypted PDF up to 50 MB.",
  },
  "pdf-merge-split": {
    title: "PDF Merge & Split - Reorder and Extract Pages",
    description:
      "Merge PDFs, interleave front and back scans, reorder or extract pages, and split pages into a ZIP. Process static PDFs locally without uploads.",
    note: "Add static, unsigned PDFs, then select and reorder their pages. Export one PDF in the displayed order, or split up to 100 selected pages into a ZIP. Use the scan mode to alternate pages from two PDFs, with an option to reverse the back scan. The front can have one extra final page. Up to 10 files, 25 MB per file, 50 MB combined, and 300 total pages are supported. ZIP output is limited to 100 MB. Encrypted PDFs, interactive forms, and digitally signed files are rejected. Copies preserve page content but may omit bookmarks and other document-level features. Open the result and verify it before sharing; no files are uploaded.",
  },
  "color-tools": {
    title: "Color Tools - HEX, RGB, HSL & Contrast Checker",
    description:
      "Convert opaque HEX, RGB, and HSL colors, use a color picker, and check WCAG 2 AA and AAA text contrast thresholds directly in your browser.",
    note: "Enter 3- or 6-digit HEX, RGB, or HSL to inspect and copy color formats. Alpha transparency and named CSS colors are not supported. Compare text and background colors using WCAG 2 contrast thresholds: 4.5:1 for normal AA text, 7:1 for normal AAA text, 3:1 for large AA text, and 4.5:1 for large AAA text. Large text is at least 24 px regular or about 19 px bold. Rounded display values do not affect pass/fail. This checks a color pair, not overall page accessibility.",
  },
  "timezone-planner": {
    title: "Timezone Planner - Compare Cities & Meeting Times",
    description:
      "Compare a local date and time across cities, check UTC offsets and date changes, and find shared weekday work slots. Plan meetings locally in your browser.",
    note: "Choose a reference city, date, and local time, then compare up to eight cities. Zone rules include daylight saving transitions. Skipped or repeated reference times are rejected so you can choose an unambiguous time. The overlap finder searches the next seven days for a 30-minute slot within 09:00–17:00, Monday–Friday, in every selected city. It does not account for public holidays or individual calendars. Zone availability and rules depend on your browser's timezone data.",
  },
  "csv-json-converter": {
    title: "CSV Studio - Inspect, Clean & Convert CSV ↔ JSON",
    description:
      "Open, inspect, filter, and clean CSV or TSV tables in your browser, and convert between CSV and JSON with auto-detected delimiters and local export.",
    note: "Drop, paste, or open a UTF-8 CSV or TSV file up to 2 MB (10,000 rows and 200 columns). Delimiters (comma, semicolon, tab) are auto-detected and can be overridden, and you can toggle whether the first row is a header. Search and filter per column in a paginated table, trim whitespace, remove empty or exact duplicate rows with undo, and export the full cleaned dataset to CSV or JSON. Values like 00123 and long IDs stay strings. Empty or duplicate headers are explicitly disambiguated when exporting to JSON. JSON to CSV conversion also stays available, entirely on your device.",
  },
  "hash-generator": {
    title: "Hash & Checksum Generator - SHA-256, SHA-384 & SHA-512",
    description:
      "Generate SHA-256, SHA-384, and SHA-512 hashes from text or files, then compare checksums. All processing stays in your browser without uploading files.",
    note: "Choose text or a file and select a SHA algorithm. Text is encoded as UTF-8, including whitespace and line breaks. Any file type up to 50 MB is supported. Compare the result against a trusted checksum to check integrity. Hashing is one-way and does not encrypt input; these fast hashes are not password-storage algorithms. Files are read locally and are never uploaded.",
  },
  "percentage-calculator": {
    title: "Percentage Calculator - Discounts & Percentage Change",
    description:
      "Calculate a percentage of a number, find what percentage one value is of another, compare percentage changes, and calculate discounts in your browser.",
    note: "Choose a calculation and enter two numbers. Percentage change uses (new − original) ÷ original × 100 and requires a positive original value. Discounts range from 0 to 100%. Results display up to 12 significant digits; copying retains JavaScript number precision. All calculations run locally in your browser.",
  },
  "qr-code-generator": {
    title: "QR Code Generator - Links, Text & Wi-Fi",
    description:
      "Generate QR codes for URLs, text, and Wi-Fi locally in your browser. Preview your code and download a PNG or SVG without an account.",
    note: "Choose text or URL, or enter your Wi-Fi network details. Generate a QR code and download PNG or SVG. A four-module white margin keeps codes readable. Wi-Fi codes contain your network password, so share them only with intended guests. Test the downloaded code with a scanner before printing.",
  },
  "barcode-generator": {
    title: "Free Barcode Generator Online - CODE 128, EAN-13 & Bulk Labels",
    description:
      "Create, customize, and download professional barcodes in your browser. Supports CODE 128, EAN-13, UPC-A, bulk CSV/sequential ZIP export, and print-ready label PDFs.",
    note: "All barcodes, CSV imports, ZIP archives, and label PDFs are generated locally in your browser. Structural validation and check-digit calculation do not assign or register an official GS1 GTIN for retail distribution. Always test-scan printed labels at 100% scale before mass printing.",
  },
  "class-schedule-maker": {
    title: "Class Schedule Maker - Aesthetic Weekly Timetable & Wallpaper",
    description:
      "Create a class schedule that looks good, keeps you organized, and fits your everyday life. Detect overlaps, track SKS credits, design mobile wallpapers, and export PDF or ICS.",
    note: "All schedules, courses, and exports are processed and stored locally in your browser without an account. Browser storage can be cleared by site-data resets, so export JSON backups for important semesters. Lock screen safe-area guides are approximate and vary across devices.",
  },
  "citation-generator": {
    title: "Free Citation Generator - APA 7, MLA 9, IEEE & Bibliography Maker",
    description:
      "Generate accurate APA 7, MLA 9, Chicago, Harvard, and IEEE citations from DOI, ISBN, PMID, or website URLs. Manage bibliography projects and export DOCX, PDF, BibTeX, or RIS.",
    note: "URL, DOI, ISBN, and title lookups query external metadata providers (Crossref, DataCite, OpenAlex, Open Library, Google Books, PubMed, or the site metadata proxy). Saved bibliography projects stay locally in your browser. Always verify retrieved bibliographic fields against the original source.",
  },
  "text-cleaner": {
    title: "Text Cleaner & Case Converter Online",
    description:
      "Remove duplicate lines, trim whitespace, sort lines, and convert uppercase, lowercase, camelCase, snake_case, or kebab-case locally in your browser.",
    note: "Paste text, choose cleanup options and a case style, then copy or download the result. Cleanup runs before case conversion. Duplicate removal is case-sensitive. Word-based styles split camelCase, acronyms, whitespace, and punctuation. Your original input stays available for editing.",
  },
  "image-compressor": {
    title: "Image Compressor & Converter - JPG, PNG, WebP & GIF",
    description:
      "Compress, resize, and convert JPG, PNG, WebP, and GIF images in your browser. Compare file sizes and download your result without uploading images to a server.",
    note: "Add up to 20 images (30 MB and 60 megapixels each, 150 MB total) by browsing, dropping, or pasting. Select a row to compare its original and result, download individually, or download ready images together as a ZIP. Percentage resizing preserves each image’s aspect ratio. Custom bounds preserve aspect ratio when locked; unlocking uses exact dimensions. PNG ignores the quality slider; resizing may reduce its size. JPEG uses a white background for transparency. Output may be larger than the original. GIF inputs preserve animation frames, delays, and loops when exporting to GIF; converting GIF to other formats exports the first frame. Images are processed locally and are not uploaded.",
  },
  "character-counter": {
    title: "Character Counter - Word Count & Text Length",
    description:
      "Count characters, words, lines, and UTF-8 bytes online. Check text length with and without whitespace, Unicode code points, and UTF-16 units in your browser.",
    note: "Paste or type text to see counts update instantly. Characters are counted as visible Unicode grapheme clusters, so a combined emoji or accented letter counts as one. Whitespace includes spaces, tabs, and line breaks. Word boundaries use English Unicode segmentation, which also recognizes many non-Latin scripts. UTF-8 bytes and UTF-16 code units help software engineers inspect payload sizes and JavaScript string length. Use it as a learning tool to compare how text is represented. All processing happens in your browser.",
  },
  notes: {
    title: "Notes - Rich Text & Meeting Notes",
    description:
      "Write meeting notes and ideas with headings, checklists, bold, italic, and code. Save in your browser and import or export JSON backups without an account.",
    note: "Format meeting notes and ideas with headings, lists, checklists, quotes, and code. Pin important notes and search by title or content. Changes save to this browser after a short pause. Export JSON backups regularly: notes do not sync, and clearing site data removes them. Avoid passwords, API keys, and sensitive credentials.",
  },
  "json-formatter": {
    title: "JSON Formatter & Validator Online",
    description:
      "Format, validate, and minify JSON online. Choose indentation, upload a JSON file, and copy or download the result. Processing stays in your browser.",
    note: "Paste JSON or upload a file, choose indentation, then select Format or Minify. Native JavaScript number precision applies; encode large integer IDs as strings.",
  },
  "markdown-editor": {
    title: "Markdown Editor & Live Preview",
    description:
      "Write and preview GitHub-flavored Markdown online with tables, task lists, code blocks, and export options. Edit locally in your browser without an account.",
    note: "Write Markdown in the editor and check the rendered preview. Use headings, fenced code blocks, tables, and task lists, then export your work.",
  },
  "diff-viewer": {
    title: "Text & JSON Diff Viewer Online",
    description:
      "Compare text and JSON online in side-by-side or unified views. Find additions and deletions with whitespace and case options. Comparison runs in your browser.",
    note: "Paste the original and changed text into the two editors. Choose your comparison settings and inspect additions and deletions in the result.",
  },
  "jwt-decoder": {
    title: "JWT Decoder - Inspect Headers & Claims",
    description:
      "Decode JWT headers and payloads online, inspect claims, and check expiration timestamps locally. Decoding does not verify signatures or establish token trust.",
    note: "Paste a JSON Web Token to read its header and payload. A readable token is not a verified token: signature validation must happen in your authentication system.",
  },
  "base64-url": {
    title: "Base64 & URL Encoder / Decoder",
    description:
      "Encode and decode Base64, Base64URL, URL percent-encoding, and hexadecimal text online with UTF-8 support. Conversion runs locally in your browser.",
    note: "Choose the encoding and direction, then enter your text. Base64 is an encoding format, not encryption, and does not protect confidential information.",
  },
  "regex-tester": {
    title: "Regex Tester & Replacement Preview",
    description:
      "Test JavaScript regular expressions online. Inspect matches and capture groups, change flags, and preview replacements. No account or server upload needed.",
    note: "Enter a JavaScript regular expression and test text, then inspect matches and capture groups. Keep patterns and inputs small when exploring expensive expressions.",
  },
  "timestamp-converter": {
    title: "Unix Timestamp & Date Converter",
    description:
      "Convert Unix timestamps to readable dates and dates to epoch time. Inspect UTC, local time, and ISO 8601 representations directly in your browser.",
    note: "Enter an epoch timestamp or date to compare its representations. Check the timestamp unit and time zone before using the result in an application.",
  },
  "uuid-generator": {
    title: "Random Keygen, Password & UUID Generator",
    description:
      "Generate passwords, API secrets, HMAC keys, and UUIDs using browser cryptography. Create and copy random values locally without sending them to a server.",
    note: "Select the key format and settings, then generate a value. Keep generated secrets private and store production credentials in your own secret manager.",
  },
  "json-to-typescript": {
    title: "JSON to TypeScript Interface Generator",
    description:
      "Convert JSON examples into TypeScript interfaces or type aliases online. Configure optional and readonly fields. Generate types locally in your browser.",
    note: "Paste a representative JSON example and choose your type settings. Generated types describe the sample; review optional fields and validate runtime data separately.",
  },
  "sql-formatter": {
    title: "SQL Formatter & Minifier Online",
    description:
      "Format and minify SQL queries with indentation and keyword casing options. Improve query readability in your browser without connecting to a database.",
    note: "Paste a query and select formatting options. This tool formats text; it does not execute queries or guarantee that SQL is valid for your database.",
  },
  "curl-to-code": {
    title: "cURL to Code Converter",
    description:
      "Convert cURL commands to JavaScript Fetch, Axios, TypeScript, Python, Go, or PHP request code online. Code is generated locally; requests are not executed.",
    note: "Paste a cURL command and choose a target language. Review generated code and unsupported options before running it; the converter never executes the request.",
  },
  "speech-to-text": {
    title: "Free Speech to Text Online - Live Voice Dictation & Transcriber",
    description:
      "Convert speech and spoken voice into text in real time with continuous dictation, voice punctuation commands, and multilingual speech recognition directly in your browser.",
    note: "Speech recognition uses your browser's native Web Speech API (SpeechRecognition). Depending on the browser and language, audio may be sent to the browser vendor's recognition service; offline processing is not guaranteed. Ramupod does not operate a transcription server. Ensure microphone permission is granted in your browser. Features continuous dictation, live interim preview, voice punctuation commands (period, comma, question mark, exclamation mark, new line), and instant export. Best experienced on Google Chrome, Microsoft Edge, and Safari.",
  },
  "text-to-speech": {
    title: "Free Text to Speech Online - Natural AI-Like Voice Reader",
    description:
      "Read any text aloud with natural browser voices, customizable speech rate, pitch controls, partial selection reading, and real-time word boundary progress.",
    note: "Speech synthesis uses the browser native Web Speech API (speechSynthesis). Available voices depend on your browser and operating system; some voices use a remote speech service and require a network connection. Controls include play, pause, resume, stop, speed adjustment from 0.5x to 2.0x, pitch modulation, voice filtering by language, and selection-only reading mode. Ramupod does not operate a speech synthesis server; the selected browser voice determines whether synthesis is local or remote.",
  },
  "lorem-ipsum-generator": {
    title: "Lorem Ipsum Generator - Free Placeholder & Dummy Text",
    description:
      "Generate customizable Lorem Ipsum placeholder paragraphs, sentences, or words for your mockups and designs locally in your browser. Copy or export to TXT.",
    note: "Choose paragraphs (1–30), sentences (1–100), or words (1–1,000) and toggle the classic introductory sentence. Text generation runs locally in your browser with instant copy and text file download.",
  },
  "pdf-to-markdown": {
    title: "PDF to Markdown Converter - Convert PDF to MD Online",
    description:
      "Convert PDF documents to clean Markdown (.md) locally in your browser. Reconstruct headings, bold and italic text, lists, and links without server uploads.",
    note: "Select a text-based PDF up to 50 MB to convert it into Markdown. Headings, bullet and numbered lists, bold, italic, and web links are automatically detected and converted to GitHub Flavored Markdown. Scanned images or photocopy PDFs without digital text layers require OCR. All processing is performed entirely in your browser memory without uploading your documents to any server.",
  },
  "pdf-editor": {
    title: "PDF Editor - Edit, Annotate and Sign PDF Online",
    description:
      "Edit and annotate PDFs in your browser. Add text, highlights, whiteout boxes, shapes, and drawn signatures. Your file is processed on your device.",
    note: "Open a static PDF up to 50 MB to add text, highlight passages, insert images, or rotate or delete pages. Whiteout covers the selected area and leaves the underlying content in the file.",
  },
  "scientific-calculator": {
    title: "Scientific Calculator - Advanced Online Math & Trigonometry Tool",
    description:
      "Perform complex scientific calculations online with live formula preview, trigonometry, logarithms, powers, factorials, memory registers, and calculation history. Runs 100% locally in your browser.",
    note: "Enter mathematical formulas using the responsive scientific keypad or direct keyboard input. Supports DEG and RAD angle modes, standard and inverse trigonometry, hyperbolic functions, natural and base-10 logarithms, exponents, square roots, factorials, and modulo. Store results in memory (MC, MR, M+, M-) and reuse past calculations from the history tape. All calculations run instantly and privately on your device.",
  },
  "markdown-to-pdf": {
    title: "Markdown to PDF Converter - Convert MD to PDF Online",
    description:
      "Convert Markdown documents to high-quality PDF files directly in your browser. Choose paper size, margins, and professional themes with instant live preview and zero server uploads.",
    note: "Write or paste Markdown or upload a .md file to convert it into a formatted PDF document. Supports GitHub Flavored Markdown including tables, code blocks, checklists, and callout alerts. Customize paper sizes (A4, Letter, Legal), margins, and themes (Modern, GitHub, Academic, Minimal). All conversion runs 100% locally on your machine.",
  },
  "html-playground": {
    title: "HTML Playground - Live HTML, CSS & JavaScript Editor Online",
    description:
      "Write HTML, CSS, and JavaScript in a split editor and preview the result live in a sandboxed iframe. Experiment with front-end code instantly without uploads or accounts.",
    note: "Write HTML in the top-left pane, CSS in the top-right pane, and JavaScript in the bottom pane. The preview updates automatically after a short pause. Code runs inside a sandboxed iframe with scripts enabled; it cannot access your browsing context, local storage, or any other page data. External resources loaded via CDN links in your HTML will require a network connection. Console output from your JavaScript is captured and displayed in a collapsible console panel below the preview. Files and code stay entirely in your browser and are never uploaded.",
  },
  "code-to-image": {
    title: "Code to Image - Create Beautiful Code Screenshots Online",
    description:
      "Convert code snippets into beautiful images for social media, blogs, and presentations. Choose themes, syntax highlighting, gradients, window frames, and export high-res PNG or SVG locally.",
    note: "Paste or write code in JavaScript, TypeScript, Python, HTML, CSS, SQL, Rust, Go, and more. Choose themes like One Dark, Dracula, Night Owl, or GitHub Light. Adjust gradient backgrounds, padding, window controls, and aspect ratios (Twitter, LinkedIn, Instagram). Export crisp 2x PNG, WebP, or SVG directly without uploading your code.",
  },
  "screenshot-studio": {
    title: "Screenshot Studio - Annotate, Redact & Frame Screenshots",
    description:
      "Annotate PNG, JPG, and WebP screenshots with arrows, highlight boxes, and irreversible solid redaction, plus padding, shadows, and a browser frame locally.",
    note: "Open or paste one PNG, JPG, or WebP screenshot up to 30 MB and 40 megapixels. Add arrows, highlight boxes, and solid censor boxes, move or resize any annotation, and undo or redo changes. Solid censor boxes overwrite underlying pixels in the exported PNG so original data cannot be recovered. Customize padding, background color, rounded corners, shadow, and an optional browser frame, then export at original resolution plus frame and padding. All processing runs locally in your browser without uploads or persistence.",
  },
  "exif-viewer-remover": {
    title: "EXIF Viewer & Remover - Inspect & Strip JPEG Metadata",
    description:
      "Inspect JPEG camera, capture time, orientation, and GPS metadata in your browser, and download a clean copy with EXIF, XMP, IPTC, comments, and thumbnails removed.",
    note: "Open or paste one JPEG (.jpg or .jpeg) up to 30 MB and 40 megapixels. View camera make and model, capture time, orientation, GPS coordinates, and ICC color profile status. Download a clean copy that removes EXIF, XMP, IPTC, JPEG comments, and embedded EXIF thumbnails while preserving the ICC color profile. Rotated or mirrored photos are normalized so visual orientation stays intact. Exported files are verified before download, and everything runs locally in your browser without uploads.",
  },
  "pdf-compare": {
    title: "Compare PDFs - Text & Visual PDF Diff Checker",
    description:
      "Find text, layout, and visual differences between two PDF documents in your browser. Side-by-side, overlay, swipe, blink, and pixel diff modes without uploading files.",
    note: "Select or drop an original and revised PDF up to 50 MB each. Smart page matching aligns inserted, removed, and modified pages. Inspect changes in Side-by-Side, Overlay, Swipe, Blink, Visual Difference, and Text Difference modes. Scanned pages without a text layer support visual comparison. Export comparison reports as PDF, CSV, or PNG locally in your browser without server uploads.",
  },
  "graphing-calculator": {
    title: "Graphing & Algebra Calculator - Plot Functions, Solve & Verify",
    description:
      "Interactive 2D graphing calculator, symbolic algebra solver, derivative and integral calculator, and answer checker running locally in your browser.",
    note: "Plot multiple functions with adaptive sampling across discontinuities, explore parameter sliders, find roots and function intersections, inspect tables of values, simplify or factor algebraic expressions, calculate derivatives, integrals, and limits, and verify homework answers locally in your browser without uploads or accounts.",
  },
  pomodoro: {
    title: "Pomodoro Timer Online - Focus & Study Timer",
    description:
      "Free Pomodoro timer with customizable focus, short break, and long break sessions, routine presets, alarms, and background timestamp accuracy.",
    note: "Run structured focus and break cycles directly in your browser. Timers use timestamp calculations so sessions stay accurate across tab switches and device sleep, with cross-tab alarm coordination and zero account requirements.",
  },
  stopwatch: {
    title: "Online Stopwatch - Digital Lap & Split Timer",
    description:
      "Accurate browser-based stopwatch with lap and split tracking, fastest and slowest lap highlights, editable labels, and CSV export.",
    note: "Measure elapsed time using monotonic/wall-clock timestamps rather than interval counters. Record unlimited laps, rename splits, sort latest or oldest first, and export lap records as CSV locally in your browser.",
  },
  timer: {
    title: "Online Countdown Timer - Quick Presets & Browser Alarm",
    description:
      "Countdown timer with hours, minutes, and seconds input, quick presets, instant add-time controls, and locally synthesized Web Audio alarms.",
    note: "Set a countdown by entering hours, minutes, and seconds or pasting durations like 5m or 10:00. Timers survive navigation between Ramupod time tools and trigger coordinated alarms and optional browser notifications.",
  },
} as const;
export type ToolSlug = keyof typeof toolSeo;
