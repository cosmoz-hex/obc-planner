---
title: Graphify - navigation dans le code
description: "Utiliser le graphe de connaissances graphify-out/ pour localiser le code et mesurer l'impact avant de lire des fichiers"
inclusion: manual
---

# Graphify : localiser et mesurer l'impact avant de lire

`graphify-out/` contient un graphe du **code** (AST : classes, méthodes, imports, appels). Il ne contient **ni les docs, ni le SQL** (migrations Flyway) : pour ceux-là, utiliser `architecture*.md` et `db/migration/**`. Le dossier est ignoré par git (généré localement).

## Quand l'utiliser

- Localiser une classe, une méthode ou un composant sans parcourir l'arborescence.
- Mesurer le rayon d'impact d'une modification (qui dépend de X ?).
- Tracer un flux (Controller → Service → Repository, Page → Service HTTP).

Pour une recherche triviale (un nom exact, un seul fichier), `grep` reste plus rapide : n'utiliser le graphe que si la question porte sur des **relations**.

## Commandes (agents avec shell)

`graphify` n'est pas dans le PATH : toujours `python -m graphify ...`, depuis la racine du dépôt.

```
python -m graphify query "<question ou symboles>" --budget 1500   # contexte large (BFS)
python -m graphify query "<symbole>" --dfs --budget 1500          # chemin précis
python -m graphify explain "<Classe>"                             # voisins directs d'un nœud
python -m graphify path "<A>" "<B>"                               # plus court chemin entre 2 symboles
```

- Si `explain` répond « Ambiguous », relancer avec l'id complet affiché.
- Une sortie `TRUNCATED` signifie que le budget est trop bas : le resserrer (nom plus précis) plutôt que de le gonfler.
- Citer le `src=` / `loc=` des nœuds comme source, puis **lire le fichier** avant d'affirmer un comportement : le graphe donne des relations, pas la logique.

## Agents sans shell (analyste)

Lire `graphify-out/GRAPH_REPORT.md` de façon ciblée (sections « God Nodes », « Communities ») ; ne jamais `grep`/`read` `graph.json` en entier (≈ 3 Mo sur une seule ligne). Si une requête précise est nécessaire, la demander à l'orchestrator ou à l'utilisateur.

## Fraîcheur

Le graphe n'est pas mis à jour automatiquement. Avant de s'en servir pour mesurer un impact, vérifier qu'il n'est pas périmé :

```
python -m graphify update .
```

(sans LLM, quelques secondes ; à relancer après un changement structurel : fichier ajouté/supprimé/déplacé, classe extraite). Un symbole que l'on sait existant mais absent du graphe signale un graphe périmé.

## Limites à garder en tête

- Les relations sont structurelles : un appel par réflexion, une injection par type Spring ou un binding de template Angular peuvent manquer. Une absence de relation n'est pas une preuve d'absence de dépendance : confirmer par `grep` avant de supprimer du code.
- Les communautés (« Community N ») sont des regroupements algorithmiques, pas des modules métier.
- Les nœuds très connectés (`@angular/core`, enums de référentiel comme `RefGoal`, `Archetype`) sont normalement omniprésents : ne pas les lire comme un défaut de conception.
