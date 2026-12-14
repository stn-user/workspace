import test from "node:test";
import assert from "node:assert/strict";
import {
  buildPixelModelComparisonPayload,
  PIXEL_COMPARISON_FIXTURE
} from "../scripts/lib/bench-payload.mjs";

test("la comparaison Pixel utilise dix questions synthétiques avec le même corpus", () => {
  const qwen3 = buildPixelModelComparisonPayload("qwen3");
  const qwen25 = buildPixelModelComparisonPayload("qwen25");

  assert.equal(qwen3.prompts.length, 10);
  assert.equal(qwen25.prompts.length, 10);
  assert.deepEqual(qwen3.evidence, qwen25.evidence);
  assert.deepEqual(
    qwen3.prompts.map(({ id, category, question }) => ({ id, category, question })),
    PIXEL_COMPARISON_FIXTURE.prompts
  );
  assert.equal(new Set(qwen3.prompts.map(prompt => prompt.id)).size, 10);

  for (let index = 0; index < 10; index += 1) {
    const qwen3Prompt = Buffer.from(qwen3.prompts[index].promptBase64, "base64").toString("utf8");
    const qwen25Prompt = Buffer.from(qwen25.prompts[index].promptBase64, "base64").toString("utf8");
    assert.ok(qwen3Prompt.startsWith(qwen25Prompt));
    assert.equal(qwen3.prompts[index].grammarBase64, qwen25.prompts[index].grammarBase64);
  }
});

test("la comparaison refuse une famille de gabarit inconnue", () => {
  assert.throws(() => buildPixelModelComparisonPayload("unknown"), /Famille de modèle inconnue/);
});
