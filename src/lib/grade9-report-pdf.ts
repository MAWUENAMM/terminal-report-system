import { GState, jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import type { ReportCardData, Subject } from "@/types";
import { formatName } from "@/lib/utils";
import { computeGradeNineMock, gradeNineExamScore, MANDATORY_CORE, SCHOOL_MOCK_BANDS } from "./grade9-mock";

/**
 * Grade 9 ONLY: printable, single-A4-page school mock report in the format
 * of the supplied JHS3 example. The A-E 1-5 bands belong to the SCHOOL MOCK
 * example, NOT to official WAEC Stanine grades. Aggregate selection follows
 * GES four mandatory core plus best two other subjects.
 *
 * This separate renderer leaves every other class's existing PDF unchanged.
 */
export function generateGradeNineMockPDF(
  data: ReportCardData,
  subjects: Subject[],
  existingDoc?: jsPDF,
): jsPDF {
  const doc = existingDoc ?? new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  if (existingDoc) doc.addPage();
  const targetPage = doc.getNumberOfPages();
  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();
  const m = 10;
  const blue: [number, number, number] = [28, 103, 184];
  const navy: [number, number, number] = [28, 53, 83];
  const pale: [number, number, number] = [232, 242, 253];
  const line: [number, number, number] = [193, 206, 219];
  const gray: [number, number, number] = [98, 112, 127];
  const white: [number, number, number] = [255, 255, 255];
  const subjectMap = new Map(subjects.map((s) => [s.id, s]));
  const ordered = [...data.scores].filter(s => gradeNineExamScore(s.examRaw) !== null).sort((a, b) =>
    (subjectMap.get(a.subjectId)?.order ?? 999) -
    (subjectMap.get(b.subjectId)?.order ?? 999),
  );
  const mock = computeGradeNineMock(ordered.map((s) => ({
    subjectId: s.subjectId,
    name: subjectMap.get(s.subjectId)?.name ?? s.subjectId,
    score: gradeNineExamScore(s.examRaw)!,
    position: s.position,
  })));
  const mockById = new Map(mock.rows.map((r) => [r.subjectId, r]));
  const setColor = (color: [number, number, number]) => {
    doc.setTextColor(color[0], color[1], color[2]);
  };
  const fill = (color: [number, number, number]) => {
    doc.setFillColor(color[0], color[1], color[2]);
  };
  const stroke = (color: [number, number, number]) => {
    doc.setDrawColor(color[0], color[1], color[2]);
  };
  const print = (
    value: string, x: number, y: number, size = 8,
    bold = false, color: [number, number, number] = navy,
    opts?: Record<string, unknown>,
  ) => {
    doc.setFont("helvetica", bold ? "bold" : "normal");
    doc.setFontSize(size);
    setColor(color);
    doc.text(value, x, y, opts as any);
  };
  const fitSize = (value: string, maxWidth: number, start = 13, _min = 7) => {
    let s = start;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(s);
    if (doc.getTextWidth(value) > maxWidth) s = Math.min(start, start * maxWidth / doc.getTextWidth(value));
    return s;
  };
  const panel = (x: number, y: number, w: number, h: number) => {
    stroke(line);
    doc.setLineWidth(0.3);
    doc.rect(x, y, w, h);
  };
  const bar = (title: string, y: number, h = 8) => {
    fill(blue);
    doc.rect(m, y, W - 2 * m, h, "F");
    print(title, m + 4, y + h / 2 + 2.2, 12, true, white);
  };
  const field = (label: string, value: string, x: number, y: number, maxWidth: number) => {
    print(label, x, y, 10, true, gray);
    print(value || "—", x, y + 5, fitSize(value || "—", maxWidth, 12.5, 9), true);
  };
  stroke(blue);
  doc.setLineWidth(0.65);
  doc.rect(5, 5, W - 10, H - 10);

  // School heading retains the real stored logo and the learner photograph.
  panel(m, 10, W - 2 * m, 29);
  if (data.school.logoUrl?.startsWith("data:image")) {
    try { doc.addImage(data.school.logoUrl, "PNG", m + 3, 13, 22, 22); }
    catch { /* School name remains the authoritative identifier. */ }
  }
  if (data.student.photoUrl?.startsWith("data:image")) {
    try { doc.addImage(data.student.photoUrl, "PNG", W - m - 21, 12, 18, 24); }
    catch { /* Some historical profiles lack a readable image. */ }
  }
  const heading = data.school.name.toUpperCase();
  print(heading, W / 2, 18, fitSize(heading, W - 90, 17, 10), true, blue, { align: "center" });
  const address = [data.school.address, data.school.district, data.school.region].filter(Boolean).join(" · ");
  if (address) print(address, W / 2, 23, fitSize(address, W - 90, 10, 7), false, gray, { align: "center" });
  const contact = [data.school.phone, data.school.email].filter(Boolean).join(" / ");
  if (contact) print(contact, W / 2, 27.3, fitSize(contact, W - 90, 10, 7), false, gray, { align: "center" });
  print("GRADE 9 / JHS 3", W / 2, 32.2, 13, true, navy, { align: "center" });
  print("BECE-STYLE SCHOOL MOCK / TERMINAL PERFORMANCE REPORT", W / 2, 36.7, 9, false, gray, { align: "center" });

  bar("CANDIDATE INFORMATION", 41, 7);
  panel(m, 48, W - 2 * m, 23);
  const name = formatName(data.student.firstName, data.student.lastName, data.student.otherNames);
  field("CANDIDATE", name, m + 4, 53.5, 84);
  field("ADMISSION NUMBER", data.student.admissionNumber, m + 92, 53.5, 52);
  const gender = data.student.gender === "M" ? "Male" : data.student.gender === "F" ? "Female" : "Not recorded";
  field("GENDER", gender, m + 150, 53.5, 33);
  field("CLASS", data.class.name, m + 4, 64.5, 91);
  field("ACADEMIC YEAR / TERM", data.school.academicYear + " / " + data.school.currentTerm, m + 105, 64.5, 75);

  print("EXAMINATION RESULTS", W / 2, 76.5, 14, true, blue, { align: "center" });
  doc.setLineWidth(0.2);
  stroke(line);
  doc.line(m, 78.5, W - m, 78.5);
  const body = ordered.map((s) => {
    const r = mockById.get(s.subjectId);
    return [
      subjectMap.get(s.subjectId)?.name ?? s.subjectId,
      gradeNineExamScore(s.examRaw)!.toFixed(1),
      r?.grade ?? "—",
      r?.point?.toString() ?? "—",
      s.position?.toString() ?? "—",
    ];
  });
  const remark = data.remarks?.classTeacherRemark || "No class-teacher remark recorded.";
  const headRemark = data.remarks?.headteacherRemark || "No headteacher remark recorded.";
  const wrap = (value: string, width: number, size: number, bold = false): string[] => {
    doc.setFont("helvetica", bold ? "bold" : "normal");
    doc.setFontSize(size);
    return doc.splitTextToSize(value, width) as string[];
  };
  const remarkSize = 12.5;
  const remarkLines = [remark,headRemark].map(value=>wrap(value, W - 67, remarkSize));
  const lineHeight = remarkSize * 25.4 / 72 * 1.15;
  const remarkHeights = remarkLines.map(lines=>Math.max(9,lines.length * lineHeight + 3));
  const remarkBoxH = remarkHeights.reduce((a,v)=>a+v,0);
  const widths = [85,35,22,22,26];
  const head = ["SUBJECT","EXAM / 100","GRADE","POINT","POS."];
  const pad = .65;
  const rowHeight = (cells: string[], size: number, heading = false) => Math.max(...cells.map((cell,i)=>wrap(cell,widths[i]-2*pad,size,heading||i<2||i===2||i===3).length))*size*25.4/72*1.15+2*pad;
  const available = H - 20 - 80 - (5+52+5+10+5+remarkBoxH+4+12);
  const tableSize = [12.5,12,11.5,11,10,9].find(size=>rowHeight(head,11,true)+body.reduce((n,row)=>n+rowHeight(row,size),0)<=available);
  if (!tableSize) throw new Error("Grade 9 report has too much content for a single A4 page.");
  autoTable(doc, {
    startY: 80,
    head: [[
      "SUBJECT", "EXAM / 100", "GRADE", "POINT", "POS.",
    ]],
    body,
    theme: "grid",
    styles: {
      font: "helvetica", fontSize: tableSize,
      cellPadding: pad,
      textColor: navy, lineColor: line, lineWidth: 0.18, valign: "middle",
      overflow: "linebreak",
    },
    headStyles: {
      fillColor: blue, textColor: white, fontStyle: "bold",
      fontSize: 11, halign: "center",
    },
    alternateRowStyles: { fillColor: [248, 251, 254] },
    columnStyles: {
      0: { cellWidth: 85, fontStyle: "bold" },
      1: { cellWidth: 35, halign: "center", fontStyle: "bold" },
      2: { cellWidth: 22, halign: "center", fontStyle: "bold" },
      3: { cellWidth: 22, halign: "center", fontStyle: "bold" },
      4: { cellWidth: 26, halign: "center" },
    },
    margin: { left: m, right: m, bottom: 20 },
  });
  if (doc.getNumberOfPages() !== targetPage) {
    throw new Error("The Grade 9 subject table exceeds one A4 page.");
  }
  const endY = (doc as any).lastAutoTable?.finalY ?? 100;
  const y = endY + 5;
  const leftW = 93;
  const gap = 4;
  const rightX = m + leftW + gap;
  const rightW = W - 2 * m - leftW - gap;
  const summaryH = 52;
  if (y + summaryH + 5 + 10 + 5 + remarkBoxH + 4 + 12 > H - 20) {
    throw new Error("Grade 9 has too many subjects to fit one A4 report page.");
  }
  panel(m, y, leftW, summaryH);
  panel(rightX, y, rightW, summaryH);
  print("PERFORMANCE SUMMARY", m + leftW / 2, y + 6, 12, true, blue, { align: "center" });
  fill(pale);
  doc.rect(m + 4, y + 9, leftW - 8, 22, "F");
  print("FOUR CORE + BEST TWO = AGGREGATE", m + leftW / 2, y + 15, 10, true, gray, { align: "center" });
  print(mock.aggregate === null ? "INCOMPLETE" : String(mock.aggregate), m + leftW / 2, y + 25,
    mock.aggregate === null ? 11 : 20, true, blue, { align: "center" });
  const boxW = (leftW - 8) / 3;
  [
    ["AVERAGE", mock.average === null ? "—" : mock.average.toFixed(1) + "%"],
    ["AGG. POS.", mock.aggregate !== null && data.gradeNineMockPosition ? String(data.gradeNineMockPosition) : "—"],
    ["TOTAL", mock.total === null ? "—" : mock.total.toFixed(1)],
  ].forEach(([label, value], i) => {
    const x = m + 4 + i * boxW;
    print(label, x + boxW / 2, y + 38, 10, true, gray, { align: "center" });
    print(value, x + boxW / 2, y + 45, fitSize(value, boxW - 3, 12.5, 10), true, blue, { align: "center" });
  });

  print("CORE SUBJECT PERFORMANCE", rightX + rightW / 2, y + 6, 11, true, blue, { align: "center" });
  const cores = MANDATORY_CORE.map((core) => ({
    name: core, row: mock.rows.find((r) => r.core === core),
  }));
  cores.forEach(({ name: core, row }, i) => {
    const yy = y + 14 + i * 6;
    if (i % 2 === 0) { fill([246, 250, 255]); doc.rect(rightX + 3, yy - 4.2, rightW - 6, 5.7, "F"); }
    print(core, rightX + 5, yy, fitSize(core,rightW-42,12,9), false, navy);
    print(row?.grade ?? "—", rightX + rightW - 21, yy, 12.5, true, blue, { align: "center" });
    print(row?.point?.toString() ?? "—", rightX + rightW - 8, yy, 12.5, true, blue, { align: "center" });
  });
  const selected = mock.rows.filter((r) => r.included && !r.core).map((r) => r.name);
  print("BEST TWO OTHERS", rightX + 5, y + 42, 10, true, gray);
  const choice = selected.length === 2 ? selected.join(", ") : "Pending complete results";
  print(choice, rightX + 5, y + 48, fitSize(choice, rightW - 10, 12, 8), true, navy);

  let below = y + summaryH + 5;
  const att = data.attendance;
  const rate = att && att.totalDays ? (100 * att.daysPresent / att.totalDays).toFixed(1) + "%" : "Not recorded";
  print("ATTENDANCE", m, below + 4, 10.5, true, blue);
  print(att ? String(att.daysPresent) + " / " + String(att.totalDays) + " days (" + rate + ")" : rate,
    m + 31, below + 4, fitSize(att ? String(att.daysPresent) + " / " + String(att.totalDays) + " days (" + rate + ")" : rate, 66, 12, 9), false);
  // Use the school-configured reopening date. A missing date is not guessed.
  const nextDate = data.school.nextTermBegins;
  const parsed = nextDate ? new Date(nextDate + "T12:00:00") : null;
  const nextTerm = parsed && !Number.isNaN(parsed.getTime())
    ? parsed.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })
    : "Not yet announced";
  print("NEXT TERM BEGINS", m + 102, below + 4, 10, true, blue);
  print(nextTerm, m + 146, below + 4, fitSize(nextTerm, 40, 12.5, 9), true);
  below += 10;

  print("REMARKS", m, below + 3, 13, true, blue);
  panel(m, below + 5, W - 2 * m, remarkBoxH);
  let rowTop = below + 5;
  ["CLASS TEACHER","HEADTEACHER"].forEach((label,i)=>{
    print(label,m+3,rowTop+5.4,10, true,gray);
    doc.setFont("helvetica","normal");doc.setFontSize(remarkSize);setColor(navy);
    doc.text(remarkLines[i],m+44,rowTop+5.4,{lineHeightFactor:1.15});
    rowTop += remarkHeights[i];
  });
  below = rowTop + 4;

  stroke(navy);
  doc.setLineWidth(0.25);
  doc.line(m + 8, below + 5, m + 83, below + 5);
  doc.line(W - m - 83, below + 5, W - m - 8, below + 5);
  print("CLASS TEACHER'S SIGNATURE", m + 45, below + 10, 10, true, gray, { align: "center" });
  print("HEADTEACHER'S SIGNATURE", W - m - 45, below + 10, 10, true, gray, { align: "center" });

  if (data.school.logoUrl?.startsWith("data:image")) {
    try {
      doc.saveGraphicsState();
      doc.setGState(new GState({ opacity: 0.08 }));
      doc.addImage(data.school.logoUrl, "PNG", W / 2 - 30, 112, 60, 60);
      doc.restoreGraphicsState();
    } catch { try { doc.restoreGraphicsState(); } catch { /* optional watermark */ } }
  }
  stroke(line);
  doc.line(m, H - 16, W - m, H - 16);
  const scale = SCHOOL_MOCK_BANDS.map((b, i) => {
    const max = i === 0 ? 100 : SCHOOL_MOCK_BANDS[i - 1].min - 1;
    return String(b.min) + "-" + String(max) + " " + b.grade + "(" + b.point + ")";
  }).join("  |  ");
  print("SCHOOL MOCK GRADE SCALE: " + scale, W / 2, H - 12, fitSize("SCHOOL MOCK GRADE SCALE: " + scale, W - 2*m, 9, 7), false, gray, { align: "center" });
  print("Internal BECE-style aggregate, NOT an official WAEC BECE result.", W / 2, H - 8.2,
    8.5, true, gray, { align: "center" });
  if (doc.getNumberOfPages() !== targetPage || below + 12 > H - 20) {
    throw new Error("The Grade 9 report would exceed one A4 page.");
  }
  return doc;
}
