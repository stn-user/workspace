import assert from "node:assert/strict";
import test from "node:test";
import {
  MemberMergeError,
  mergedFaceAuthorization,
  previewMemberMerge,
  remapAlertAssignee,
  remapMemoryGroup,
  remapPhotoAnnotations,
  resolveMemberMerge
} from "../family-member-merge.js";

const source = { id: "u-a", name: "Camille", birthDate: "2015-01-01", avatar: "C", role: "Member", access: "limited" };
const target = { id: "u-b", name: "Camille D.", birthDate: "2016-02-02", avatar: "D", role: "Member", access: "limited" };

test("lists only the conflicting fields and ignores case or spacing differences", () => {
  assert.deepEqual(previewMemberMerge(source, target).conflicts.map(entry => entry.field), ["name", "birthDate"]);
  assert.deepEqual(previewMemberMerge(source, { ...target, name: " camille ", birthDate: null }).conflicts, []);
});

test("blocks the merge until every conflict is resolved, then applies the choices", () => {
  assert.throws(() => resolveMemberMerge(source, target, { name: "source" }), error => error.code === "unresolved-conflict");
  const merged = resolveMemberMerge(source, target, { name: "source", birthDate: "target" });
  assert.deepEqual(merged, { ...target, name: "Camille", birthDate: "2016-02-02" });
});

test("fills blank target fields from the source and refuses invalid pairs", () => {
  assert.equal(resolveMemberMerge(source, { ...target, birthDate: null, name: "Camille" }).birthDate, "2015-01-01");
  assert.throws(() => previewMemberMerge(source, source), MemberMergeError);
  assert.throws(() => previewMemberMerge(source, target, { currentUserId: "u-a" }), error => error.code === "current-user");
});

test("withdraws an active target authorization instead of merging authorizations", () => {
  const active = { ...target, faceAuthorization: { status: "active", noticeVersion: "v1", timestamp: "2026-01-01T00:00:00.000Z" } };
  assert.equal(mergedFaceAuthorization(active).status, "withdrawn");
  assert.equal(mergedFaceAuthorization(target), undefined);
});

test("remaps each reference once and leaves unrelated records untouched", () => {
  const ids = ["u-a", "u-b", "u-c"];
  const both = remapPhotoAnnotations({ personIds: ["u-a", "u-b", "u-c"] }, "u-a", "u-b", ids);
  assert.deepEqual(both.personIds, ["u-b", "u-c"]);
  assert.equal(remapPhotoAnnotations({ personIds: ["u-c"] }, "u-a", "u-b", ids), null);
  assert.deepEqual(remapAlertAssignee({ id: "x", assigneeId: "u-a" }, "u-a", "u-b", "u1"), { id: "x", assigneeId: "u-b" });
  assert.deepEqual(remapAlertAssignee({ id: "x", assigneeId: "u-a" }, "u-a", "u1", "u1"), { id: "x" });
  assert.equal(remapAlertAssignee({ id: "x" }, "u-a", "u-b", "u1"), null);
  assert.deepEqual(remapMemoryGroup({ id: "g", label: "G", memberIds: ["u-a", "u-b"] }, "u-a", "u-b").memberIds, ["u-b"]);
});
