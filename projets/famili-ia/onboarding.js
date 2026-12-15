import sprite from "./assets/prisme/aurore-icones.svg?no-inline";
import orbit from "./assets/prisme/aurore-orbite.svg";

const sources = [
  ["Cet appareil", "Recommandé · copie locale", "phone"],
  ["Google Drive", "Selon la configuration · non vérifié ici", "cloud"],
  ["OneDrive", "Selon la configuration · non vérifié ici", "cloud"],
  ["Dropbox", "Selon la configuration · non vérifié ici", "cloud"]
];
const introduction = ["welcome", "choice"];
const spaceCreation = ["name", "sources", "ready"];
const personal = [...introduction, ...spaceCreation];
const shortTour = ["family", "search", "privacy"];
const fullTour = ["family", "memory", "search", "identification", "privacy", "assistant", "premium"];
const demoQuestion = "Quand se termine le contrat habitation ?";
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const icon = (id, cls = "i") => `<svg class="${cls}" aria-hidden="true"><use href="${sprite}#i-${id}"/></svg>`;
const button = (action, label, cls = "btn main") => `<button type="button" class="${cls}" data-action="${action}">${label}</button>`;
const title = text => `<h1 tabindex="-1">${text}</h1>`;
const tip = text => `<div class="tipcard">${icon("shield")}<span>${text}</span></div>`;
const caption = text => `<span class="demochip mono">Exemple fictif</span><p class="stepcap mono">${text}</p>`;
const portrait = (variant, label) => `<div class="dm-member"><span class="dm-portrait ${variant} lg" aria-hidden="true"></span><b>${label}</b></div>`;
const checks = items => `<ul class="dm-checks">${items.map(([glyph, text]) => `<li>${icon(glyph)}${text}</li>`).join("")}</ul>`;
const choice = (action, cls, glyph, label, sub) => button(action,
  `<span class="bub2">${icon(glyph)}</span>${action === "demo" ? '<span class="badge">Sans vos fichiers</span>' : ""}<b>${label}</b><span class="d">${sub}</span><span class="go">${icon("go")}</span>`, `choice ${cls}`);

