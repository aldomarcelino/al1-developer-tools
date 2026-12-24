# Hybrid Layout Reconstruction for Browser PDFs

A. Pratama, B. Santoso — Ramupod Research Group

## Abstract

We present a lightweight hybrid pipeline that combines native vector extraction with selective optical character recognition to recover accurate reading order [1].

### 1. Introduction

Academic papers frequently arrange prose into two balanced columns separated by a gutter. Naive line sorting interleaves both columns and corrupts sentence continuity [1]. Our method detects vertical gutters reliably before assembling paragraphs cleanly.

### 2. Methodology

First, we classify each page into native text, scanned image, or mixed content layers [2]. Next, vector rules define table boundaries, while whitespace analysis discovers gutters. Finally, structured blocks serialize into valid Markdown and HTML table fallbacks.

### References

[1] Smith, J. (2024). Document Understanding in WebAssembly.

[2] Wibowo, R. (2025). Hybrid OCR for Bilingual Archives.