import { GState, jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { earlyYearsRemark, isEarlyYearsClass } from "./early-years";
import { isGradeNineClass } from "./grade9-mock";
import { generateGradeNineMockPDF } from "./grade9-report-pdf";
import { ReportCardData, Subject } from "@/types";
import { formatName } from "@/lib/utils";
import { getPerformanceRemark } from "@/lib/grading";

type RGB = [number, number, number];

const NAVY: RGB = [24, 45, 72];
const GREEN: RGB = [0, 107, 63];
const GOLD: RGB = [219, 172, 34];
const RED: RGB = [190, 52, 52];
const LINE: RGB = [192, 202, 209];
const PALE: RGB = [247, 249, 248];
const MUTED: RGB = [91, 105, 116];
const WHITE: RGB = [255, 255, 255];

export function generateReportPDF(data: ReportCardData, subjects: Subject[], existingDoc?: jsPDF) {
  // Only Grade 9 gets the new school-mock aggregate format.
  // All other grades retain the existing report card without any change.
  if (isGradeNineClass(data.class.name)) return generateGradeNineMockPDF(data, subjects, existingDoc);
  // Existing document mode appends exactly one A4 page for each class learner.
  const doc = existingDoc ?? new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  if (existingDoc) doc.addPage();
  const reportPage = doc.getNumberOfPages();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 9;
  const contentWidth = pageWidth - margin * 2;
  const earlyYears = data.descriptiveMode ?? isEarlyYearsClass(data.class.name);
  let y = 10;

  const {
    student,
    school,
    class: cls,
    scores,
    attendance,
    affective,
    remarks,
    overallAverage,
    overallGrade,
    overallPosition,
    totalStudents,
    promotedTo,
  } = data;

  const subjectMap = new Map(subjects.map((subject) => [subject.id, subject]));
  const orderedScores = [...scores].sort(
    (a, b) =>
      (subjectMap.get(a.subjectId)?.order ?? 999) -
      (subjectMap.get(b.subjectId)?.order ?? 999),
  );
  const schoolName = school.name.toUpperCase();
  const learnerName = formatName(student.firstName, student.lastName, student.otherNames);
  const termText =
    school.currentTerm === 1
      ? "One (1)"
      : school.currentTerm === 2
        ? "Two (2)"
        : "Three (3)";

  const setStroke = (color: RGB = LINE, width = 0.35) => {
    doc.setDrawColor(color[0], color[1], color[2]);
    doc.setLineWidth(width);
  };

  const fillRect = (
    x: number,
    top: number,
    width: number,
    height: number,
    fill: RGB,
    radius = 2,
  ) => {
    doc.setFillColor(fill[0], fill[1], fill[2]);
    doc.roundedRect(x, top, width, height, radius, radius, "F");
  };

  const outlineRect = (
    x: number,
    top: number,
    width: number,
    height: number,
    color: RGB = LINE,
    radius = 2,
  ) => {
    setStroke(color);
    doc.roundedRect(x, top, width, height, radius, radius, "S");
  };

  const text = (
    value: string,
    x: number,
    top: number,
    size = 8,
    weight: "normal" | "bold" = "normal",
    color: RGB = NAVY,
    options?: Record<string, unknown>,
  ) => {
    doc.setFont("helvetica", weight);
    doc.setFontSize(size);
    doc.setTextColor(color[0], color[1], color[2]);
    doc.text(value, x, top, options as any);
  };

  const fit = (value: string, maxWidth: number, start: number, min: number) => {
    let size = start;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(size);
    if (doc.getTextWidth(value) > maxWidth) {
      size = Math.min(start, start * maxWidth / doc.getTextWidth(value));
      // Retain the full string even for unusually long names and school details.
      if (size >= min) size = Math.max(min, Math.floor(size * 10) / 10);
      else size = Math.floor(size * 10) / 10;
    }
    return size;
  };

  // Paint the logo over the finished page at low opacity so opaque table cells
  // cannot hide it. Enlarged and light enough to retain text readability.
  const addWatermark = () => {
    if (!school.logoUrl?.startsWith("data:image")) return;
    try {
      doc.saveGraphicsState();
      doc.setGState(new GState({ opacity: 0.07 }));
      doc.addImage(school.logoUrl, "PNG", pageWidth / 2 - 57, 91, 114, 114);
      doc.restoreGraphicsState();
    } catch {
      try { doc.restoreGraphicsState(); } catch { /* graphics state was not pushed */ }
    }
  };

  const drawPageFrame = () => {
    setStroke(NAVY, 0.55);
    doc.roundedRect(5.5, 5.5, pageWidth - 11, pageHeight - 11, 2.5, 2.5, "S");
    setStroke(GREEN, 0.35);
    doc.roundedRect(7.2, 7.2, pageWidth - 14.4, pageHeight - 14.4, 2, 2, "S");
  };

  const room = (height: number) => {
    if (y + height <= pageHeight - 17) return;
    throw new Error("This learner's report is too long for one A4 page. Shorten the remarks or review the number of subjects.");
  };

  const labelValue = (
    label: string,
    value: string,
    x: number,
    top: number,
    width: number,
  ) => {
    text(label.toUpperCase(), x, top, 9.5, "bold", MUTED);
    const display = value || "—";
    text(display, x, top + 5.1, fit(display, width, 12.5, 9), "bold", NAVY);
  };

  drawPageFrame();

  // Institutional header inspired by Ghanaian school report cards, but kept modern and compact.
  outlineRect(margin, y, contentWidth, 26, NAVY, 2.5);
  if (school.logoUrl?.startsWith("data:image")) {
    try {
      doc.addImage(school.logoUrl, "PNG", margin + 3, y + 3, 20, 20);
    } catch {
      /* optional school logo */
    }
  } else {
    fillRect(margin + 3, y + 3, 20, 20, PALE, 2);
    text("SCHOOL", margin + 13, y + 15, 8, "bold", MUTED, { align: "center" });
  }

  if (student.photoUrl?.startsWith("data:image")) {
    try {
      doc.addImage(student.photoUrl, "PNG", pageWidth - margin - 20, y + 2, 17, 22);
    } catch {
      /* optional learner photo */
    }
  } else {
    outlineRect(pageWidth - margin - 20, y + 2, 17, 22, LINE, 1.5);
    text("PHOTO", pageWidth - margin - 11.5, y + 14, 8, "bold", MUTED, { align: "center" });
  }

  const headerCenter = pageWidth / 2;
  const headerTextWidth = contentWidth - 50;
  text(
    schoolName,
    headerCenter,
    y + 6.9,
    fit(schoolName, headerTextWidth, 17, 11),
    "bold",
    GREEN,
    { align: "center" },
  );
  const location = [school.address, school.district, school.region]
    .filter(Boolean)
    .join(" · ");
  if (location)
    text(location, headerCenter, y + 12.5, fit(location,headerTextWidth,10,8), "normal", NAVY, { align: "center" });
  const contact = [school.phone, school.email].filter(Boolean).join("  ·  ");
  if (contact)
    text(contact, headerCenter, y + 18, fit(contact,headerTextWidth,10,8), "normal", MUTED, { align: "center" });
  if (school.headteacherName)
    text(
      `Headteacher: ${school.headteacherName}`,
      headerCenter,
      y + 23,
      fit(`Headteacher: ${school.headteacherName}`, headerTextWidth, 10, 8),
      "normal",
      MUTED,
      { align: "center" },
    );
  y += 28;

  fillRect(margin + 40, y, contentWidth - 80, 8, PALE, 1.5);
  outlineRect(margin + 40, y, contentWidth - 80, 8, NAVY, 1.5);
  text("TERMINAL REPORT CARD", pageWidth / 2, y + 5.8, 14, "bold", NAVY, {
    align: "center",
  });
  y += 10;

  // Compact learner information block.
  outlineRect(margin, y, contentWidth, 25, NAVY, 2.5);
  const left = margin + 5;
  const middle = margin + 89;
  const right = margin + 145;
  labelValue("Name", learnerName, left, y + 5, 79);
  labelValue("Class", cls.name, middle, y + 5, 50);
  labelValue("Gender", student.gender === "M" ? "Male" : "Female", right, y + 5, 43);
  labelValue("Admission no.", student.admissionNumber, left, y + 16, 79);
  labelValue("Term", termText, middle, y + 16, 50);
  labelValue("Academic year", school.academicYear, right, y + 16, 43);
  y += 27;

  const summaryGap = 3;
  const summaryWidth = (contentWidth - summaryGap * 3) / 4;
  const summary = [
    ["AVERAGE", scores.length ? `${overallAverage.toFixed(1)}%` : "—"],
    ["GRADE", scores.length ? overallGrade : "—"],
    ["POSITION", overallPosition ? `${overallPosition} / ${totalStudents}` : "—"],
    ["NO. ON ROLL", String(totalStudents)],
  ];
  if (!earlyYears) summary.forEach(([label, value], index) => {
    const x = margin + index * (summaryWidth + summaryGap);
    fillRect(x, y, summaryWidth, 13, index === 0 ? [237, 248, 243] : PALE, 1.8);
    text(label, x + 3.5, y + 4.7, 10, "bold", MUTED);
    text(value, x + 3.5, y + 10.8, 12.5, "bold", index === 0 ? GREEN : NAVY);
  });
  if (!earlyYears) y += 17;
  else y += 4; // Clear the learner information border above the child assessment heading.

  text(earlyYears ? "CHILD ASSESSMENT RECORD" : "ACADEMIC PERFORMANCE", margin, y + 1, 13, "bold", GREEN);
  setStroke(GOLD, 0.9);
  doc.line(margin, y + 2.6, margin + 28, y + 2.6);
  y += 5;

  const tableBody = orderedScores.map((score) => {
    if (earlyYears) return [subjectMap.get(score.subjectId)?.name || score.subjectId, earlyYearsRemark(score.descriptiveAssessment) ?? "Not assessed"];
    const total = Number(score.total);
    return [
      subjectMap.get(score.subjectId)?.name || score.subjectId,
      Number(score.sbaScaled).toFixed(1),
      Number(score.examScaled).toFixed(1),
      total.toFixed(1),
      score.grade || "-",
      score.position?.toString() || "-",
      score.subjectRemark || getPerformanceRemark(total),
    ];
  });

  // Pre-measure wrapped cells and teacher remarks. Spend space on readable
  // type first, not padding. Dense reports step down only if required.
  const columns = earlyYears ? [contentWidth - 48, 48] : [54, 19, 21, 18, 16, 13, contentWidth - 141];
  const header = earlyYears ? ["SUBJECT / LEARNING ACTIVITY", "REMARK"] :
    ["SUBJECT", `SBA ${school.sbaWeight}%`, `EXAM ${school.examWeight}%`, "TOTAL", "GRADE", "POS.", "REMARK"];
  const mmPerPoint = 25.4 / 72;
  const wrap = (value: string, width: number, size: number, bold = false): string[] => {
    doc.setFont("helvetica", bold ? "bold" : "normal");
    doc.setFontSize(size);
    return doc.splitTextToSize(value, width) as string[];
  };
  const remarkValues = [remarks?.classTeacherRemark || "No remark recorded.", remarks?.headteacherRemark || "No remark recorded."];
  const remarkSize = 12.5;
  const remarkWidth = contentWidth - 48;
  const remarkHeight = (value: string) => Math.max(10, wrap(value, remarkWidth, remarkSize).length * remarkSize * mmPerPoint * 1.15 + 3);
  // Measure BOTH development rows before allocating the subject-table height.
  // All descriptions use the same 13pt font, never independent single-line shrinking.
  const attendanceWidth = 50;
  const developmentWidth = contentWidth - attendanceWidth - 4;
  const developmentX = margin + attendanceWidth + 4;
  const developmentFont = 12.5;
  const developmentLineHeight = developmentFont * mmPerPoint * 1.15;
  const developmentGap = 4;
  const developmentInner = developmentWidth - 8 - developmentGap;
  const developmentColumns = [developmentInner * .60, developmentInner * .40];
  const labelWidth = 18;
  const development: Array<[string, string | undefined]> = [
    ["Conduct", affective?.conduct],
    ["Interest", affective?.interest],
    ["Attitude", affective?.attitude],
    ["Talent", affective?.talents],
  ];
  const developmentLines = development.map(([,value],i) =>
    wrap(value || "—", developmentColumns[i % 2] - labelWidth - 1, developmentFont));
  const rowLines = [Math.max(developmentLines[0].length, developmentLines[1].length),
    Math.max(developmentLines[2].length, developmentLines[3].length)];
  const firstRowStep = 7 + (rowLines[0] - 1) * developmentLineHeight;
  const infoHeight = Math.max(earlyYears ? 24 : 28,
    13 + firstRowStep + (rowLines[1] - 1) * developmentLineHeight + 4);
  const infoGapAfter = 5;
  const reserved = 2 + infoHeight + infoGapAfter + 5 + remarkValues.reduce((n,v)=>n+remarkHeight(v)+1,0) + (earlyYears ? 14 : 27) + 19;
  // Match the stricter room() boundary and allow 1mm for table rounding.
  const available = pageHeight - 18 - y - reserved;
  const pad = earlyYears ? 0.3 : 0.5;
  const headerSize = 10.5;
  const rowHeight = (cells: string[], size: number, head = false) =>
    Math.max(...cells.map((cell, i) => wrap(cell, columns[i] - 2 * pad, size, head || i === 0 || (!earlyYears && (i === 3 || i === 4))).length)) * size * mmPerPoint * 1.15 + 2 * pad;
  const tableSize = [12.5, 12, 11.5, 11, 10, 9].find(size =>
    rowHeight(header, headerSize, true) + tableBody.reduce((n,row)=>n+rowHeight(row,size),0) <= available
  );
  if (!tableSize) throw new Error("This report has too much content for a readable single A4 page. Review long remarks or the number of subjects.");
  autoTable(doc, {
    startY: y, head: [header], body: tableBody, theme: "grid",
    styles: { font: "helvetica", fontSize: tableSize, textColor: NAVY,
      cellPadding: pad, lineColor: LINE, lineWidth: 0.22, valign: "middle", overflow: "linebreak" },
    headStyles: { fillColor: NAVY, textColor: WHITE, fontStyle: "bold", fontSize: headerSize, halign: "center", cellPadding: pad },
    alternateRowStyles: { fillColor: [250, 251, 250] },
    columnStyles: Object.fromEntries(columns.map((width, i) => [i, {
      cellWidth: width, ...(i === 0 ? {fontStyle: "bold" as const} : {}),
      ...((earlyYears ? i === 1 : i > 0 && i < 6) ? {halign: "center" as const} : {}),
      ...(!earlyYears && (i === 3 || i === 4) ? {fontStyle: "bold" as const} : {}),
      ...(!earlyYears && i === 3 ? {textColor: RED} : {}),
    }])),
    margin: { left: margin, right: margin, bottom: 15 },
  });

  // Avoid splitting the subject table across pages or pushing the signatures
  // onto a second sheet. Both individual and class packs must be 1 page/learner.
  if (doc.getNumberOfPages() !== reportPage) {
    throw new Error("The subject table exceeds the printable area of a single A4 report.");
  }
  y = ((doc as any).lastAutoTable?.finalY || y) + 2;

  // Each panel has a heading and TWO content rows. The previous compact
  // 19 mm box placed the second Learner Development row outside its border,
  // on top of the following REMARKS heading. 28 mm reserves a full final
  // baseline plus comfortable bottom padding without overflowing A4.
  room(infoHeight + infoGapAfter);
  outlineRect(margin, y, attendanceWidth, infoHeight, LINE, 2);
  text("ATTENDANCE", margin + 4, y + 6.2, 12, "bold", GREEN);
  if (attendance) {
    const rate = attendance.totalDays
      ? ((attendance.daysPresent / attendance.totalDays) * 100).toFixed(1)
      : "0.0";
    text(`${attendance.daysPresent} / ${attendance.totalDays} days`, margin + 4, y + 13, 12.5, "bold", NAVY);
    text(`${rate}% attendance`, margin + 4, y + 19.5, 11, "normal", MUTED);
  } else if (school.termTotalDays) {
    text(`Total school days: ${school.termTotalDays}`, margin + 4, y + 13, 12, "bold", NAVY);
    text("Learner days present:", margin + 4, y + 18.4, 10, "normal", MUTED);
    text("not recorded", margin + 4, y + 22.6, 10, "normal", MUTED);
  } else {
    text("Not recorded", margin + 4, y + 13, 12, "normal", MUTED);
  }

  outlineRect(developmentX, y, developmentWidth, infoHeight, LINE, 2);
  text("LEARNER DEVELOPMENT", developmentX + 4, y + 6.2, 12, "bold", GREEN);
  development.forEach(([label], index) => {
    const col = index % 2;
    const row = Math.floor(index / 2);
    const x = developmentX + 4 + (col ? developmentColumns[0] + developmentGap : 0);
    const top = y + 13 + (row ? firstRowStep : 0);
    text(`${label}:`, x, top, 10, "bold", MUTED);
    developmentLines[index].forEach((line, i) =>
      text(line, x + labelWidth, top + i * developmentLineHeight, developmentFont, "normal", NAVY));
  });
  // Keep remarks entirely below BOTH panels, not merely below the first line
  // of attendance. This applies equally to short and long subject tables.
  y += infoHeight + infoGapAfter;

  room(5 + remarkValues.reduce((n,v)=>n+remarkHeight(v)+1,0));
  text("REMARKS", margin, y, 13, "bold", GREEN);
  setStroke(GOLD, 0.8);
  doc.line(margin, y + 2, margin + 18, y + 2);
  y += 4.5;

  const remarkRow = (label: string, value?: string) => {
    const display = value || "No remark recorded.";
    const h = remarkHeight(display);
    outlineRect(margin, y, contentWidth, h, LINE, 1.5);
    text(label, margin + 3, y + 5.6, 10.5, "bold", MUTED);
    const lines = wrap(display, remarkWidth, remarkSize);
    doc.setTextColor(NAVY[0], NAVY[1], NAVY[2]);
    doc.text(lines, margin + 45, y + 5.6, {lineHeightFactor:1.15});
    y += h + 1;
  };

  remarkRow("CLASS TEACHER", remarks?.classTeacherRemark);
  remarkRow("HEADTEACHER", remarks?.headteacherRemark);

  room(earlyYears ? 33 : 46);
  const nextTerm = school.nextTermBegins
    ? new Date(school.nextTermBegins + "T12:00:00").toLocaleDateString("en-GB", {
        day: "numeric", month: "long", year: "numeric",
      })
    : "Not yet announced";
  const totalMarks = scores.length
    ? `${scores.reduce((sum, s) => sum + Number(s.total), 0).toFixed(1)} / ${scores.length * 100}`
    : "No scores recorded";
  const facts: Array<[string, string]> = [
    ["PROMOTED TO", promotedTo || "Pending / not recorded"],
    ["NEXT TERM BEGINS", nextTerm],
    ...(!earlyYears ? [["TOTAL MARKS", totalMarks], ["RESULT SUMMARY", scores.length ? `${overallAverage.toFixed(1)}% - ${overallGrade}` : "No scores"]] as Array<[string,string]> : []),
  ];
  const factGap = 4;
  const factWidth = (contentWidth - factGap) / 2;
  facts.forEach(([label, value], index) => {
    const x = margin + (index % 2) * (factWidth + factGap);
    const top = y + Math.floor(index / 2) * 13;
    fillRect(x, top, factWidth, 12, PALE, 1.4);
    text(label, x + 3, top + 4.3, 10, "bold", MUTED);
    text(value, x + 3, top + 10.1, fit(value, factWidth - 6, 12.5, 9), "bold", NAVY);
  });
  y += earlyYears ? 14 : 27;

  const signatureWidth = (contentWidth - 14) / 2;
  [
    ["CLASS TEACHER'S SIGNATURE", margin],
    ["HEADTEACHER'S SIGNATURE", margin + signatureWidth + 14],
  ].forEach(([label, x]) => {
    const xx = Number(x);
    setStroke(NAVY, 0.35);
    doc.line(xx, y + 6, xx + signatureWidth, y + 6);
    text(String(label), xx, y + 11, 10, "bold", MUTED);
    text("Signature & date", xx, y + 16, 9, "normal", MUTED);
  });

  if (y + 18 > pageHeight - 15) throw new Error("Report content would overlap the footer.");
  const pages = doc.getNumberOfPages();
  if (pages !== reportPage) throw new Error("Report would exceed a single A4 page.");
  for (let page = reportPage; page <= pages; page++) {
    doc.setPage(page);
    if (page > 1) drawPageFrame();
    addWatermark();
    setStroke(LINE, 0.25);
    doc.line(margin, pageHeight - 14, pageWidth - margin, pageHeight - 14);
    text(
      `${school.name} · ${school.academicYear} · Term ${school.currentTerm} · Page 1 of 1`,
      pageWidth / 2,
      pageHeight - 9.5,
      8,
      "normal",
      MUTED,
      { align: "center" },
    );
  }

  return doc;
}