export function createOnboarding(dialog, { saveName, finish, startSpaceCreation }) {
  const main = dialog.querySelector(".onbmain"), foot = dialog.querySelector(".onbfoot");
  const back = dialog.querySelector('[data-action="back"]'), skip = dialog.querySelector('[data-action="skip"]');
  const dots = dialog.querySelector(".onbdots");
  let flow, index, name, selected, response, mode, busy = false, typingTimer = 0;
  const focus = () => main.querySelector("h1").focus({ preventScroll: true });
  function updateNamePreview(value) {
    const trimmed = value.trim();
    main.querySelector("[data-name-initial]").textContent = (Array.from(trimmed)[0] || "?").toLocaleUpperCase("fr");
    main.querySelector("[data-name-greeting]").textContent = trimmed.split(/\s+/)[0] || "là";
  }

  function render() {
    clearInterval(typingTimer);
    const step = flow[index];
    back.hidden = index === 0;
    skip.textContent = mode === "first" ? "Passer" : "Quitter";
    dots.setAttribute("aria-label", `Étape ${index + 1} sur ${flow.length}`);
    dots.innerHTML = flow.map((_, i) => `<i class="${i === index ? "on" : i < index ? "done" : ""}"></i>`).join("");
    foot.innerHTML = button("next", "Continuer");
    switch (step) {
      case "welcome":
        main.innerHTML = `<div class="onbhero"><img class="logo-mark" src="${orbit}" alt=""></div><div class="onbcenter">${title("Bienvenue dans Famili-IA")}<p class="osub">Retrouvez vos documents de famille, avec la preuve à chaque réponse. Tout reste sur cet appareil.</p></div>`;
        foot.innerHTML = button("next", "Commencer");
        break;
      case "choice":
        main.innerHTML = `${title("Comment voulez-vous commencer ?")}<p class="osub">Vous pourrez changer d’avis à tout moment.</p>${choice("personal", "a", "people", "Créer mon espace", "Choisissez où retrouver vos documents.")}${choice("demo", "b", "play", "Découvrir avec un exemple", "Une histoire fictive : famille, recherche, confidentialité.")}`;
        foot.replaceChildren();
        break;
      case "name":
        main.innerHTML = `${title("Comment vous appeler ?")}<p class="osub">Un prénom ou un surnom suffit. Il reste sur cet appareil.</p><label class="field2"><input autocomplete="given-name" maxlength="40" aria-label="Votre prénom ou surnom" placeholder="Prénom ou surnom"></label><div class="preview"><span class="av" data-name-initial aria-hidden="true">?</span><div><small class="mono" style="color:var(--muted)">Aperçu</small><b>Bonjour <span class="grad" data-name-greeting>là</span></b></div></div>`;
        break;
      case "sources":
        main.innerHTML = `${title("Où sont vos documents ?")}<p class="osub">Indiquez les sources à explorer ensuite.</p>` + sources.map(([label, sub, glyph], i) =>
          `<button type="button" class="srccard" data-source="${i}" aria-pressed="${selected.has(i)}"><span class="ic ${i ? "lilac" : "mint"}">${icon(glyph)}</span><span><b>${label}</b><small>${sub}</small></span><span class="ck">${icon("check")}</span></button>`
        ).join("") + tip("Ce choix prépare le récapitulatif. Rien n’est connecté ni importé. Vous choisirez les fichiers et les accès depuis Importer.");
        break;
      case "ready":
        main.innerHTML = `${title("Votre espace est prêt")}<p class="osub">${mode === "review" ? "Aperçu de la découverte : votre profil ne sera pas modifié." : "Votre prénom pourra être modifié dans Paramètres."}</p><div class="recap"><div class="rr"><span class="ic lilac">${icon("people")}</span><div><b data-name></b><small>Nom d’affichage</small></div></div><div class="rr"><span class="ic mint">${icon("folder")}</span><div><b>${sources.filter((_, i) => selected.has(i)).map(([label]) => label).join(" · ") || "Aucune source choisie"}</b><small>Aucun accès accordé · à configurer dans Importer</small></div></div><div class="rr"><span class="ic butter">${icon("shield")}</span><div><b>Traitement local</b><small>Vos documents restent sur cet appareil.</small></div></div></div>`;
        main.querySelector("[data-name]").textContent = name.trim() || "Mon espace";
        foot.innerHTML = button("save", mode === "review" ? "Terminer la découverte" : "Ouvrir mon espace");
        break;
      case "family":
        main.innerHTML = caption("Famille") + title("Toute votre famille, au même endroit") + `<p class="osub">Un portrait facultatif humanise chaque fiche. Il reste sur votre appareil.</p><div class="dm-members">${portrait("v1", "Lou")}${portrait("v3", "Camille")}${portrait("v2", "Alice")}${portrait("v4", "Mamie")}</div><div class="dm-chips"><span class="dm-chip mint">${icon("people")}Groupe : Parents</span><span class="dm-chip lilac">${icon("link")}Fusion de doublons</span></div>`;
        break;
      case "memory":
        main.innerHTML = caption("Mémoire familiale") + title("Documents, photos, événements : une seule mémoire") + `<p class="osub">Ce que votre famille a vécu, rangé par personne, groupe et événement.</p><div class="dm-photos"><span class="dm-photo"><span class="dm-chip">Anniversaire</span></span><span class="dm-photo p2"><span class="dm-chip">Vacances</span></span><span class="dm-photo p3"><span class="dm-chip">Mariage</span></span></div><div class="dm-chips"><span class="dm-chip peach">${icon("file")}Contrat habitation</span><span class="dm-chip butter">${icon("bell")}Échéance 12 déc.</span></div>`;
        break;
      case "search":
        main.innerHTML = caption("Recherche") + title("Posez-la comme à un proche") + `<p class="osub">Pas de mots-clés à deviner : une phrase suffit.</p><div class="qbox" aria-label="Question d’exemple">${icon("search")}<span data-question-text></span>${reduceMotion.matches ? "" : '<span class="caret" aria-hidden="true"></span>'}</div><article class="res">${icon("rings","rings")}<span class="pill">${icon("file")}Contrat</span><h3>Contrat habitation</h3><span class="meta">Exemple fictif · Texte indexé</span><div class="proof"><small>Extrait correspondant</small><q>Échéance : 12 décembre 2026.</q></div></article>` + tip("Sans preuve, Famili-IA le signale. Une copie ne garantit pas l’accès à l’original.");
        break;
      case "identification":
        main.innerHTML = caption("Identification des membres") + title("Retrouvez une personne dans vos souvenirs") + `<div class="dm-match"><span class="dm-portrait v1 lg" aria-hidden="true"></span><div><b>Lou</b><small>Identifiée automatiquement · vous pouvez corriger</small></div></div>` + checks([["shield", "Analyse locale : exécutée sur votre appareil, aucune photo n’est transmise."], ["check", "Confiance suffisante : identifiée toute seule. Moins sûr : une proposition « À confirmer » à valider d’un geste. Sinon : laissé inconnu."], ["people", "Correction : « Ce n’est pas Lou », par photo ou par groupe, qui prime sur les analyses suivantes."], ["link", "Révocation : retirez une personne ou annulez une analyse à tout moment. Le portrait n’est pas la référence."]]) + `<div class="tipcard">${icon("spark")}<span>Famili-IA organise automatiquement votre mémoire familiale. Vous gardez toujours la possibilité de corriger. Exemple fictif : disponible dans la version d’évaluation ; cette version ne l’inclut pas encore et n’analyse aucune photo.</span></div>`;
        break;
      case "privacy":
        main.innerHTML = caption("Confidentialité") + title("Vos données restent sur votre appareil") + checks([["shield", "Traitement local par défaut."], ["check", "Aucun contenu familial transmis à un serveur Famili-IA."], ["trash", "Vous pouvez tout consulter, corriger ou effacer sur cet appareil."]]);
        break;
      case "assistant":
        main.innerHTML = caption('Assistant <span class="status-pill status-pill--experimental">Expérimental</span>') + title("Chaque réponse cite sa source") + `<div class="dm-chat"><div class="dm-q">${demoQuestion}</div><div class="dm-a">Le contrat se termine le 12 décembre 2026.<div class="proof"><small>Preuve</small><q>Échéance : 12 décembre 2026.</q></div></div></div><div class="coralmini"><div class="dt"><b>12</b><span>DÉC</span></div><div><h3>Rappel proposé</h3><p>Créé seulement si vous confirmez</p></div></div>`;
        break;
      case "premium":
        main.innerHTML = caption("Premium") + title("L’essentiel reste à vous") + `<p class="osub">Toutes les fonctions sont incluses pour l’instant. Aucun prix ni achat dans cette visite.</p><div class="dm-plan"><section><h3>Essentielle</h3><ul><li>Recherche locale</li><li>Famille et rappels</li><li>Vos données, toujours</li></ul></section><section class="prem"><h3>Premium</h3><ul><li>Fonctions avancées à venir</li><li>Votre accès aux données ne change pas</li></ul></section></div>`;
        break;
    }
    const isTour = flow.includes("family");
    if (isTour && index === flow.length - 1) {
      const short = flow.length < fullTour.length;
      foot.innerHTML = button("finish", short ? "Terminer la démo" : "Terminer la visite") + (short ? button("full-tour", "Voir la visite complète", "btn ghost") : "") + button("create-space", "Créer mon espace", "btn ghost");
    }
    if (step === "name") {
      main.querySelector("input").value = name;
      updateNamePreview(name);
    }
    main.scrollTop = 0;
    if (step === "search") {
      const question = main.querySelector("[data-question-text]");
      if (reduceMotion.matches) question.textContent = demoQuestion;
      else {
        let length = 0;
        typingTimer = window.setInterval(() => {
          length++;
          question.textContent = demoQuestion.slice(0, length);
          if (length >= demoQuestion.length) {
            clearInterval(typingTimer);
            main.querySelector(".caret")?.remove();
          }
        }, 45);
      }
    }
    if (dialog.open) focus();
  }
  dialog.addEventListener("input", e => {
    if (flow[index] === "name" && e.target.matches("input")) {
      name = e.target.value;
      updateNamePreview(name);
    }
  });
  dialog.addEventListener("keydown", e => {
    if (e.key === "Enter" && !e.isComposing && e.target.matches("input")) {
      e.preventDefault(); index++; render();
    }
  });
  dialog.addEventListener("cancel", e => { e.preventDefault(); if (!busy) skip.click(); });
  dialog.addEventListener("click", async e => {
    const el = e.target.closest("button");
    if (!el || busy) return;
    if (el.hasAttribute("data-source")) {
      const i = Number(el.dataset.source);
      if (selected.has(i)) selected.delete(i); else selected.add(i);
      el.setAttribute("aria-pressed", String(selected.has(i)));
      return;
    }
    const action = el.dataset.action;
    if (action === "full-tour") { flow = fullTour; index = 0; render(); return; }
    if (action === "create-space") {
      startSpaceCreation();
      mode = "first";
      flow = spaceCreation;
      index = 0;
      name = "";
      response = "";
      selected = new Set([0]);
      render();
      return;
    }
    if (["save", "finish", "skip"].includes(action)) {
      clearInterval(typingTimer);
      busy = true;
      dialog.inert = true;
      try {
        if (action === "save" && mode === "first") await saveName(name.trim());
        finish();
      } catch (error) {
        console.error("Fin de la découverte impossible", error);
        let alert = foot.querySelector('[role="alert"]');
        if (!alert) { alert = document.createElement("p"); alert.setAttribute("role","alert"); foot.append(alert); }
        alert.textContent = "Enregistrement impossible sur cet appareil. Réessayez ou passez la découverte.";
      } finally { busy = false; dialog.inert = false; }
      return;
    }
    if (action === "back") index--;
    else {
      if (action === "personal") flow = personal;
      if (action === "demo") flow = [...introduction, ...shortTour];
      index++;
    }
    render();
  });
  return { focus, start(kind) {
    mode = kind; flow = kind === "demo" ? fullTour : personal;
    index = 0; name = ""; response = ""; selected = new Set([0]); render();
  } };
}
