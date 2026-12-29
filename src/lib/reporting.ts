import type { ReportSnapshot, Student, Workspace } from "./models";
import type { ReportCardData, Subject as LegacySubject } from "@/types";
import { computePositions, getGrade, DEFAULT_GRADING_SCALE, getPerformanceRemark } from "./grading";
import { aggregatePositions, computeGradeNineMock, gradeNineExamScore, isGradeNineClass, mockBandFor } from "./grade9-mock";
import { earlyYearsRemark, isEarlyYearsClass } from "./early-years";
import { printableLogo } from "./report-logo";
import { classAssessment } from "./class-sheets";

export type ReportStatus = {
  key: "ready" | "attention" | "empty";
  label: string;
  missing: string[];
};

export function reportStatus(snapshot: ReportSnapshot): ReportStatus {
  const early = isEarlyYearsClass(snapshot.class.name);
  const gradeNine = isGradeNineClass(snapshot.class.name);
  const expected = new Set(snapshot.subjects.map(s => s.id));
  const expectedSubjects = expected.size;
  const scoredSubjects = new Set(snapshot.scores.filter(s =>
    expected.has(s.subject_id) && (early ? !!earlyYearsRemark(s.descriptive_assessment)
      : !gradeNine || gradeNineExamScore(s.exam_raw) !== null)
  ).map(s => s.subject_id)).size;
  const missing: string[] = [];

  if (!expectedSubjects || snapshot.subjectsConfigured === false) missing.push("class subjects");
  else if (scoredSubjects < expectedSubjects)
    missing.push(`${expectedSubjects - scoredSubjects} subject score${expectedSubjects - scoredSubjects === 1 ? "" : "s"}`);

  if (!snapshot.attendance || snapshot.attendance.total_days <= 0)
    missing.push("attendance");
  if (!snapshot.affective) missing.push("development record");
  if (!snapshot.remarks?.class_teacher_remark?.trim())
    missing.push("class teacher remark");
  if (!snapshot.remarks?.headteacher_remark?.trim())
    missing.push("headteacher remark");

  if (!scoredSubjects)
    return { key: "empty", label: early ? "Not assessed" : "No scores", missing };
  if (!missing.length) return { key: "ready", label: "Ready", missing };
  return { key: "attention", label: "Needs attention", missing };
}

