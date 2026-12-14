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

export const PIXEL_COMPARISON_FIXTURE = Object.freeze({
  evidence: Object.freeze([
    Object.freeze({ id: "planning-1", text: "Note fictive : Nora a choisi les madeleines pour le goûter de samedi à 16 h.", verified: true }),
    Object.freeze({ id: "planning-2", text: "Rendez-vous fictif du dentiste de Lucie : mardi 14 avril 2026 à 15 h.", verified: true }),
    Object.freeze({ id: "planning-3", text: "Mercredi 15 avril 2026 à 10 h : visite de la bibliothèque.", verified: true }),
    Object.freeze({ id: "planning-4", text: "Rappel fictif de la pharmacie : jeudi 16 avril 2026 à 11 h.", verified: true }),
    Object.freeze({ id: "planning-5", text: "Tâche notée : préparer le sac de sport lundi.", verified: true }),
    Object.freeze({ id: "planning-6", text: "Note de mémoire familiale fictive : apporter la nappe verte et deux gourdes au pique-nique.", verified: true })
  ]),
  prompts: Object.freeze([
    Object.freeze({ id: "simple-familial", category: "question familiale simple", question: "Quel goûter Nora a-t-elle choisi ?" }),
    Object.freeze({ id: "information-personnelle", category: "recherche d'information personnelle fictive", question: "Quand est le rendez-vous fictif de Lucie ?" }),
    Object.freeze({ id: "resume", category: "résumé", question: "Résume en deux phrases le programme familial de la semaine." }),
    Object.freeze({ id: "organisation", category: "aide à l'organisation", question: "Ordonne chronologiquement les rendez-vous et tâches déjà notés, sans ajouter d'événement." }),
    Object.freeze({ id: "conversation", category: "question conversationnelle", question: "Bonjour, peux-tu m'aider chaleureusement à m'y retrouver dans ces notes de semaine ?" }),
    Object.freeze({ id: "ambiguite", category: "question ambiguë", question: "À quelle heure est-ce prévu ?" }),
    Object.freeze({ id: "multilingue", category: "demande multilingue simple", question: "What day is the library visit? Answer in French." }),
    Object.freeze({ id: "reformulation", category: "reformulation", question: "Reformule fidèlement la note sur le pique-nique sans ajouter d'information." }),
    Object.freeze({ id: "memoire", category: "question mémoire", question: "Dans la note de mémoire fictive, que faut-il apporter au pique-nique ?" }),
    Object.freeze({ id: "synthese", category: "demande de synthèse", question: "Fais une synthèse concise des rendez-vous, tâches et éléments à apporter, avec les dates disponibles." })
  ])
});

const toBase64 = text => Buffer.from(text, "utf8").toString("base64");

function buildQwen25Prompt(messages) {
  const turns = messages
    .map(({ role, content }) => `<|im_start|>${role}\n${content.replaceAll("<|", "< |")}<|im_end|>\n`)
    .join("");
  return `${turns}<|im_start|>assistant\n`;
}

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

/** Dix questions synthétiques identiques en contenu, avec le gabarit ChatML propre à chaque famille. */
export function buildPixelModelComparisonPayload(family) {
  if (!["qwen3", "qwen25"].includes(family)) throw new Error(`Famille de modèle inconnue : ${family}`);
  const serialize = family === "qwen3" ? buildAndroidQwenPrompt : buildQwen25Prompt;
  const evidence = PIXEL_COMPARISON_FIXTURE.evidence;
  const prompts = PIXEL_COMPARISON_FIXTURE.prompts.map(({ id, category, question }) => {
    const messages = buildLocalQwenMessages(question, evidence);
    const prompt = serialize(messages);
    return {
      id,
      category,
      question,
      promptBase64: toBase64(prompt),
      grammarBase64: toBase64(ANDROID_QWEN_GRAMMAR)
    };
  });
  return { evidence, prompts };
}
