function element(tag, { text, attrs = {} } = {}, children = []) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, value);
  node.append(...children);
  return node;
}

/**
 * Consultation accessible des associations issues du rapprochement facial.
 * Les libellés sont insérés en texte (jamais en HTML) ; aucun score ni vecteur n'est affiché.
 * Ports : service (face-match-review.js), getMemberName(id), getDocumentLabel(id),
 * listAssignableProfiles() -> [{ id, name }].
 */
export function createFaceReviewView(root, { service, getMemberName, getDocumentLabel, listAssignableProfiles }) {
  const status = root.querySelector("[data-face-review-status]");
  const list = root.querySelector("[data-face-review-list]");
  let counter = 0;

  function announce(message, undo) {
    status.replaceChildren(message);
    if (undo) {
      const button = element("button", { text: "Annuler la suppression", attrs: { type: "button", class: "ui-button ui-button--secondary" } });
      button.addEventListener("click", () => {
        undo();
        announce("Suppression annulée.");
        render();
      });
      status.append(" ", button);
    }
  }

  async function run(action, message) {
    try {
      const result = await action();
      announce(message, result?.undo);
    } catch (error) {
      announce(`Action impossible : ${error.message}`);
    }
    render();
  }

  function profileSelect(label, excludedId) {
    const id = `face-review-select-${counter += 1}`;
    const select = element("select", { attrs: { id } }, [
      element("option", { text: "Choisir une personne", attrs: { value: "" } }),
      ...listAssignableProfiles().filter(profile => profile.id !== excludedId)
        .map(profile => element("option", { text: profile.name, attrs: { value: profile.id } }))
    ]);
    return { label: element("label", { text: label, attrs: { for: id } }), select };
  }

  function associationItem(documentId, association) {
    const person = getMemberName(association.profileId);
    const photo = getDocumentLabel(documentId);
    const picker = profileSelect(`Personne correcte pour ${photo}`, association.profileId);
    const correct = element("button", {
      text: "Corriger",
      attrs: { type: "button", class: "ui-button ui-button--secondary", "aria-label": `Corriger l'association de ${person} sur ${photo}` }
    });
    correct.addEventListener("click", () => {
      if (!picker.select.value) {
        announce("Choisissez la personne correcte avant de corriger.");
        picker.select.focus();
        return;
      }
      run(
        () => service.correct({ documentId, wrongProfileId: association.profileId, rightProfileId: picker.select.value }),
        `Association corrigée pour ${photo}.`
      );
    });
    const remove = element("button", {
      text: "Supprimer",
      attrs: { type: "button", class: "ui-button ui-button--secondary", "aria-label": `Supprimer l'association de ${person} sur ${photo}` }
    });
    remove.addEventListener("click", () =>
      run(() => service.remove(documentId, association.profileId), `Association de ${person} supprimée.`));
    return element("li", {}, [
      element("p", { text: `${photo} : ${person} (reconnaissance automatique, modifiable)` }),
      picker.label, picker.select, correct, remove
    ]);
  }

  function undecidedItem(documentId, count, kind) {
    const photo = getDocumentLabel(documentId);
    const wording = kind === "ambiguous"
      ? `${count} visage(s) ambigu(s) : aucune personne n'est attribuée`
      : `${count} visage(s) non identifié(s)`;
    const picker = profileSelect(`Attribuer une personne manuellement pour ${photo}`);
    const assign = element("button", {
      text: "Attribuer manuellement",
      attrs: { type: "button", class: "ui-button ui-button--secondary", "aria-label": `Attribuer manuellement une personne à ${photo}` }
    });
    assign.addEventListener("click", () => {
      if (!picker.select.value) {
        announce("Choisissez une personne avant d'attribuer.");
        picker.select.focus();
        return;
      }
      run(() => service.assignManually({ documentId, profileId: picker.select.value }), `Personne attribuée à ${photo}.`);
    });
    return element("li", {}, [element("p", { text: `${photo} : ${wording}` }), picker.label, picker.select, assign]);
  }

  function render() {
    counter = 0;
    const items = [];
    for (const entry of service.listDocuments()) {
      for (const association of entry.associations) items.push(associationItem(entry.documentId, association));
      if (entry.ambiguousCount) items.push(undecidedItem(entry.documentId, entry.ambiguousCount, "ambiguous"));
      if (entry.unknownCount) items.push(undecidedItem(entry.documentId, entry.unknownCount, "unknown"));
    }
    if (!items.length) items.push(element("li", { text: "Aucune association de visage à consulter." }));
    list.replaceChildren(...items);
    root.hidden = false;
  }

  return { render };
}
