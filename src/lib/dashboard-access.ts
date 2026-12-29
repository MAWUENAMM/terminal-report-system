import { isLeader, type SchoolClass, type Workspace } from "./models";

export function canBrowseClasses(w: Workspace) {
  return w.profile.role !== "ACCOUNTANT";
}

export function canReportOn(w: Workspace, cls: SchoolClass) {
  return canBrowseClasses(w) &&
    (isLeader(w.profile.role) || cls.class_teacher_id === w.profile.id);
}

export function canOpenReports(w: Workspace) {
  return isLeader(w.profile.role) || w.classes.some(cls => canReportOn(w, cls));
}

export function canOpenAssessment(w: Workspace) {
  if (!canBrowseClasses(w)) return false;
  return w.profile.role === "ADMIN" ||
    w.classes.some(cls => cls.class_teacher_id === w.profile.id) ||
    w.assignments.some(a => a.school_id === w.school.id && a.teacher_id === w.profile.id);
}

// Leaders review all assigned subjects. Score entry requires either school
// administration, responsibility for the class, or an individual assignment.
export function assignedSubjects(w: Workspace, cls: SchoolClass, mode: "entry" | "progress") {
  if (!canBrowseClasses(w)) return [];
  const all = w.profile.role === "ADMIN" || cls.class_teacher_id === w.profile.id ||
    (mode === "progress" && isLeader(w.profile.role));
  const ids = new Set(w.assignments
    .filter(a => a.school_id === w.school.id && a.class_id === cls.id &&
      (all || a.teacher_id === w.profile.id))
    .map(a => a.subject_id));
  return w.subjects.filter(s => s.school_id === w.school.id && s.active && ids.has(s.id));
}
