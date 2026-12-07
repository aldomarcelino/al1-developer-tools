const report = (text: {
  title: string;
  author: string;
  objective: string;
  objectiveText: string;
  method: string;
  methodText: string;
  results: string;
  resultsText: string;
  conclusion: string;
  conclusionText: string;
}) => String.raw`\documentclass[11pt,a4paper]{article}
\usepackage[T1]{fontenc}
\usepackage{lmodern}
\usepackage[margin=25mm]{geometry}
\usepackage{amsmath}

\title{${text.title}}
\author{${text.author}}
\date{\today}

\begin{document}
\maketitle

\section{${text.objective}}
${text.objectiveText}

\section{${text.method}}
${text.methodText}

\section{${text.results}}
${text.resultsText}
\begin{equation}
  k = \frac{F}{\Delta x}
\end{equation}

\begin{center}
\begin{tabular}{r r}
\hline
$F$ (N) & $\Delta x$ (m) \\
\hline
1.0 & 0.02 \\
2.0 & 0.04 \\
3.0 & 0.06 \\
\hline
\end{tabular}
\end{center}

\section{${text.conclusion}}
${text.conclusionText}
\end{document}
`;

export const labReportTemplates = {
  en: report({
    title: "Lab Report: Hooke's Law",
    author: "Your name",
    objective: "Objective",
    objectiveText: "Measure the spring constant of a coil spring.",
    method: "Method",
    methodText:
      "Hang three loads from the spring and record the change in length for each load.",
    results: "Results",
    resultsText:
      "Calculate the spring constant from the applied force and the extension.",
    conclusion: "Conclusion",
    conclusionText: "The measurements give an estimated spring constant of $50$ N/m.",
  }),
  id: report({
    title: "Laporan Praktikum: Hukum Hooke",
    author: "Nama mahasiswa",
    objective: "Tujuan",
    objectiveText: "Mengukur konstanta pegas dari hubungan gaya dan pertambahan panjang.",
    method: "Metode",
    methodText:
      "Gantung tiga beban pada pegas dan catat pertambahan panjang untuk tiap beban.",
    results: "Hasil",
    resultsText: "Hitung konstanta pegas berdasarkan gaya dan pertambahan panjang.",
    conclusion: "Kesimpulan",
    conclusionText: "Dari pengukuran ini, konstanta pegas diperkirakan sebesar $50$ N/m.",
  }),
};
