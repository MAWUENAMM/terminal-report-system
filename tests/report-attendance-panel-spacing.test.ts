import assert from "node:assert/strict";
import test from "node:test";
import { generateReportPDF } from "../src/lib/report-pdf";
import type { ReportCardData, Subject } from "../src/types";

// Regression for correction.pdf: Grade 8 learner ADJEI OBED, nine subjects.
const nineSubjects: Subject[] = [
  "RME", "COMPUTING", "SCIENCE", "ENGLISH LANGUAGE", "SOCIAL STUDIES",
  "CREATIVE ARTS", "MATHEMATICS", "CAREER TECHNOLOGY", "GHANAIAN LANGUAGE",
].map((name, i) => ({ id: `sub-${i}`, name, level: "JHS", order: i, isCore: true }));

function gradeEightData(subjects: Subject[]): ReportCardData {
  return {
    school: {
      id: "ark", name: "THE ARK ACADEMY", academicYear: "2026/2027",
      currentTerm: 1, sbaWeight: 50, examWeight: 50,
      termTotalDays: 62, nextTermBegins: "2027-01-05",
      gradingScale: { id: "default", name: "School", grades: [] },
    },
    student: {
      id: "ARK188", admissionNumber: "ARK188", firstName: "ADJEI",
      lastName: "OBED", gender: "M", classId: "grade8",
      status: "ACTIVE", createdAt: "2026-01-01",
    },
    class: { id: "grade8", name: "GRADE 8", level: "JHS", academicYear: "2026/2027" },
    scores: subjects.map((subject, index) => ({
      id: `s-${index}`, studentId: "ARK188", classId: "grade8",
      subjectId: subject.id, term: 1, academicYear: "2026/2027",
      sbaScaled: 46.7, examScaled: 28, total: 74.7,
      grade: "B", position: 1, subjectRemark: "HIGHER",
    })),
    overallAverage: 76.6, overallGrade: "B", overallPosition: 1, totalStudents: 8,
  };
}

// jsPDF uses PDF points, bottom-origin, and prints each label as a text operator.
function textBaselineY(pdf: string, label: string): number {
  const token = `(${label}) Tj`;
  const i = pdf.indexOf(token);
  assert.ok(i >= 0, `Missing PDF label ${label}`);
  const command = pdf.slice(Math.max(0, i - 200), i);
  const matched = command.match(/([0-9.]+) ([0-9.]+) Td\s*$/);
  assert.ok(matched, `PDF coordinates not found for ${label}`);
  return Number(matched[2]);
}

test("Grade 8 attendance/development panel contains its second row and clears Remarks", () => {
  const doc = generateReportPDF(gradeEightData(nineSubjects), nineSubjects);
  assert.equal(doc.getNumberOfPages(), 1, "Report must remain on exactly one A4 page");
  const pdf = doc.output();
  const attendanceHeading = textBaselineY(pdf, "ATTENDANCE");
  const developmentHeading = textBaselineY(pdf, "LEARNER DEVELOPMENT");
  const conduct = textBaselineY(pdf, "Conduct:");
  const attitude = textBaselineY(pdf, "Attitude:");
  const interest = textBaselineY(pdf, "Interest:");
  const talent = textBaselineY(pdf, "Talent:");
  const remarks = textBaselineY(pdf, "REMARKS");
  assert.ok(Math.abs(attendanceHeading - developmentHeading) < 0.1, "Panels must share their top alignment");
  assert.ok(Math.abs(conduct - interest) < 0.1, "First development row should align");
  assert.ok(Math.abs(attitude - talent) < 0.1, "Second development row should align");
  // Panel has 28 mm height, and its heading baseline is 6.2 mm from the top.
  const panelBottomY = attendanceHeading - (28 - 6.2) * (72 / 25.4);
  assert.ok(attitude > panelBottomY + 10, "Second development row must sit INSIDE panel border");
  assert.ok(remarks < panelBottomY - 10, "Remarks must begin below the entire panel");
  assert.ok(attitude - remarks > 26, "Second row and Remarks need meaningful clearance");
  assert.ok(pdf.includes("Total school days: 62"));
});

test("Eleven-subject A4 report retains the same non-overlapping marked area", () => {
  const eleven = [...nineSubjects,
    { id: "sub-9", name: "PHYSICAL EDUCATION", level: "JHS", order: 9, isCore: true },
    { id: "sub-10", name: "MUSIC", level: "JHS", order: 10, isCore: true },
  ] as Subject[];
  const doc = generateReportPDF(gradeEightData(eleven), eleven);
  assert.equal(doc.getNumberOfPages(), 1);
  const body = doc.output();
  assert.ok(textBaselineY(body, "Attitude:") - textBaselineY(body, "REMARKS") > 26);
});

