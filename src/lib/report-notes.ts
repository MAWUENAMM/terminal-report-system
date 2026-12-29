import type { Student, Term, Workspace } from "./models";

export function noteContext(term: Term, student: Student) {
  return {
    expected_term_id: term.id,
    expected_revision: term.archive_revision,
    expected_class_id: student.class_id,
    expected_student_id: student.id,
  };
}

export function notesMatch(
  w: Workspace, term: Term | undefined, student: Student, notes: Record<string, string | number>,
) {
  if (!term || term.status !== "OPEN" || term.school_id !== w.school.id ||
      term.academic_year !== w.school.academic_year || term.term !== w.school.current_term) return false;
  const expected = noteContext(term, student);
  return Object.entries(expected).every(([key,value]) => notes[key] === value) &&
    w.students.some(s => s.id === student.id && s.school_id === w.school.id &&
      s.class_id === student.class_id && s.status === "ACTIVE");
}
