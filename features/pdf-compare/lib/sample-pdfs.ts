import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

export async function createSampleComparisonPdfs(): Promise<{
  originalFile: File;
  revisedFile: File;
}> {
  const origDoc = await PDFDocument.create();
  const revDoc = await PDFDocument.create();

  const origFont = await origDoc.embedFont(StandardFonts.Helvetica);
  const origBold = await origDoc.embedFont(StandardFonts.HelveticaBold);
  const revFont = await revDoc.embedFont(StandardFonts.Helvetica);
  const revBold = await revDoc.embedFont(StandardFonts.HelveticaBold);

  // Page 1: Changed numbers, added sentence, removed text, modified color block
  const origP1 = origDoc.addPage([595, 842]);
  origP1.drawText("Project Proposal - Q3 Research Study", {
    x: 54,
    y: 770,
    size: 20,
    font: origBold,
    color: rgb(0.1, 0.12, 0.16),
  });
  origP1.drawText("We surveyed 30 respondents across two regional offices.", {
    x: 54,
    y: 720,
    size: 12,
    font: origFont,
    color: rgb(0.18, 0.2, 0.24),
  });
  origP1.drawText("Estimated budget: $12,500 for field interviews and data review.", {
    x: 54,
    y: 696,
    size: 12,
    font: origFont,
    color: rgb(0.18, 0.2, 0.24),
  });
  origP1.drawText("Legacy appendix A will be archived after initial review.", {
    x: 54,
    y: 672,
    size: 12,
    font: origFont,
    color: rgb(0.18, 0.2, 0.24),
  });
  origP1.drawRectangle({
    x: 54,
    y: 560,
    width: 180,
    height: 70,
    color: rgb(0.2, 0.45, 0.85),
  });
  origP1.drawText("Status: Draft v1", {
    x: 70,
    y: 590,
    size: 13,
    font: origBold,
    color: rgb(1, 1, 1),
  });

  const revP1 = revDoc.addPage([595, 842]);
  revP1.drawText("Project Proposal - Q3 Research Study", {
    x: 54,
    y: 770,
    size: 20,
    font: revBold,
    color: rgb(0.1, 0.12, 0.16),
  });
  revP1.drawText("We surveyed 50 respondents across two regional offices.", {
    x: 54,
    y: 720,
    size: 12,
    font: revFont,
    color: rgb(0.18, 0.2, 0.24),
  });
  revP1.drawText("Estimated budget: $14,200 for field interviews and data review.", {
    x: 54,
    y: 696,
    size: 12,
    font: revFont,
    color: rgb(0.18, 0.2, 0.24),
  });
  revP1.drawText("All participant responses are anonymized before publication.", {
    x: 54,
    y: 672,
    size: 12,
    font: revFont,
    color: rgb(0.18, 0.2, 0.24),
  });
  revP1.drawRectangle({
    x: 54,
    y: 560,
    width: 180,
    height: 70,
    color: rgb(0.12, 0.62, 0.42),
  });
  revP1.drawText("Status: Final v2", {
    x: 70,
    y: 590,
    size: 13,
    font: revBold,
    color: rgb(1, 1, 1),
  });

  // Inserted Page 2 in Revised PDF (tests smart page matching!)
  const revInserted = revDoc.addPage([595, 842]);
  revInserted.drawText("Executive Summary (Inserted Page)", {
    x: 54,
    y: 770,
    size: 18,
    font: revBold,
    color: rgb(0.1, 0.12, 0.16),
  });
  revInserted.drawText(
    "This newly added page outlines privacy safeguards and timeline milestones.",
    { x: 54, y: 726, size: 12, font: revFont, color: rgb(0.18, 0.2, 0.24) }
  );

  // Original Page 2 -> Revised Page 3 (unchanged content!)
  const origP2 = origDoc.addPage([595, 842]);
  origP2.drawText("Methodology & Timeline", {
    x: 54,
    y: 770,
    size: 18,
    font: origBold,
    color: rgb(0.1, 0.12, 0.16),
  });
  origP2.drawText("Data collection runs for four weeks with weekly quality audits.", {
    x: 54,
    y: 726,
    size: 12,
    font: origFont,
    color: rgb(0.18, 0.2, 0.24),
  });

  const revP3 = revDoc.addPage([595, 842]);
  revP3.drawText("Methodology & Timeline", {
    x: 54,
    y: 770,
    size: 18,
    font: revBold,
    color: rgb(0.1, 0.12, 0.16),
  });
  revP3.drawText("Data collection runs for four weeks with weekly quality audits.", {
    x: 54,
    y: 726,
    size: 12,
    font: revFont,
    color: rgb(0.18, 0.2, 0.24),
  });

  const origBytes = await origDoc.save();
  const revBytes = await revDoc.save();

  return {
    originalFile: new File([new Uint8Array(origBytes)], "proposal-v1.pdf", {
      type: "application/pdf",
    }),
    revisedFile: new File([new Uint8Array(revBytes)], "proposal-v2.pdf", {
      type: "application/pdf",
    }),
  };
}
