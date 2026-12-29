import test from "node:test";
import assert from "node:assert/strict";
import { assignedSubjects, canBrowseClasses, canOpenAssessment, canOpenReports } from "../src/lib/dashboard-access";
import { classAssessment } from "../src/lib/class-sheets";
import { currentSnapshot, reportStatus } from "../src/lib/reporting";
import type { Role, Workspace } from "../src/lib/models";

function workspace(role: Role) {
  const cls = { id: "class", school_id: "s", name: "Primary 1", level: "PRIMARY", class_teacher_id: "CLASS_TEACHER" };
  const scope = { school_id: "s", class_id: cls.id };
  return {
    school: { id: "s", academic_year: "2026/2027", current_term: 1 },
    profile: { id: role, role },
    classes: [cls],
    students: [{ ...scope, id: "learner", status: "ACTIVE" }],
    subjects: ["Maths", "English"].map(id => ({ id, name: id, school_id: "s", active: true, level: "ALL" })),
    assignments: [
      { ...scope, subject_id: "Maths", teacher_id: "SUBJECT_TEACHER" },
      { ...scope, subject_id: "English", teacher_id: null },
    ],
    scores: [{ ...scope, subject_id: "Maths", student_id: "learner", term: 1, academic_year: "2026/2027", total: 70 }],
    attendance: [], affective: [], remarks: [],
  } as unknown as Workspace;
}

test("menu and page checks respect teaching assignments and the finance-only workspace", () => {
  for (const [role, browse, assess, reports, entries, targets] of [
    ["ADMIN", true, true, true, 2, 2],
    ["HEADTEACHER", true, false, true, 0, 2],
    ["CLASS_TEACHER", true, true, true, 2, 2],
    ["SUBJECT_TEACHER", true, true, false, 1, 1],
    ["ACCOUNTANT", false, false, false, 0, 0],
  ] as const) {
    const w = workspace(role);
    assert.equal(canBrowseClasses(w), browse);
    assert.equal(canOpenAssessment(w), assess);
    assert.equal(canOpenReports(w), reports);
    assert.equal(assignedSubjects(w, w.classes[0], "entry").length, entries);
    assert.equal(classAssessment(w, w.classes[0], "progress").subjects.length, targets);
  }
  const w = workspace("SUBJECT_TEACHER");
  const progress = classAssessment(w, w.classes[0], "progress");
  assert.deepEqual(progress.subjects.map(s => s.id), ["Maths"]);
  assert.equal(progress.classScores.length, 1);
  w.assignments.length = 0;
  assert.equal(canOpenAssessment(w), false);
  w.classes[0].class_teacher_id = w.profile.id;
  assert.equal(canOpenReports(w), true);
  w.profile.role = "ACCOUNTANT";
  assert.equal(canOpenReports(w), false);
  assert.equal(canOpenAssessment(w), false);
});

test("removing the last assignment leaves no live targets and preserves prior report data", () => {
  const w = workspace("ADMIN");
  const cls = w.classes[0];
  const maths = w.assignments[0];
  w.assignments = [];
  const progress = classAssessment(w, cls, "progress");
  assert.equal(progress.configured, false);
  assert.equal(progress.subjects.length, 0);
  assert.equal(progress.classScores.length, 0);
  const report = currentSnapshot(w, w.students[0]);
  assert.equal(report.scores[0].total, 70);
  assert.ok(reportStatus(report).missing.includes("class subjects"));
  w.assignments.push(maths);
  assert.equal(classAssessment(w, cls, "progress").subjects.length, 1);
  assert.equal(classAssessment(w, cls, "progress").classScores.length, 1);
  w.subjects[0].active = false;
  assert.equal(classAssessment(w, cls, "progress").configured, false);
});
