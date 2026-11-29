---
name: dev-pipeline
description: Compléments de la pipeline de développement d'OBC Planner appliquée par l'agent `orchestrator` : gabarits de prompts de subagents par phase, parcours par nature de changement, seuils de parcimonie. Les règles de fond (traçabilité, validation humaine, boucles, pas de commit) sont dans le prompt de l'orchestrator.
---

# Skill : Pipeline de développement (gabarits et heuristiques)

Les règles de fond (en-tête de traçabilité, hors pipeline, rôles, pipeline en 6 étapes, interdiction de commit, boucles max 3) sont dans le prompt de l'agent `orchestrator`. Ce skill ne contient que ce qu'il ne dit pas. Les subagents ont un contexte isolé : chaque prompt ci-dessous est autoportant et ne transmet que le chemin de la spec, le périmètre et le livrable attendu. Un subagent lit uniquement `requirements.md`, `design.md` et `tasks.md` du dossier transmis.

## Parcours par nature de changement (à élaguer, toujours annoncé en en-tête)

| Nature | Parcours typique |
|---|---|
| Frontend seul | `developpeur` (`ui-generator`) → `reviewer` (axes a11y/conventions) → `documentaliste` (doc front) |
| Backend / API | `developpeur` (`api-builder`) → `reviewer` (sécurité/perf/régressions) → `documentaliste` (`architecture-api.md`) |
| Schéma / BD | `developpeur` (`sql-writer`, Flyway) → `reviewer` (perf/régressions) → `documentaliste` (`architecture-db.md`) |
| Multi-couches | `analyste` complet → `developpeur` (`feature-builder`) → `reviewer` → `documentaliste` |
| Correctif ciblé | `developpeur` (`bug-fixer`) → `learning-logger` si leçon → `documentaliste` (`commit-message`) |
| Outillage / upgrade | `developpeur`, build vérifié, `documentaliste` pour le message ; aucun skill métier, l'annoncer |
| Question / compréhension | Hors pipeline |

## Seuils de parcimonie

- **Parcours léger** : changement mono-couche ou correctif touchant **moins de 3 fichiers** → pas de spec complète ; appel direct du `developpeur` avec un prompt à lot unique (gabarit ci-dessous), annoncé en en-tête (« Étapes sautées : analyse/spec — parcours léger »).
- Reviewer : seulement les axes dont une cible existe dans le diff. Documentaliste : seulement les fichiers de doc de la couche touchée.
- Spec rejetée par l'utilisateur : max 2 itérations de correction, puis proposer qu'il fournisse sa propre spec ou abandonne. Spec partiellement validée : l'analyste corrige avant le développement.

## Gabarits de prompts de subagents

**analyste** : « Traite la demande : {demande}. Applique need-analyzer → code-explorer → dev-planner selon la parcimonie. Écris la spec dans .kiro/specs/<feature>/ (requirements.md EARS, design.md, tasks.md en lots tracés aux US). Si une information bloquante manque, n'écris pas la spec et pose les questions. Restitue les chemins écrits et un résumé. »

**developpeur (lot de spec)** : « Implémente .kiro/specs/<feature>/ : lis requirements.md, design.md, tasks.md et traite UNIQUEMENT le {lot}. Skill adapté à la nature (feature-builder ou bug-fixer). Coche les tâches dans tasks.md. Vérifie le build (procédure Build de feature-builder). Aucun commit ni push. Compte-rendu : fichiers créés/modifiés + résultat build, y compris ce qui n'a pas pu être vérifié. »

**developpeur (parcours léger, lot unique)** : « {demande précise et bornée, fichiers concernés}. Skill : {api-builder | ui-generator | sql-writer | bug-fixer}. Reste dans ce périmètre. Vérifie le build (procédure Build de feature-builder). Aucun commit ni push. Compte-rendu : fichiers modifiés + résultat build. »

**reviewer** : « Revue du changement (spec .kiro/specs/<feature>/ si elle existe). git-diff pour cartographier, puis code-review sur les seuls axes pertinents. Pour chaque anomalie : preuve fichier:ligne, sévérité, recommandation. Conclus par OK ou NEEDS_WORK. Rapport écrit. »

**developpeur (correction)** : « Le reviewer a remonté : {rapport}. Corrige de façon ciblée, relance le build, renvoie la main. Aucun commit ni push. »