export function currentSnapshot(
  w: Workspace,
  student: Student,
  assessment?: ReturnType<typeof classAssessment>,
): ReportSnapshot {
  const group = w.classes.find(c => c.id === student.class_id)!;
  const {subjects, classScores, roster, configured} = assessment ?? classAssessment(w, group);
  const current = (r: { academic_year: string; term: number }) =>
    r.academic_year === w.school.academic_year &&
    r.term === w.school.current_term;
  return {
    school: w.school,
    student,
    class: group,
    subjectsConfigured: configured,
    subjects,
    scores: classScores.filter(s => s.student_id === student.id),
    attendance:
      w.attendance.find((s) => s.student_id === student.id && current(s)) ||
      null,
    affective:
      w.affective.find((s) => s.student_id === student.id && current(s)) ||
      null,
    remarks:
      w.remarks.find((s) => s.student_id === student.id && current(s)) || null,
    class_scores: classScores,
    class_students: roster
      .map((s) => ({ id: s.id })),
  };
}
export function reportData(snapshot: ReportSnapshot, historical = false): {
  data: ReportCardData;
  subjects: LegacySubject[];
} {
  const x = snapshot,
    s = x.student,
    sch = x.school,
    c = x.class;
  const gradeNine = isGradeNineClass(c.name);
  const earlyYears = isEarlyYearsClass(c.name) && (!historical || x.scores.some(s => Object.prototype.hasOwnProperty.call(s, 'descriptive_assessment')));
  const currentScores = gradeNine
    ? x.scores.filter(score => gradeNineExamScore(score.exam_raw) !== null)
    : x.scores;
  const markFor = (score: { exam_raw: unknown; total: unknown }) =>
    gradeNine ? gradeNineExamScore(score.exam_raw)! : Number(score.total);
  const average = !earlyYears && currentScores.length
    ? currentScores.reduce((sum, score) => sum + markFor(score), 0) / currentScores.length
    : 0;
  // Unscored learners must not be ranked as if they received zero.
  // Rank on the same one-decimal averages printed on the class sheets.
  const roster = new Set(x.class_students.map(student => student.id));
  const rankedScores = x.class_scores.filter(score => roster.has(score.student_id));
  // Legacy Grade 9 snapshots lack the raw exam marks required to rank the class.
  const canRank = !gradeNine || rankedScores.every(score => gradeNineExamScore(score.exam_raw) !== null);
  const averages = x.class_students.flatMap((student) => {
    const scores = rankedScores.filter((sc) =>
      sc.student_id === student.id && (!gradeNine || gradeNineExamScore(sc.exam_raw) !== null));
    if (!scores.length) return [];
    const mean = scores.reduce((n, sc) => n + markFor(sc), 0) / scores.length;
    return [{ studentId: student.id, total: Math.round(mean * 10) / 10 }];
  });
  const positions = earlyYears ? new Map<string, number>() : computePositions(averages);
  const gradeNineMockPositions = gradeNine && canRank
    ? aggregatePositions(x.class_students.map(student => {
        const marked = rankedScores
          .filter(score => score.student_id === student.id && gradeNineExamScore(score.exam_raw) !== null)
          .map(score => ({
            subjectId: score.subject_id,
            name: x.subjects.find(subject => subject.id === score.subject_id)?.name ?? "",
            score: gradeNineExamScore(score.exam_raw)!,
          }));
        return { studentId: student.id, aggregate: computeGradeNineMock(marked).aggregate };
      }))
    : new Map<string, number>();
  const subjects = x.subjects.map((s) => ({
    id: s.id,
    name: s.name,
    code: s.code,
    level: s.level,
    isCore: s.is_core,
    order: s.display_order,
  }));
  return {
    subjects,
    data: {
      student: {
        id: s.id,
        admissionNumber: s.admission_number,
        firstName: s.first_name,
        lastName: s.last_name,
        otherNames: s.other_names,
        gender: s.gender,
        classId: s.class_id,
        dateOfBirth: s.date_of_birth || undefined,
        guardianName: s.guardian_name,
        guardianPhone: s.guardian_phone,
        status: s.status,
        photoUrl: s.photo_url,
        createdAt: "",
      },
      school: {
        id: sch.id,
        name: sch.name,
        address: sch.address,
        phone: sch.phone,
        email: sch.email,
        headteacherName: sch.headteacher_name,
        district: sch.district,
        region: sch.region,
        logoUrl: sch.logo_url || undefined,
        academicYear: sch.academic_year,
        currentTerm: sch.current_term as 1 | 2 | 3,
        nextTermBegins: sch.next_term_begins || null,
        termTotalDays: sch.term_total_days ?? null,
        sbaWeight: Number(sch.sba_weight),
        examWeight: Number(sch.exam_weight),
        gradingScale: {
          id: "default",
          name: "School scale",
          grades: DEFAULT_GRADING_SCALE,
        },
      },
      class: {
        id: c.id,
        name: c.name,
        level: c.level,
        academicYear: sch.academic_year,
      },
      scores: currentScores.map((sc) => ({
        id: sc.id,
        studentId: sc.student_id,
        subjectId: sc.subject_id,
        classId: sc.class_id,
        term: sc.term as 1 | 2 | 3,
        academicYear: sc.academic_year,
        sbaRaw: gradeNine ? 0 : Number(sc.sba_raw),
        examRaw: Number(sc.exam_raw),
        sbaScaled: gradeNine ? 0 : Number(sc.sba_scaled),
        examScaled: gradeNine ? markFor(sc) : Number(sc.exam_scaled),
        total: markFor(sc),
        descriptiveAssessment: earlyYears ? earlyYearsRemark(sc.descriptive_assessment) : undefined,
        grade: earlyYears ? "-" : gradeNine ? (mockBandFor(markFor(sc))?.grade ?? "-") : sc.grade || getGrade(Number(sc.total)).grade,
        subjectRemark: earlyYears ? (earlyYearsRemark(sc.descriptive_assessment) ?? "Not assessed") : gradeNine ? getPerformanceRemark(markFor(sc))
          : (sc.subject_remark || getPerformanceRemark(Number(sc.total))),
        position: earlyYears || !canRank ? undefined : computePositions(
          rankedScores
            .filter((other) =>
              other.subject_id === sc.subject_id && (!gradeNine || gradeNineExamScore(other.exam_raw) !== null))
            .map((other) => ({
              studentId: other.student_id,
              total: markFor(other),
            })),
        ).get(sc.student_id),
      })),
      attendance: x.attendance
        ? {
            id: x.attendance.id,
            studentId: s.id,
            term: sch.current_term as 1 | 2 | 3,
            academicYear: sch.academic_year,
            daysPresent: x.attendance.days_present,
            totalDays: x.attendance.total_days,
          }
        : undefined,
      affective: x.affective
        ? {
            id: x.affective.id,
            studentId: s.id,
            term: sch.current_term as 1 | 2 | 3,
            academicYear: sch.academic_year,
            conduct: x.affective.conduct,
            interest: x.affective.interest,
            attitude: x.affective.attitude,
            talents: x.affective.talents,
          }
        : undefined,
      remarks: x.remarks
        ? {
            id: x.remarks.id,
            studentId: s.id,
            term: sch.current_term as 1 | 2 | 3,
            academicYear: sch.academic_year,
            classTeacherRemark: x.remarks.class_teacher_remark,
            headteacherRemark: x.remarks.headteacher_remark,
          }
        : undefined,
      descriptiveMode: earlyYears,
      overallAverage: Math.round(average * 100) / 100,
      overallGrade: !earlyYears && currentScores.length
        ? (gradeNine ? (mockBandFor(average)?.grade ?? "-") : getGrade(average).grade)
        : "-",
      overallPosition: !earlyYears && currentScores.length
        ? (gradeNine ? gradeNineMockPositions.get(s.id) : positions.get(s.id))
        : undefined,
      gradeNineMockPosition: isGradeNineClass(c.name) ? gradeNineMockPositions.get(s.id) ?? null : undefined,
      totalStudents: x.class_students.length,
    },
  };
}
export async function downloadReport(
  snapshot: ReportSnapshot,
  revision?: number,
) {
  const { generateReportPDF } = await import("./report-pdf");
  const { data, subjects } = reportData(snapshot, revision !== undefined);
  const { resolveSchoolLogoUrl, imageUrlToPngDataUrl } = await import("./school-branding");
  data.school.logoUrl = await printableLogo(snapshot.school.logo_url, resolveSchoolLogoUrl, imageUrlToPngDataUrl);
  if (snapshot.student.photo_url) {
    try {
      const photoUrl = snapshot.student.photo_url;
      const resolvedPhoto = photoUrl.startsWith("http")
        ? photoUrl
        : await resolveSchoolLogoUrl(photoUrl);
      if (resolvedPhoto) data.student.photoUrl = await imageUrlToPngDataUrl(resolvedPhoto);
    } catch {
      /* Keep the report usable when an older/external photo cannot be fetched. */
    }
  }
  generateReportPDF(data, subjects).save(
    `${snapshot.student.admission_number.replace(/[^a-z0-9_-]/gi, "_")}_${snapshot.school.academic_year.replace("/", "-")}_Term${snapshot.school.current_term}${revision ? `_Archive_v${revision}` : ""}.pdf`,
  );
}