function fontAtText(pdf:string, label:string):number {
  const token = "(" + label + ") Tj";
  const index = pdf.indexOf(token);
  assert.ok(index >= 0, "Missing " + label);
  const fonts = [...pdf.slice(0,index).matchAll(/\/F\d+\s+([\d.]+)\s+Tf/g)];
  assert.ok(fonts.length, "No preceding font command");
  return Number(fonts[fonts.length-1][1]);
}
test("nine-subject Grade 8 prints readable 12.5 point values, including teacher remarks",()=>{
  const data=gradeEightData(nineSubjects);
  data.remarks={id:"demo-remark",studentId:data.student.id,term:1,academicYear:"2026/2027",classTeacherRemark:"A promising student. Aim higher.",headteacherRemark:"Keep working hard."};
  const doc=generateReportPDF(data,nineSubjects);
  assert.equal(doc.getNumberOfPages(),1);
  const pdf=doc.output();
  for(const label of ["COMPUTING","74.7","HIGHER","A promising student. Aim higher.","76.6%"]) {
    assert.equal(fontAtText(pdf,label),12.5, label + " must print at 12.5pt");
  }
  assert.ok(pdf.includes("5 January 2027"));
  assert.ok(textBaselineY(pdf,"CLASS TEACHER'S SIGNATURE") > textBaselineY(pdf,"THE ARK ACADEMY · 2026/2027 · Term 1 · Page 1 of 1")+12);
});

test("long learner-development descriptions wrap at one consistent 12.5pt size, without collisions",()=>{
  const five = nineSubjects.slice(0,5);
  const data=gradeEightData(five);
  data.class={...data.class,name:"KG1",level:"KG"};
  data.affective={id:"demo-development",studentId:data.student.id,term:1,academicYear:"2026/2027",
    conduct:"Is dependable and can be trusted with responsibilities.",
    attitude:"Shows a positive attitude towards learning",
    interest:"Creative writing",talents:"Mathematical reasoning"};
  const doc=generateReportPDF(data,five);
  const pdf=doc.output();
  assert.equal(doc.getNumberOfPages(),1);
  const positions=(label:string)=>{
    const i=pdf.indexOf("("+label+") Tj");
    assert.ok(i>=0,label);
    const match=pdf.slice(Math.max(0,i-200),i).match(/([0-9.]+) ([0-9.]+) Td\s*$/);
    assert.ok(match,label);
    return {x:Number(match[1]),y:Number(match[2]),font:fontAtText(pdf,label)};
  };
  const textBetween=pdf.slice(pdf.indexOf("(Conduct:) Tj"),pdf.indexOf("(REMARKS) Tj"));
  const lines=[...textBetween.matchAll(/\(([^()]+)\) Tj/g)].map(m=>m[1]);
  const descriptions=lines.filter(v=>!["Conduct:","Interest:","Attitude:","Talent:"].includes(v));
  assert.ok(descriptions.length>=6,"Long descriptions must wrap");
  for(const line of descriptions) assert.equal(fontAtText(pdf,line),12.5,line);
  assert.ok(descriptions.join(" ").includes("Is dependable and can be trusted with responsibilities."));
  assert.ok(descriptions.join(" ").includes("Shows a positive attitude towards learning"));
  assert.ok(descriptions.join(" ").includes("Creative writing"));
  assert.ok(descriptions.join(" ").includes("Mathematical reasoning"));
  const conduct=positions("Conduct:"),attitude=positions("Attitude:"),interest=positions("Interest:");
  assert.ok(conduct.y-attitude.y>30,"Allow extra vertical space for wrapped conduct");
  assert.ok(interest.x-conduct.x>180,"Provide wider left development column");
  for(const line of descriptions){
    const p=positions(line);
    assert.ok(p.y>textBaselineY(pdf,"REMARKS")+12,"Text must clear remarks");
    doc.setFont("times","normal");doc.setFontSize(12.5);
    const right=p.x+doc.getTextWidth(line)*72/25.4;
    assert.ok(right < (p.x<interest.x?interest.x:doc.internal.pageSize.getWidth()*72/25.4-30),"No text may cross column or outer boundary: "+line);
  }
});

test("standard report uses Times serif for every printed text operator",()=>{
  const doc=generateReportPDF(gradeEightData(nineSubjects),nineSubjects);

  // PDF Base-14 Times-Roman and Times-Bold (jsPDF's standard F9/F10).
  // Check actual drawing operators, not merely the font resource dictionary.
  const pdf = doc.output();
  const used = [...pdf.matchAll(/\/(F\d+)\s+[\d.]+\s+Tf/g)].map(m=>m[1]);
  assert.ok(used.length > 0);
  assert.ok(used.every(id=>id==="F9"||id==="F10"), "All printed text must use the Times family: "+[...new Set(used)].join(","));
  assert.ok(pdf.includes("/BaseFont /Times-Roman"));
  assert.ok(pdf.includes("/BaseFont /Times-Bold"));
  assert.equal(doc.getNumberOfPages(),1);
});
