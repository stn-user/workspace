// Entrées fixes du banc : même prompt et même grammaire que le produit, corpus fictif uniquement.
import { buildLocalQwenMessages } from "../../assistant-local-qwen.js";
import { ANDROID_QWEN_GRAMMAR, buildAndroidQwenPrompt } from "../../local-qwen-android.js";

const SCENARIOS = {
  simple: {
    question: "Quel est le montant total de la facture ?",
    evidence: [{ id: "qualification-1", text: "Facture fictive n° 0001. Montant total : 321 euros TTC.", verified: true }]
  },
  documentary: {
    question: "Quelle est la durée de la garantie du lave-linge ?",
    evidence: [
      { id: "qualification-1", text: "Facture fictive n° 0002 du 12 mars 2026. Montant total : 540 euros TTC.", verified: true },
      { id: "qualification-2", text: "Lave-linge fictif. Durée de la garantie : 24 mois à compter de la date d'achat.", verified: true },
      { id: "qualification-3", text: "Contrat fictif d'assurance habitation. Échéance annuelle le 1er septembre.", verified: true },
      { id: "qualification-4", text: "Notice fictive du sèche-linge. Capacité du tambour : 8 kg.", verified: true }
    ]
  }
};

const toBase64 = text => Buffer.from(text, "utf8").toString("base64");

/** Prompt et grammaire encodés pour les arguments d'instrumentation. grammar=false : jeu « vitesse », sans contrainte. */
export function buildBenchPayload(scenario = "simple", { grammar = true } = {}) {
  const definition = SCENARIOS[scenario];
  if (!definition) throw new Error(`Scénario inconnu : ${scenario}`);
  const prompt = buildAndroidQwenPrompt(buildLocalQwenMessages(definition.question, definition.evidence));
  return {
    scenario,
    promptBase64: toBase64(prompt),
    grammarBase64: grammar ? toBase64(ANDROID_QWEN_GRAMMAR) : "",
    promptChars: prompt.length
  };
}
