import test from "node:test";
import assert from "node:assert/strict";
import type { Workspace, Term } from "../src/lib/models";
import { classAssessment, buildClassResultSheet } from "../src/lib/class-sheets";
import { currentSnapshot, reportData, reportStatus } from "../src/lib/reporting";
import { finalizedArchivedTerms, summarizeAcademicTerm, type ArchivedAcademicTerm } from "../src/lib/academic-records";
import { noteContext, notesMatch } from "../src/lib/report-notes";
import { printableLogo } from "../src/lib/report-logo";

const subjects=['English Language','Mathematics','Science','Social Studies','ICT','Music'].map((name,i)=>({id:'s'+i,school_id:'school',active:true,display_order:i,name,level:'ALL'}));
const students=['A','B'].map(id=>({id,school_id:'school',class_id:'c',status:'ACTIVE',first_name:id,last_name:'Fixture',admission_number:id}));
function marks(st: string, scores: number[]) {
  return scores.map((n,i)=>({student_id:st,school_id:'school',class_id:'c',academic_year:'2026/2027',term:1,subject_id:subjects[i].id,total:n,exam_raw:n,grade:n>=80?'A':n>=68?'B':'C'}));
}
const base={school:{id:'school',academic_year:'2026/2027',current_term:1},subjects,students,
  classes:[{id:'c',school_id:'school',name:'Grade 9'}],assignments:subjects.map(s=>({school_id:'school',subject_id:s.id,class_id:'c'})),
  scores:[...marks('A',[68,68,68,68,68,68]),...marks('B',[100,100,67,67,67,67])],
  attendance:[],affective:[],remarks:[]};

function school() {return structuredClone(base) as unknown as Workspace;}

test("mock aggregate, grade and ranks survive archive and transcript generation", () => {
  const w = school();
  const snapshot = currentSnapshot(w, w.students[0]);
  const sheet = buildClassResultSheet(w, "c");
  assert.deepEqual(sheet.rows.map(r => [r.average,r.aggregate,r.position]), [[68,12,1],[78,14,2]]);
  const archive = {snapshot, student_id:"A", academic_year:w.school.academic_year, term:1} as ArchivedAcademicTerm;
  for(const historical of [false,true]){
    const result = reportData(snapshot,historical).data;
    assert.equal(result.overallGrade,"B");
    assert.equal(result.overallPosition,1);
    assert.equal(result.scores[0].position,2);
  }
  const record = summarizeAcademicTerm(archive);
  assert.equal(record.grade,"B");
  assert.equal(record.position,1);
  assert.equal(record.subjects[0].grade,"B");
  snapshot.class_scores = structuredClone(snapshot.class_scores);
  for (const row of snapshot.class_scores) Reflect.deleteProperty(row, "exam_raw");
  assert.equal(summarizeAcademicTerm(archive).position,null);
  assert.equal(reportData(snapshot,true).data.scores[0].position,undefined);
});

test("inactive and superseded subjects cannot complete a report or alter an average", () => {
  const w = school();
  w.classes[0].name = "Basic 3";
  w.assignments = w.assignments.slice(0,3);
  w.subjects[2].active = false;
  w.scores = [marks("A",[80])[0],marks("A",[0,0,20])[2],marks("A",[0,0,0,30])[3]] as typeof w.scores;
  const snapshot = currentSnapshot(w,w.students[0]);
  const row = buildClassResultSheet(w,"c").rows[0];
  assert.equal(row.expectedCount,2);
  assert.equal(row.complete,false);
  assert.deepEqual(snapshot.scores.map(s=>s.subject_id),["s0"]);
  assert.ok(reportStatus(snapshot).missing.includes("1 subject score"));
  assert.equal(reportData(snapshot).data.overallAverage,80);
  assert.equal(row.average,80);
  assert.equal(w.scores.length,3);
  w.assignments = [];
  assert.equal(classAssessment(w,w.classes[0]).subjects.length,5);
});

test("withdrawal, graduation and restoration update both rank lists", () => {
  const w = school();
  w.classes[0].name="Basic 3";
  for(const status of ["WITHDRAWN","GRADUATED","ACTIVE"] as const){
    w.students[1].status=status;
    const data=reportData(currentSnapshot(w,w.students[0])).data;
    const expected=status==="ACTIVE"?2:1;
    assert.equal(data.totalStudents,expected);
    assert.equal(data.overallPosition,expected);
    assert.equal(data.scores[0].position,expected);
  }
});

test("new transcripts only select the closed term's current revision", () => {
  const entries = [1,2].map(revision=>({school_id:"s",academic_year:"2026/2027",term:1,revision}));
  const term = {...entries[0],archive_revision:1,status:"CLOSED"} as unknown as Term;
  assert.deepEqual(finalizedArchivedTerms(entries,[term]),[entries[0]]);
  term.status="OPEN";
  assert.deepEqual(finalizedArchivedTerms(entries,[term]),[]);
  term.archive_revision=2;
  term.status="CLOSED";
  assert.deepEqual(finalizedArchivedTerms(entries,[term]),[entries[1]]);
});

test("missing logo or decoding error leaves a printable school name",async()=>{
  const fail=async()=>{throw Error("unavailable")};
  const resolve=async()=>"logo";
  assert.equal(await printableLogo("path",fail,resolve),undefined);
  assert.equal(await printableLogo("path",resolve,fail),undefined);
  assert.equal(await printableLogo("path",resolve,resolve),"logo");
});

test("both attendance forms bind edits to one learner, class and open revision",()=>{
  const w=school(), student=w.students[0];
  const term={id:"term",school_id:"school",academic_year:w.school.academic_year,
    term:1,status:"OPEN",archive_revision:0,closed_at:null} as Term;
  const notes=noteContext(term,student);
  assert.equal(notesMatch(w,term,student,notes),true);
  assert.equal(notesMatch(w,{...term,archive_revision:1},student,notes),false);
  assert.equal(notesMatch(w,term,w.students[1],notes),false);
  assert.equal(notesMatch(w,{...term,status:"CLOSED"},student,notes),false);
  student.class_id="different";
  assert.equal(notesMatch(w,term,student,notes),false);
});
