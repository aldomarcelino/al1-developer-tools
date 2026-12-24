# Hybrid Layout Reconstruction for Browser PDFs

A. Pratama, B. Santoso — Ramupod Research Group

### Abstract

We present a lightweight hybrid pipeline that combines native vector extraction with selective optical character recognition to recover accurate reading order [1].

1. Introduction 2. Methodology

Academic papers frequently arrange prose into First, we classify each page into native text, two balanced columns separated by a gutter. scanned image, or mixed content layers [2]. Naive line sorting interleaves both columns Next, vector rules define table boundaries, and corrupts sentence continuity [1]. while whitespace analysis discovers gutters. Our method detects vertical gutters reliably Finally, structured blocks serialize into before assembling paragraphs cleanly. valid Markdown and HTML table fallbacks.

References [1] Smith, J. (2024). Document Understanding in WebAssembly. [2] Wibowo, R. (2025). Hybrid OCR for Bilingual Archives.