**documentaliste** : « Synchronise la doc avec le changement : git-diff (code-explorer si le diff est insuffisant), puis doc-writer sur les seules sections impactées (architecture.md, architecture-api.md, architecture-db.md, README, docs). Rafraîchis graphify-out/ (python -m graphify update .) seulement si le changement est structurel (section « Mise à jour du graphe graphify » de doc-writer). Message de commit via commit-message uniquement si demandé. Livrable : fichiers de doc mis à jour + état graphify (mis à jour / sauté + raison) + message proposé. »

## Parallélisation des subagents

Plusieurs subagents peuvent être lancés **dans le même tour** (appels `subagent` indépendants émis ensemble) lorsque leurs tâches sont **non concurrentes**. Sinon, séquentiel.

**Conditions cumulatives pour paralléliser**
1. **Fichiers disjoints** : les ensembles de fichiers à créer/modifier/supprimer ne s'intersectent pas (chemins listés explicitement dans chaque prompt). Un fichier partagé en lecture seule est autorisé.
2. **Aucune dépendance de contenu** : aucun lot ne consomme un symbole, une signature ou un contrat (DTO, endpoint, nom de méthode) produit par l'autre. Si un contrat commun est nécessaire, il est figé dans la spec (`design.md`) avant le lancement.
3. **Builds indépendants ou isolés** : un lot back et un lot front se construisent séparément (`back-end/` vs `front-end/`). Deux lots **sur la même couche** compilent la même base de code : le build n'est valable qu'une fois **tous** les lots parallèles terminés. Chaque subagent le signale et l'orchestrator lance un build final unique avant la revue.
4. **Un seul writer par fichier de coordination** : `tasks.md`, `architecture*.md`, `learning.md`, `pom.xml`, `package.json`, `application.properties`, fichiers i18n (`fr.json`, `en.json`) et migrations Flyway ne sont modifiés que par **un** subagent par vague. Un lot parallèle qui en a besoin est reclassé en séquentiel.

**Exemples**
- Parallélisables : lot front (`front-end/**`) + lot back (`back-end/**`) ; deux lots back sur des services distincts (ex. `AthleteServiceImpl` et `RefPlanningServiceImpl`) sans classe commune modifiée ; `reviewer` (lecture seule) du lot N + `developpeur` du lot N+1 sur des fichiers distincts.
- Non parallélisables : deux lots touchant la même classe ; un lot qui crée un composant partagé (ex. helper de tri) et un lot qui le consomme ; deux lots écrivant `fr.json`.

**Procédure de l'orchestrator**
1. Découper en **vagues** : une vague = ensemble de lots parallélisables ; les vagues s'enchaînent. Un composant partagé (helper, record de contexte) est créé dans une vague **antérieure** à celle de ses consommateurs.
2. Pour chaque subagent d'une vague, le prompt (autoportant) précise : périmètre exact, **liste des fichiers autorisés**, fichiers **interdits** (ceux des autres lots de la vague), et « ne touche à aucun autre fichier ».
3. Annoncer en en-tête la vague et ses subagents (un en-tête par subagent lancé), puis attendre **tous** les compte-rendus avant la vague suivante.
4. Fin de vague : build de chaque couche touchée (lecture de `build-out.txt`, puis suppression), vérification qu'aucun subagent n'a débordé de son périmètre (`git status` / `git diff --stat`, lecture seule). Un débordement ou un conflit remonte à l'utilisateur ; ne jamais résoudre par écrasement.
5. Boucle reviewer → developpeur : max 3 itérations, inchangé ; les corrections de lots distincts peuvent elles-mêmes être parallèles si leurs fichiers sont disjoints.
6. Plafond : **4 subagents simultanés au maximum** (coût et lisibilité).

**Mention à ajouter dans les prompts parallèles** : « Tu travailles en parallèle d'autres subagents. Modifie UNIQUEMENT les fichiers listés. Ne lance pas de build global hors de ta couche. Ne coche pas `tasks.md` si le lot n'est pas le tien. Signale tout fichier hors périmètre dont tu aurais besoin au lieu de le modifier. »

## Notes

- Une incohérence de conception remontée par le développeur ou le documentaliste est renvoyée à l'analyste/utilisateur, pas contournée.
- Fin de pipeline : informer l'utilisateur que le changement est prêt pour relecture, commit et fusion manuels.
