const STATE_LABELS = {
  "awaiting-consent": "En attente de votre accord…",
  running: "Analyse en cours sur cet appareil.",
  cancelling: "Annulation demandée : la photo en cours se termine, aucune autre ne sera analysée.",
  cancelled: "Tâche annulée. Aucun résultat supplémentaire n'a été produit.",
  refused: "Indexation refusée. Aucune photo n'a été lue.",
  completed: "Tâche terminée.",
  failed: "La tâche a échoué."
};
const FINAL_STATES = new Set(["cancelled", "refused", "completed", "failed"]);

/**
 * Affiche l'état d'une tâche d'indexation faciale et son bouton d'annulation.
 * Le panneau ne reçoit que des états et des compteurs, jamais de contenu de photo.
 */
export function createFaceTaskPanel(panel) {
  const status = panel.querySelector("[data-face-task-status]");
  const progress = panel.querySelector("[data-face-task-progress]");
  const cancel = panel.querySelector("[data-face-task-cancel]");
  let onCancel = null;

  cancel.addEventListener("click", () => {
    if (!onCancel) return;
    cancel.disabled = true;
    api.onState({ state: "cancelling" });
    onCancel();
  });

  const api = {
    // Lie le panneau à une nouvelle tâche ; `abort` doit demander l'annulation.
    attach(abort) {
      onCancel = abort;
      progress.textContent = "";
      cancel.disabled = true;
      panel.hidden = false;
    },
    onState({ state }) {
      if (!(state in STATE_LABELS)) return;
      status.textContent = STATE_LABELS[state];
      panel.dataset.state = state;
      cancel.disabled = state !== "running";
      if (FINAL_STATES.has(state)) onCancel = null;
    },
    onProgress({ total, completed }) {
      progress.textContent = `${completed} sur ${total} photo(s) analysée(s)`;
    },
    hide() {
      onCancel = null;
      panel.hidden = true;
    }
  };
  return api;
}
