import { reportData } from "./reporting";
import type { Archive, ReportSnapshot, Term } from "./models";

export function finalizedArchivedTerms<T extends Pick<Archive, "school_id" | "academic_year" | "term" | "revision">>(
  archives: T[], terms: Term[],
): T[] {
  return archives.filter(a => terms.some(t => t.school_id === a.school_id &&
    t.academic_year === a.academic_year && t.term === a.term &&
    t.status === "CLOSED" && t.archive_revision === a.revision));
}

export type ArchivedAcademicTerm = {
  id: string;
  student_id: string;
  school_id: string;
  academic_year: string;
  term: number;
  revision: number;
  created_at: string;
  snapshot: ReportSnapshot;
};

export type AcademicTermSummary = {
  archive: ArchivedAcademicTerm;
  academicYear: string;
  term: number;
  className: string;
  descriptiveMode?: boolean;
  subjects: Array<{ id: string; name: string; score: number; grade: string; descriptiveAssessment?: string | null }>;
  total: number | null;
  average: number | null;
  grade: string;
  position: number | null;
  attendance: { daysPresent: number; totalDays: number } | null;
};

export function latestArchivedTerms(archives: ArchivedAcademicTerm[]): ArchivedAcademicTerm[] {
  const selected = new Map<string, ArchivedAcademicTerm>();
  for (const a of archives) {
    const key = `${a.academic_year}:${a.term}`;
    const previous = selected.get(key);
    if (!previous || a.revision > previous.revision ||
        a.revision === previous.revision && a.created_at > previous.created_at) selected.set(key, a);
  }
  return [...selected.values()].sort((a, b) =>
    a.academic_year.localeCompare(b.academic_year, "en", { numeric: true }) ||
    a.term - b.term,
  );
}

export function summarizeAcademicTerm(a: ArchivedAcademicTerm): AcademicTermSummary {
  const snapshot = a.snapshot;
  const subjects = new Map((snapshot.subjects || []).map((s) => [s.id, s]));
  const {data} = reportData(snapshot, true);
  const descriptiveMode = data.descriptiveMode;
  const marks = data.scores
    .filter(sc => Number.isFinite(sc.total) && sc.total >= 0 && sc.total <= 100)
    .sort((x, y) =>
      (subjects.get(x.subjectId)?.display_order ?? 999) -
      (subjects.get(y.subjectId)?.display_order ?? 999),
    )
    .map(sc => ({
      id: sc.subjectId,
      name: subjects.get(sc.subjectId)?.name || "Subject (historic)",
      descriptiveAssessment: sc.descriptiveAssessment,
      score: sc.total,
      grade: sc.grade,
    }));

  const total = !descriptiveMode && marks.length
    ? Math.round(marks.reduce((sum, s) => sum + s.score, 0) * 100) / 100
    : null;
  const average = total === null ? null : Math.round((total / marks.length) * 10) / 10;

  const position = data.overallPosition ?? null;
  const att = snapshot.attendance;
  return {
    archive: a, academicYear: a.academic_year, term: a.term,
    className: snapshot.class?.name || "Class not recorded",
    subjects: marks, total, average, descriptiveMode,
    grade: average === null ? "—" : data.overallGrade,
    position,
    attendance: att ? { daysPresent: Number(att.days_present), totalDays: Number(att.total_days) } : null,
  };
}

export function termLabel(term: number) {
  return term === 1 ? "First Term" : term === 2 ? "Second Term" : term === 3 ? "Third Term" : `Term ${term}`;
}

export function ordinalPosition(value: number | null) {
  if (value === null) return "—";
  const ending = value % 100 >= 11 && value % 100 <= 13 ? "th" :
    value % 10 === 1 ? "st" : value % 10 === 2 ? "nd" : value % 10 === 3 ? "rd" : "th";
  return `${value}${ending}`;
}
