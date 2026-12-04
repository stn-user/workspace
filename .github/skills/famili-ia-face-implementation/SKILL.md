---
name: famili-ia-face-implementation
description: Use only for designing, implementing, testing, or reviewing facial-recognition work under projets/famili-ia/.
---

# Famili-IA facial implementation

Use this skill only for facial-recognition work in `projets/famili-ia/`. It is
an implementation workflow, not a legal opinion or a qualification of a model.

## Read before acting

1. `projets/famili-ia/docs/architecture/face-decision-register.md`
2. `projets/famili-ia/docs/architecture/reconnaissance-faciale-cible.md`
3. `projets/famili-ia/DEVELOPPEMENT_PLAN.md` (section « Plan d'implémentation concret »)
4. The relevant E.4, E.5, or E.6 protocol and tests linked by the plan.

Treat the register status as authoritative. Do not promote a proposal, candidate,
benchmark, or legal question to an approved decision. If implementation conflicts
with a decided constraint, stop and request a decision rather than silently
changing the architecture.

## Non-negotiable boundaries

- Use synthetic fixtures only unless a separate, explicit authorization permits
  the specific real-data activity.
- Do not send photos, crops, facial vectors, profile data, or matching results to
  Qwen or another external service; do not put them in Qwen context or logs.
- Keep analyzed-photo embeddings inside the facial worker. Persist reference
  templates only through the approved local vault; never put them in `state.js`,
  ordinary exports, or synchronization.
- Require the user's explicit agreement before every facial-indexing task and
  keep it distinct from each person's profile authorization. This product rule
  does not establish legal validity.
- No automatic identity assignment. Missing or ambiguous matches stay unknown;
  persist an association only after explicit human confirmation.
- Preserve originals. Do not broaden permissions, add cloud-photo processing,
  change cryptography, or implement persistence before the applicable decisions
  and validation gates.

## Work procedure

1. Identify the lot and its dependencies in the implementation plan.
2. Check the current files and worktree; preserve unrelated changes.
3. Make the smallest change that satisfies the lot. Reuse existing worker,
   task, picker, and annotation mechanisms rather than duplicating them.
4. Add focused tests at the layer that changed. Keep E.4 quality tests separate
   from synthetic mechanics tests, and keep E.5 platform measurements separate
   from browser-only E2E results.
5. Update the linked protocol/evidence document. Do not check a plan item unless
   its stated evidence exists.
6. Report tests run, limits, and any blocked legal, product, security, or
   distribution decision explicitly.

Escalate to the product owner for unresolved product behavior; reserve legal
interpretations and approval for qualified counsel/DPO. Never claim that a skill,
synthetic test, local processing, or checklist alone enforces compliance.
