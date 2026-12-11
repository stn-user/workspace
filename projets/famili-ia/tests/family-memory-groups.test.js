import assert from "node:assert/strict";
import test from "node:test";
import {
  normalizeMemoryGroup,
  removeMemberFromMemoryGroups,
  restoreMemoryGroups
} from "../family-memory-groups.js";

const members = ["u1", "u2", "u3"];

test("normalizes a group to id, label and unique member ids", () => {
  const group = normalizeMemoryGroup({ id: "g1", label: "  Les   cousins ", memberIds: ["u1", "u2", "u1"] }, members);
  assert.deepEqual(group, { id: "g1", label: "Les cousins", memberIds: ["u1", "u2"] });
});

test("rejects absent member ids, empty labels and extra fields", () => {
  assert.throws(() => normalizeMemoryGroup({ id: "g1", label: "A", memberIds: ["ghost"] }, members), /n'existe pas/);
  assert.throws(() => normalizeMemoryGroup({ id: "g1", label: "  ", memberIds: [] }, members), /libellé/);
  assert.throws(() => normalizeMemoryGroup({ id: "g1", label: "A", memberIds: [], photos: [] }, members), /non pris en charge/);
  assert.throws(() => normalizeMemoryGroup({ label: "A", memberIds: [] }, members), /identifiant/);
});

test("removes a member only from the groups that reference it", () => {
  const groups = [
    { id: "g1", label: "A", memberIds: ["u1", "u2"] },
    { id: "g2", label: "B", memberIds: ["u3"] }
  ];
  assert.deepEqual(removeMemberFromMemoryGroups(groups, "u1"), [{ id: "g1", label: "A", memberIds: ["u2"] }]);
});

test("restores stored groups, repairing vanished members and dropping invalid records", () => {
  const { groups, repaired, invalid } = restoreMemoryGroups([
    { id: "g1", label: "A", memberIds: ["u1", "gone"] },
    { id: "g2", label: "B", memberIds: ["u2"] },
    { id: "g3", label: "", memberIds: [] }
  ], members);
  assert.deepEqual(groups, [
    { id: "g1", label: "A", memberIds: ["u1"] },
    { id: "g2", label: "B", memberIds: ["u2"] }
  ]);
  assert.deepEqual(repaired, [{ id: "g1", label: "A", memberIds: ["u1"] }]);
  assert.deepEqual(invalid, ["g3"]);
});
