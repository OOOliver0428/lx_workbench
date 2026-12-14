import assert from "node:assert/strict";
import test from "node:test";
import { filterTasks, taskQuery } from "../app/task-filter.ts";

const names = new Map([["owner", "张明"], ["partner", "李英"]]);
const base = { owner_id: "owner", collaborator_ids: [], title: "资料核对", status: "todo" };
const parent = { ...base, id: "1", project_id: "same", status: "blocked", collaborator_ids: ["partner"] };
const child = { ...base, id: "2", project_id: "same", parent_id: parent.id };
const work = { ...base, id: "3", department_work_id: "same" };
const rows = Object.freeze([parent, child, work]);

test("task filters distinguish identical project and department IDs", () => {
  assert.deepEqual(filterTasks(rows, names, "todo", "work:same", ""), [work]);
  assert.deepEqual(filterTasks(rows, names, "todo", "project:same", ""), [child]);
});

test("filter by collaborator initials without discarding hidden descendants", () => {
  assert.deepEqual(filterTasks(rows, names, "blocked", "", "ly"), [parent]);
  assert.equal(rows.find((item) => item.parent_id === parent.id), child);
  assert.deepEqual(filterTasks(rows, names, "", "", "张明"), rows);
});

test("task search combines filters, handles missing people and clears cleanly", () => {
  assert.deepEqual(filterTasks(rows, new Map(), "blocked", "", "资料"), [parent]);
  assert.deepEqual(filterTasks(rows, names, "blocked", "work:same", "资料"), []);
  assert.deepEqual(filterTasks(rows, names, "", "", "  "), rows);
});

test("terminal states request their own data even when the active list is empty", () => {
  for (const status of ["done", "cancelled"]) {
    assert.equal(taskQuery(status, "", 0), "time_scope=all&status=" + status);
  }
  assert.equal(taskQuery("blocked", "", 499), "");
});

test("at the server cap, apply state and source before the limit", () => {
  assert.equal(taskQuery("todo", "work:42", 500), "time_scope=all&status=todo&department_work_id=42");
  assert.equal(taskQuery("", "project:123", 500), "time_scope=all&project_id=123");
  assert.equal(taskQuery("", "", 500), "");
});
