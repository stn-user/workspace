import assert from "node:assert/strict";
import test from "node:test";
import { compare, median, noiseFloorFrom, stdev, summarize } from "../scripts/lib/stats.mjs";
import { parseInstrumentation } from "../scripts/lib/instrument.mjs";
import { expectedVariant } from "../scripts/bench-local-llm.mjs";

test("médiane et dispersion d'un petit échantillon", () => {
  assert.equal(median([3, 1, 2]), 2);
  assert.equal(median([4, 1, 2, 3]), 2.5);
  assert.equal(median([]), null);
  assert.equal(stdev([5]), null);
  const summary = summarize([10, 12, 11, 13, 9]);
  assert.deepEqual([summary.n, summary.median, summary.min, summary.max], [5, 11, 9, 13]);
  assert.ok(summary.cv > 0.1 && summary.cv < 0.2);
  assert.equal(summarize([NaN, undefined]).n, 0);
});

test("une différence A/B n'est nette que si les plages sont disjointes et l'écart dépasse le bruit", () => {
  assert.equal(compare([10, 10.5, 11], [15, 15.5, 16]).clear, true);
  assert.equal(compare([10, 12, 14], [11, 13, 15]).clear, false);
  const closeButDisjoint = compare([10, 10.1, 10.2], [10.5, 10.6, 10.7]);
  assert.equal(closeButDisjoint.disjointRanges, true);
  assert.equal(closeButDisjoint.clear, false);
  assert.equal(compare([], [1]).clear, false);
});

test("le plancher de bruit vient des écarts entre blocs répétés", () => {
  assert.equal(noiseFloorFrom([[10]]), null);
  const floor = noiseFloorFrom([[10, 10, 10], [11, 11, 11], [10, 10, 10]]);
  assert.ok(floor > 0.05 && floor < 0.12);
});

test("la sortie d'instrumentation est analysée, y compris un plantage", () => {
  const ok = parseInstrumentation("INSTRUMENTATION_STATUS: variantReport={\"selected\":\"a\"}\nINSTRUMENTATION_STATUS_CODE: 0\n\nOK (1 test)\n");
  assert.equal(ok.statuses.variantReport, "{\"selected\":\"a\"}");
  assert.equal(ok.ok, true);
  assert.equal(ok.crashed, false);
  const crash = parseInstrumentation("INSTRUMENTATION_RESULT: shortMsg=Process crashed.\nINSTRUMENTATION_CODE: 0\n");
  assert.equal(crash.ok, false);
  assert.equal(crash.crashed, true);
});

test("la variante attendue suit les extensions réellement présentes", () => {
  assert.equal(expectedVariant({ hasDotprod: false }), "android_armv8.0_1");
  assert.equal(expectedVariant({ hasDotprod: true, hasFp16: false }), "android_armv8.2_1");
  assert.equal(expectedVariant({ hasDotprod: true, hasFp16: true }), "android_armv8.2_2");
  assert.equal(expectedVariant({ hasDotprod: true, hasFp16: true, hasI8mm: true }), "android_armv8.6_1");
  assert.equal(expectedVariant({ hasDotprod: true, hasFp16: true, hasI8mm: true, hasSve: true, hasSve2: true, hasSme: true }), "android_armv9.2_2");
});
