/**
 * Suivi des tâches d'indexation en cours : permet de les annuler et d'attendre leur fin
 * avant une purge, pour qu'aucun résultat tardif n'utilise un profil retiré.
 */
export function createFaceTaskRegistry() {
  const active = new Set();
  return {
    // `controller` : { cancel() } ; `completion` : promesse de la tâche (résolue ou rejetée).
    track(controller, completion) {
      const entry = { controller, settled: Promise.resolve(completion).then(() => {}, () => {}) };
      active.add(entry);
      entry.settled.then(() => active.delete(entry));
      return completion;
    },
    get activeCount() {
      return active.size;
    },
    // Annule toutes les tâches en cours (leur liste de profils a été chargée au démarrage)
    // et attend la fin de l'analyse en cours de chacune (FACE-017).
    async cancelAllAndWait() {
      const entries = [...active];
      for (const { controller } of entries) controller.cancel();
      await Promise.all(entries.map(entry => entry.settled));
      return entries.length;
    }
  };
}

/**
 * Coordinateur de retrait et de suppression :
 * 1. invalidation immédiate du profil (plus candidat) ;
 * 2. annulation des tâches en cours et attente de leur fin ;
 * 3. purge des dérivés faciaux du profil (face-purge.js).
 * Chaque étape est rejouable : en cas d'échec, le profil reste invalidé et `cleanup` peut reprendre.
 * Résultats : compteurs et codes d'erreur seulement, sans identifiant ni contenu.
 */
export function createFaceRevocation({ enrollment, purge, tasks, listMembers, isAuthorized }) {
  if (typeof enrollment?.invalidateAuthorization !== "function" || typeof purge?.purgeProfile !== "function"
    || typeof tasks?.cancelAllAndWait !== "function" || typeof listMembers !== "function"
    || typeof isAuthorized !== "function") {
    throw new TypeError("Les interfaces du coordinateur de retrait sont incomplètes.");
  }

  async function stopTasksAndPurge(profileId) {
    const cancelledTasks = await tasks.cancelAllAndWait();
    const outcome = await purge.purgeProfile(profileId);
    return { cancelledTasks, ...outcome };
  }

  return {
    // Retrait de l'autorisation individuelle d'un profil.
    async withdraw(profileId) {
      await enrollment.invalidateAuthorization(profileId);
      return stopTasksAndPurge(profileId);
    },

    // Suppression d'un membre : le profil n'existe plus, ses dérivés sont purgés par identifiant.
    onMemberDeleted(profileId) {
      return stopTasksAndPurge(profileId);
    },

    // Nettoyage : purge les dérivés de tout profil absent ou sans autorisation active.
    async cleanup() {
      const keep = listMembers().filter(isAuthorized).map(member => member.id);
      return purge.purgeExcept(keep);
    }
  };
}
