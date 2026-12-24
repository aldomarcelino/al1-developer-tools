import type { Locale } from "../config.ts";
import type { CommonDictionary, Dictionary, NamespaceMap, NamespaceName } from "./types";

export type { CommonDictionary, Dictionary, NamespaceMap, NamespaceName } from "./types";

const commonLoaders = {
  en: () => import("./en/common.json", { with: { type: "json" } }),
  id: () => import("./id/common.json", { with: { type: "json" } }),
} satisfies Record<Locale, () => Promise<{ default: CommonDictionary }>>;

const namespaceLoaders: {
  [L in Locale]: { [K in NamespaceName]: () => Promise<{ default: NamespaceMap[K] }> };
} = {
  en: {
    about: () => import("./en/namespaces/about.json", { with: { type: "json" } }),
    apiClient: () => import("./en/namespaces/apiClient.json", { with: { type: "json" } }),
    assignmentTracker: () =>
      import("./en/namespaces/assignmentTracker.json", { with: { type: "json" } }),
    atsResumeChecker: () =>
      import("./en/namespaces/atsResumeChecker.json", { with: { type: "json" } }),
    barcodeGenerator: () =>
      import("./en/namespaces/barcodeGenerator.json", { with: { type: "json" } }),
    base64Url: () => import("./en/namespaces/base64Url.json", { with: { type: "json" } }),
    captionFormatter: () =>
      import("./en/namespaces/captionFormatter.json", { with: { type: "json" } }),
    characterCounter: () =>
      import("./en/namespaces/characterCounter.json", { with: { type: "json" } }),
    chmodCalculator: () =>
      import("./en/namespaces/chmodCalculator.json", { with: { type: "json" } }),
    citationGenerator: () =>
      import("./en/namespaces/citationGenerator.json", { with: { type: "json" } }),
    classScheduleMaker: () =>
      import("./en/namespaces/classScheduleMaker.json", { with: { type: "json" } }),
    codeToImage: () =>
      import("./en/namespaces/codeToImage.json", { with: { type: "json" } }),
    colorTools: () =>
      import("./en/namespaces/colorTools.json", { with: { type: "json" } }),
    contentPlanner: () =>
      import("./en/namespaces/contentPlanner.json", { with: { type: "json" } }),
    coverLetterBuilder: () =>
      import("./en/namespaces/coverLetterBuilder.json", { with: { type: "json" } }),
    cronBuilder: () =>
      import("./en/namespaces/cronBuilder.json", { with: { type: "json" } }),
    cssClampCalculator: () =>
      import("./en/namespaces/cssClampCalculator.json", { with: { type: "json" } }),
    csvStudio: () => import("./en/namespaces/csvStudio.json", { with: { type: "json" } }),
    curlToCode: () =>
      import("./en/namespaces/curlToCode.json", { with: { type: "json" } }),
    cvBuilder: () => import("./en/namespaces/cvBuilder.json", { with: { type: "json" } }),
    databaseSchemaDesigner: () =>
      import("./en/namespaces/databaseSchemaDesigner.json", { with: { type: "json" } }),
    dateCalculator: () =>
      import("./en/namespaces/dateCalculator.json", { with: { type: "json" } }),
    holidayLeavePlanner: () =>
      import("./en/namespaces/holidayLeavePlanner.json", { with: { type: "json" } }),
    diffViewer: () =>
      import("./en/namespaces/diffViewer.json", { with: { type: "json" } }),
    documentSubmission: () =>
      import("./en/namespaces/documentSubmission.json", { with: { type: "json" } }),
    exifViewerRemover: () =>
      import("./en/namespaces/exifViewerRemover.json", { with: { type: "json" } }),
    fakeData: () => import("./en/namespaces/fakeData.json", { with: { type: "json" } }),
    faviconGenerator: () =>
      import("./en/namespaces/faviconGenerator.json", { with: { type: "json" } }),
    flashcardMaker: () =>
      import("./en/namespaces/flashcardMaker.json", { with: { type: "json" } }),
    gpaIpkSimulator: () =>
      import("./en/namespaces/gpaIpkSimulator.json", { with: { type: "json" } }),
    graduationPlanner: () =>
      import("./en/namespaces/graduationPlanner.json", { with: { type: "json" } }),
    interviewStudio: () =>
      import("./en/namespaces/interviewStudio.json", { with: { type: "json" } }),
    graphingCalculator: () =>
      import("./en/namespaces/graphingCalculator.json", { with: { type: "json" } }),
    habitTracker: () =>
      import("./en/namespaces/habitTracker.json", { with: { type: "json" } }),
    hashGenerator: () =>
      import("./en/namespaces/hashGenerator.json", { with: { type: "json" } }),
    heicConverter: () =>
      import("./en/namespaces/heicConverter.json", { with: { type: "json" } }),
    hexViewer: () => import("./en/namespaces/hexViewer.json", { with: { type: "json" } }),
    home: () => import("./en/namespaces/home.json", { with: { type: "json" } }),
    htmlPlayground: () =>
      import("./en/namespaces/htmlPlayground.json", { with: { type: "json" } }),
    imageColorPicker: () =>
      import("./en/namespaces/imageColorPicker.json", { with: { type: "json" } }),
    imageCompressor: () =>
      import("./en/namespaces/imageCompressor.json", { with: { type: "json" } }),
    imagePdf: () => import("./en/namespaces/imagePdf.json", { with: { type: "json" } }),
    imageResizer: () =>
      import("./en/namespaces/imageResizer.json", { with: { type: "json" } }),
    imageResizerEditor: () =>
      import("./en/namespaces/imageResizerEditor.json", { with: { type: "json" } }),
    imageToText: () =>
      import("./en/namespaces/imageToText.json", { with: { type: "json" } }),
    invoiceGenerator: () =>
      import("./en/namespaces/invoiceGenerator.json", { with: { type: "json" } }),
    ipInspector: () =>
      import("./en/namespaces/ipInspector.json", { with: { type: "json" } }),
    jobApplicationTracker: () =>
      import("./en/namespaces/jobApplicationTracker.json", { with: { type: "json" } }),
    journalStudio: () =>
      import("./en/namespaces/journalStudio.json", { with: { type: "json" } }),
    jsonFormatter: () =>
      import("./en/namespaces/jsonFormatter.json", { with: { type: "json" } }),
    jsonPath: () => import("./en/namespaces/jsonPath.json", { with: { type: "json" } }),
    jsonToTypescript: () =>
      import("./en/namespaces/jsonToTypescript.json", { with: { type: "json" } }),
    jsonYamlConverter: () =>
      import("./en/namespaces/jsonYamlConverter.json", { with: { type: "json" } }),
    jwtDecoder: () =>
      import("./en/namespaces/jwtDecoder.json", { with: { type: "json" } }),
    jwtGenerator: () =>
      import("./en/namespaces/jwtGenerator.json", { with: { type: "json" } }),
    keyPairGenerator: () =>
      import("./en/namespaces/keyPairGenerator.json", { with: { type: "json" } }),
    latexEditor: () =>
      import("./en/namespaces/latexEditor.json", { with: { type: "json" } }),
    legal: () => import("./en/namespaces/legal.json", { with: { type: "json" } }),
    linkedinCarousel: () =>
      import("./en/namespaces/linkedinCarousel.json", { with: { type: "json" } }),
    loremIpsum: () =>
      import("./en/namespaces/loremIpsum.json", { with: { type: "json" } }),
    markdownEditor: () =>
      import("./en/namespaces/markdownEditor.json", { with: { type: "json" } }),
    markdownToPdf: () =>
      import("./en/namespaces/markdownToPdf.json", { with: { type: "json" } }),
    metadata: () => import("./en/namespaces/metadata.json", { with: { type: "json" } }),
    notFound: () => import("./en/namespaces/notFound.json", { with: { type: "json" } }),
    notesApp: () => import("./en/namespaces/notesApp.json", { with: { type: "json" } }),
    ogImageMaker: () =>
      import("./en/namespaces/ogImageMaker.json", { with: { type: "json" } }),
    backgroundRemover: () =>
      import("./en/namespaces/backgroundRemover.json", { with: { type: "json" } }),
    pasFotoStudio: () =>
      import("./en/namespaces/pasFotoStudio.json", { with: { type: "json" } }),
    pdfCompare: () =>
      import("./en/namespaces/pdfCompare.json", { with: { type: "json" } }),
    pdfCompressor: () =>
      import("./en/namespaces/pdfCompressor.json", { with: { type: "json" } }),
    pdfEditor: () => import("./en/namespaces/pdfEditor.json", { with: { type: "json" } }),
    pdfMerge: () => import("./en/namespaces/pdfMerge.json", { with: { type: "json" } }),
    pdfScanInterleave: () =>
      import("./en/namespaces/pdfScanInterleave.json", { with: { type: "json" } }),
    pdfSignature: () =>
      import("./en/namespaces/pdfSignature.json", { with: { type: "json" } }),
    pdfToImage: () =>
      import("./en/namespaces/pdfToImage.json", { with: { type: "json" } }),
    pdfToMarkdown: () =>
      import("./en/namespaces/pdfToMarkdown.json", { with: { type: "json" } }),
    pdfToWord: () => import("./en/namespaces/pdfToWord.json", { with: { type: "json" } }),
    percentageCalculator: () =>
      import("./en/namespaces/percentageCalculator.json", { with: { type: "json" } }),
    planner: () => import("./en/namespaces/planner.json", { with: { type: "json" } }),
    pptxTools: () => import("./en/namespaces/pptxTools.json", { with: { type: "json" } }),
    qaBugReport: () =>
      import("./en/namespaces/qaBugReport.json", { with: { type: "json" } }),
    qrCodeGenerator: () =>
      import("./en/namespaces/qrCodeGenerator.json", { with: { type: "json" } }),
    realCostCalculator: () =>
      import("./en/namespaces/realCostCalculator.json", { with: { type: "json" } }),
    recorderGuide: () =>
      import("./en/namespaces/recorderGuide.json", { with: { type: "json" } }),
    recorderWorkspace: () =>
      import("./en/namespaces/recorderWorkspace.json", { with: { type: "json" } }),
    regexTester: () =>
      import("./en/namespaces/regexTester.json", { with: { type: "json" } }),
    researchManager: () =>
      import("./en/namespaces/researchManager.json", { with: { type: "json" } }),
    salaryComparator: () =>
      import("./en/namespaces/salaryComparator.json", { with: { type: "json" } }),
    scientificCalculator: () =>
      import("./en/namespaces/scientificCalculator.json", { with: { type: "json" } }),
    screenRecorder: () =>
      import("./en/namespaces/screenRecorder.json", { with: { type: "json" } }),
    screenshotStudio: () =>
      import("./en/namespaces/screenshotStudio.json", { with: { type: "json" } }),
    settings: () => import("./en/namespaces/settings.json", { with: { type: "json" } }),
    sqlFormatter: () =>
      import("./en/namespaces/sqlFormatter.json", { with: { type: "json" } }),
    studentDashboard: () =>
      import("./en/namespaces/studentDashboard.json", { with: { type: "json" } }),
    subnetCalculator: () =>
      import("./en/namespaces/subnetCalculator.json", { with: { type: "json" } }),
    subtitleStudio: () =>
      import("./en/namespaces/subtitleStudio.json", { with: { type: "json" } }),
    svgOptimizer: () =>
      import("./en/namespaces/svgOptimizer.json", { with: { type: "json" } }),
    teleprompter: () =>
      import("./en/namespaces/teleprompter.json", { with: { type: "json" } }),
    textCleaner: () =>
      import("./en/namespaces/textCleaner.json", { with: { type: "json" } }),
    timestampConverter: () =>
      import("./en/namespaces/timestampConverter.json", { with: { type: "json" } }),
    timezonePlanner: () =>
      import("./en/namespaces/timezonePlanner.json", { with: { type: "json" } }),
    totpGenerator: () =>
      import("./en/namespaces/totpGenerator.json", { with: { type: "json" } }),
    unitConverter: () =>
      import("./en/namespaces/unitConverter.json", { with: { type: "json" } }),
    utmLinkBuilder: () =>
      import("./en/namespaces/utmLinkBuilder.json", { with: { type: "json" } }),
    uuidGenerator: () =>
      import("./en/namespaces/uuidGenerator.json", { with: { type: "json" } }),
    videoStudio: () =>
      import("./en/namespaces/videoStudio.json", { with: { type: "json" } }),
    voiceStudio: () =>
      import("./en/namespaces/voiceStudio.json", { with: { type: "json" } }),
    watermarkKtp: () =>
      import("./en/namespaces/watermarkKtp.json", { with: { type: "json" } }),
    webhookPreview: () =>
      import("./en/namespaces/webhookPreview.json", { with: { type: "json" } }),
    wordToPdf: () => import("./en/namespaces/wordToPdf.json", { with: { type: "json" } }),
    xmlFormatter: () =>
      import("./en/namespaces/xmlFormatter.json", { with: { type: "json" } }),
    zipTool: () => import("./en/namespaces/zipTool.json", { with: { type: "json" } }),
  },
  id: {
    about: () => import("./id/namespaces/about.json", { with: { type: "json" } }),
    apiClient: () => import("./id/namespaces/apiClient.json", { with: { type: "json" } }),
    assignmentTracker: () =>
      import("./id/namespaces/assignmentTracker.json", { with: { type: "json" } }),
    atsResumeChecker: () =>
      import("./id/namespaces/atsResumeChecker.json", { with: { type: "json" } }),
    barcodeGenerator: () =>
      import("./id/namespaces/barcodeGenerator.json", { with: { type: "json" } }),
    base64Url: () => import("./id/namespaces/base64Url.json", { with: { type: "json" } }),
    captionFormatter: () =>
      import("./id/namespaces/captionFormatter.json", { with: { type: "json" } }),
    characterCounter: () =>
      import("./id/namespaces/characterCounter.json", { with: { type: "json" } }),
    chmodCalculator: () =>
      import("./id/namespaces/chmodCalculator.json", { with: { type: "json" } }),
    citationGenerator: () =>
      import("./id/namespaces/citationGenerator.json", { with: { type: "json" } }),
    classScheduleMaker: () =>
      import("./id/namespaces/classScheduleMaker.json", { with: { type: "json" } }),
    codeToImage: () =>
      import("./id/namespaces/codeToImage.json", { with: { type: "json" } }),
    colorTools: () =>
      import("./id/namespaces/colorTools.json", { with: { type: "json" } }),
    contentPlanner: () =>
      import("./id/namespaces/contentPlanner.json", { with: { type: "json" } }),
    coverLetterBuilder: () =>
      import("./id/namespaces/coverLetterBuilder.json", { with: { type: "json" } }),
    cronBuilder: () =>
      import("./id/namespaces/cronBuilder.json", { with: { type: "json" } }),
    cssClampCalculator: () =>
      import("./id/namespaces/cssClampCalculator.json", { with: { type: "json" } }),
    csvStudio: () => import("./id/namespaces/csvStudio.json", { with: { type: "json" } }),
    curlToCode: () =>
      import("./id/namespaces/curlToCode.json", { with: { type: "json" } }),
    cvBuilder: () => import("./id/namespaces/cvBuilder.json", { with: { type: "json" } }),
    databaseSchemaDesigner: () =>
      import("./id/namespaces/databaseSchemaDesigner.json", { with: { type: "json" } }),
    dateCalculator: () =>
      import("./id/namespaces/dateCalculator.json", { with: { type: "json" } }),
    holidayLeavePlanner: () =>
      import("./id/namespaces/holidayLeavePlanner.json", { with: { type: "json" } }),
    diffViewer: () =>
      import("./id/namespaces/diffViewer.json", { with: { type: "json" } }),
    documentSubmission: () =>
      import("./id/namespaces/documentSubmission.json", { with: { type: "json" } }),
    exifViewerRemover: () =>
      import("./id/namespaces/exifViewerRemover.json", { with: { type: "json" } }),
    fakeData: () => import("./id/namespaces/fakeData.json", { with: { type: "json" } }),
    faviconGenerator: () =>
      import("./id/namespaces/faviconGenerator.json", { with: { type: "json" } }),
    flashcardMaker: () =>
      import("./id/namespaces/flashcardMaker.json", { with: { type: "json" } }),
    gpaIpkSimulator: () =>
      import("./id/namespaces/gpaIpkSimulator.json", { with: { type: "json" } }),
    graduationPlanner: () =>
      import("./id/namespaces/graduationPlanner.json", { with: { type: "json" } }),
    interviewStudio: () =>
      import("./id/namespaces/interviewStudio.json", { with: { type: "json" } }),
    graphingCalculator: () =>
      import("./id/namespaces/graphingCalculator.json", { with: { type: "json" } }),
    habitTracker: () =>
      import("./id/namespaces/habitTracker.json", { with: { type: "json" } }),
    hashGenerator: () =>
      import("./id/namespaces/hashGenerator.json", { with: { type: "json" } }),
    heicConverter: () =>
      import("./id/namespaces/heicConverter.json", { with: { type: "json" } }),
    hexViewer: () => import("./id/namespaces/hexViewer.json", { with: { type: "json" } }),
    home: () => import("./id/namespaces/home.json", { with: { type: "json" } }),
    htmlPlayground: () =>
      import("./id/namespaces/htmlPlayground.json", { with: { type: "json" } }),
    imageColorPicker: () =>
      import("./id/namespaces/imageColorPicker.json", { with: { type: "json" } }),
    imageCompressor: () =>
      import("./id/namespaces/imageCompressor.json", { with: { type: "json" } }),
    imagePdf: () => import("./id/namespaces/imagePdf.json", { with: { type: "json" } }),
    imageResizer: () =>
      import("./id/namespaces/imageResizer.json", { with: { type: "json" } }),
    imageResizerEditor: () =>
      import("./id/namespaces/imageResizerEditor.json", { with: { type: "json" } }),
    imageToText: () =>
      import("./id/namespaces/imageToText.json", { with: { type: "json" } }),
    invoiceGenerator: () =>
      import("./id/namespaces/invoiceGenerator.json", { with: { type: "json" } }),
    ipInspector: () =>
      import("./id/namespaces/ipInspector.json", { with: { type: "json" } }),
    jobApplicationTracker: () =>
      import("./id/namespaces/jobApplicationTracker.json", { with: { type: "json" } }),
    journalStudio: () =>
      import("./id/namespaces/journalStudio.json", { with: { type: "json" } }),
    jsonFormatter: () =>
      import("./id/namespaces/jsonFormatter.json", { with: { type: "json" } }),
    jsonPath: () => import("./id/namespaces/jsonPath.json", { with: { type: "json" } }),
    jsonToTypescript: () =>
      import("./id/namespaces/jsonToTypescript.json", { with: { type: "json" } }),
    jsonYamlConverter: () =>
      import("./id/namespaces/jsonYamlConverter.json", { with: { type: "json" } }),
    jwtDecoder: () =>
      import("./id/namespaces/jwtDecoder.json", { with: { type: "json" } }),
    jwtGenerator: () =>
      import("./id/namespaces/jwtGenerator.json", { with: { type: "json" } }),
    keyPairGenerator: () =>
      import("./id/namespaces/keyPairGenerator.json", { with: { type: "json" } }),
    latexEditor: () =>
      import("./id/namespaces/latexEditor.json", { with: { type: "json" } }),
    legal: () => import("./id/namespaces/legal.json", { with: { type: "json" } }),
    linkedinCarousel: () =>
      import("./id/namespaces/linkedinCarousel.json", { with: { type: "json" } }),
    loremIpsum: () =>
      import("./id/namespaces/loremIpsum.json", { with: { type: "json" } }),
    markdownEditor: () =>
      import("./id/namespaces/markdownEditor.json", { with: { type: "json" } }),
    markdownToPdf: () =>
      import("./id/namespaces/markdownToPdf.json", { with: { type: "json" } }),
    metadata: () => import("./id/namespaces/metadata.json", { with: { type: "json" } }),
    notFound: () => import("./id/namespaces/notFound.json", { with: { type: "json" } }),
    notesApp: () => import("./id/namespaces/notesApp.json", { with: { type: "json" } }),
    ogImageMaker: () =>
      import("./id/namespaces/ogImageMaker.json", { with: { type: "json" } }),
    backgroundRemover: () =>
      import("./id/namespaces/backgroundRemover.json", { with: { type: "json" } }),
    pasFotoStudio: () =>
      import("./id/namespaces/pasFotoStudio.json", { with: { type: "json" } }),
    pdfCompare: () =>
      import("./id/namespaces/pdfCompare.json", { with: { type: "json" } }),
    pdfCompressor: () =>
      import("./id/namespaces/pdfCompressor.json", { with: { type: "json" } }),
    pdfEditor: () => import("./id/namespaces/pdfEditor.json", { with: { type: "json" } }),
    pdfMerge: () => import("./id/namespaces/pdfMerge.json", { with: { type: "json" } }),
    pdfScanInterleave: () =>
      import("./id/namespaces/pdfScanInterleave.json", { with: { type: "json" } }),
    pdfSignature: () =>
      import("./id/namespaces/pdfSignature.json", { with: { type: "json" } }),
    pdfToImage: () =>
      import("./id/namespaces/pdfToImage.json", { with: { type: "json" } }),
    pdfToMarkdown: () =>
      import("./id/namespaces/pdfToMarkdown.json", { with: { type: "json" } }),
    pdfToWord: () => import("./id/namespaces/pdfToWord.json", { with: { type: "json" } }),
    percentageCalculator: () =>
      import("./id/namespaces/percentageCalculator.json", { with: { type: "json" } }),
    planner: () => import("./id/namespaces/planner.json", { with: { type: "json" } }),
    pptxTools: () => import("./id/namespaces/pptxTools.json", { with: { type: "json" } }),
    qaBugReport: () =>
      import("./id/namespaces/qaBugReport.json", { with: { type: "json" } }),
    qrCodeGenerator: () =>
      import("./id/namespaces/qrCodeGenerator.json", { with: { type: "json" } }),
    realCostCalculator: () =>
      import("./id/namespaces/realCostCalculator.json", { with: { type: "json" } }),
    recorderGuide: () =>
      import("./id/namespaces/recorderGuide.json", { with: { type: "json" } }),
    recorderWorkspace: () =>
      import("./id/namespaces/recorderWorkspace.json", { with: { type: "json" } }),
    regexTester: () =>
      import("./id/namespaces/regexTester.json", { with: { type: "json" } }),
    researchManager: () =>
      import("./id/namespaces/researchManager.json", { with: { type: "json" } }),
    salaryComparator: () =>
      import("./id/namespaces/salaryComparator.json", { with: { type: "json" } }),
    scientificCalculator: () =>
      import("./id/namespaces/scientificCalculator.json", { with: { type: "json" } }),
    screenRecorder: () =>
      import("./id/namespaces/screenRecorder.json", { with: { type: "json" } }),
    screenshotStudio: () =>
      import("./id/namespaces/screenshotStudio.json", { with: { type: "json" } }),
    settings: () => import("./id/namespaces/settings.json", { with: { type: "json" } }),
    sqlFormatter: () =>
      import("./id/namespaces/sqlFormatter.json", { with: { type: "json" } }),
    studentDashboard: () =>
      import("./id/namespaces/studentDashboard.json", { with: { type: "json" } }),
    subnetCalculator: () =>
      import("./id/namespaces/subnetCalculator.json", { with: { type: "json" } }),
    subtitleStudio: () =>
      import("./id/namespaces/subtitleStudio.json", { with: { type: "json" } }),
    svgOptimizer: () =>
      import("./id/namespaces/svgOptimizer.json", { with: { type: "json" } }),
    teleprompter: () =>
      import("./id/namespaces/teleprompter.json", { with: { type: "json" } }),
    textCleaner: () =>
      import("./id/namespaces/textCleaner.json", { with: { type: "json" } }),
    timestampConverter: () =>
      import("./id/namespaces/timestampConverter.json", { with: { type: "json" } }),
    timezonePlanner: () =>
      import("./id/namespaces/timezonePlanner.json", { with: { type: "json" } }),
    totpGenerator: () =>
      import("./id/namespaces/totpGenerator.json", { with: { type: "json" } }),
    unitConverter: () =>
      import("./id/namespaces/unitConverter.json", { with: { type: "json" } }),
    utmLinkBuilder: () =>
      import("./id/namespaces/utmLinkBuilder.json", { with: { type: "json" } }),
    uuidGenerator: () =>
      import("./id/namespaces/uuidGenerator.json", { with: { type: "json" } }),
    videoStudio: () =>
      import("./id/namespaces/videoStudio.json", { with: { type: "json" } }),
    voiceStudio: () =>
      import("./id/namespaces/voiceStudio.json", { with: { type: "json" } }),
    watermarkKtp: () =>
      import("./id/namespaces/watermarkKtp.json", { with: { type: "json" } }),
    webhookPreview: () =>
      import("./id/namespaces/webhookPreview.json", { with: { type: "json" } }),
    wordToPdf: () => import("./id/namespaces/wordToPdf.json", { with: { type: "json" } }),
    xmlFormatter: () =>
      import("./id/namespaces/xmlFormatter.json", { with: { type: "json" } }),
    zipTool: () => import("./id/namespaces/zipTool.json", { with: { type: "json" } }),
  },
};

export async function loadCommonDictionary(locale: Locale): Promise<CommonDictionary> {
  return (await commonLoaders[locale]()).default;
}

export async function loadNamespace<K extends NamespaceName>(
  locale: Locale,
  namespace: K
): Promise<NamespaceMap[K]> {
  return (await namespaceLoaders[locale][namespace]()).default;
}

export async function loadNamespaces<K extends NamespaceName>(
  locale: Locale,
  namespaces: readonly K[]
): Promise<Partial<Pick<Dictionary, K>>> {
  const entries = await Promise.all(
    namespaces.map(async (ns) => [ns, await loadNamespace(locale, ns)] as const)
  );
  return Object.fromEntries(entries) as Partial<Pick<Dictionary, K>>;
}
