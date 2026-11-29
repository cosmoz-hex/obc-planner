---
title: Architecture
inclusion: always
---

# Architecture — OBC Planner

> Ce fichier doit être mis à jour à chaque modification structurelle (libs, packages, tables, APIs). Historique des évolutions : .kiro/archive/architecture-changelog.md

> Pour le détail : voir `architecture-api.md` (endpoints REST, DTOs) et `architecture-db.md` (schéma des tables, risques & dettes). Ils sont chargés à l'ouverture des fichiers concernés (controllers/dto/services/models ; sql/entities/repositories).

---

## Backend — Spring Boot 4.1 / Java 25

### Structure des packages

```
com.example.backend
├── BackEndApplication.java
├── annotations/        # Annotations custom : contrôle d'accès, AOP, validators (email, téléphone)
├── aspects/            # Implémentations AOP des annotations (logs, activation conditionnelle)
├── configuration/      # Sécurité Spring, CORS, JWT filter chain
├── controllers/        # Endpoints REST — délèguent aux services, aucune logique métier
├── dto/                # Objets de transfert (*Request / *Response)
├── entities/           # Entités JPA mappées sur les tables PostgreSQL
├── filter/             # Filtres HTTP (validation JWT sur chaque requête)
├── interceptor/        # Intercepteurs MVC (contrôle d'accès par annotation)
├── repositories/       # Interfaces Spring Data JPA
├── services/           # Interfaces métier (apis/) + implémentations (impl/) + mapper/
│                       #   generation/ : briques du moteur (FinalGoals, GenerationContext, WeekContext,
│                       #   ExerciceCache, SeriesFactory, CleanJerkEmitter, GenerationLabels)
│                       #   support/ : PageableSanitizer (tri/pagination assainis)
│                       #   dont le moteur de génération de programme
│                       #   (ProgrammeGenerationService) + le service CRUD (ProgrammeService)
└── utils/              # Utilitaires transversaux (dates, strings, numbers, objects)
                        #   dont les calculateurs de génération : WeekPercentCalculator,
                        #   ProgrammeChargeCalculator (plus de dérivation des cibles finales :
                        #    ne calcule que objectifs/bases de semaine et charges), MusculationQueueBuilder
                        #   (réduit à bitmaskToGoals : conversion du bitmask de
                        #    musculation en objectifs ; la file rotative a été retirée,
                        #   RenfoResolver (@Component : files et rotation du Renfo spécifique RF))
```

Package `services/generation/` (briques du moteur, consommées par `ProgrammeGenerationServiceImpl`) : `FinalGoals` (record des 6 cibles finales), `GenerationContext` (record des valeurs fixes d'une génération : cibles, archétype, objectifs techniques, file de musculation, `preferJerkForComplex`), `WeekContext` (état de la semaine en cours : séances créées à la demande, compteurs d'ordre par type), `ExerciceCache` (cache, le temps d'une génération, des exercices de référence par case : évite le N+1), `SeriesFactory` (`@Component` : séries de référence par archétype, création de série, charges), `GenerationLabels` (libellés fixes et marqueur « à définir »), `CleanJerkEmitter` (`@Component` : cases Épaulé-Jeté ; `resolveCleanJerk` apparie CL/JK par index, puis `emitComplexCombined` ou `emitNormalCombined` selon `isComplexSet`, et `emitComplexSeries` pour la série « complex »). Les cases `RF` (`resolveRenfo`) et l'émission d'un exercice (`emitExercice`) restent dans `ProgrammeGenerationServiceImpl`. La file de musculation est chargée par une seule requête `RefExerciceRepository.findByExerciceTypeAndWeekTypeAndGoalInOrderByTrainingOrderAsc` (clause `IN` sur les objectifs ; l'ancienne méthode `findByExerciceTypeAndWeekTypeAndGoalOrderByTrainingOrderAsc` est supprimée). `services/support/PageableSanitizer` assainit tri et pagination (`MAX_PAGE_SIZE = 100`) pour les 6 services CRUD (athlètes, évaluations, programmes, archétypes, exercices de référence, planning). `ProgrammeMapper` porte `toProgrammeResponse(programme, athlete)` et `toGenerationRequest(programme)`. Repositories : `ProgrammeWeekRepository` et `RefExerciceSetRepository` supprimés ; `EvalDetailRepository.deleteAllByEvaluationId` (DELETE JPQL `@Modifying`) et `findByEvaluation_EvaluationIdAndExerciceCodeInOrderByEvaluationDetailIdAsc` ajoutés ; `EvaluationRepository.findAthleteByEvaluationId` ajouté.

Entités JPA de la génération de programme : `Programme` **1 — N** `ProgrammeWeek` **1 — N** `ProgrammeTraining` (séance) **1 — N** `ProgrammeExercice` (exercice) **1 — N** `ProgrammeSeries` (série) — relations `@OneToMany` en cascade ALL + `orphanRemoval`, fetch `LAZY`, `@BatchSize` sur chaque collection (`ProgrammeWeek.programmeTrainings`, `ProgrammeTraining.programmeExercices`, `ProgrammeExercice.programmeSeries`) permettant la descente des 3 niveaux via un seul `@EntityGraph` sur `programmeWeeks`, relations exclues de `equals`/`hashCode`/`toString`. `RefTimeline` mappe la table `ref_timelines` (seedée), consommée par le moteur de génération et désormais gérée par le CRUD du référentiel (écran Rythme global) : `RefTimelineController` (`/ref-timelines`) → `RefTimelineService`/`RefTimelineServiceImpl` (`PageableSanitizer`, tri autorisé `archetype`/`weeks`, défaut `archetype,weeks` croissants ; `weeks` ∈ {8,12,16} et `weekTypes.size() == weeks` contrôlés → `ValidationException` 400 ; doublon archétype/semaines → `BusinessRuleException` 409) → `RefTimelineRepository` (`findAllFiltered` et `existsByArchetypeAndWeeks`, en plus de `findByArchetypeAndWeeks` du moteur). `RefTimelineMapper` (`@Component`) convertit la colonne `timeline` (chaîne `F/T/S/PC`, séparateur `/`, même format que celui lu par le moteur) en `List<ProgrammeWeekType>` ; une valeur illisible lève une `BusinessRuleException` (409) au lieu d'une 500. DTOs : `RefTimelineRequest` (création), `RefTimelineUpdateRequest` (`weekTypes` seul), `RefTimelineResponse`. Enum `ProgrammeWeekType {F,T,S,A,D,PC}` (distinct de `WeekTypeRef`, sans `PC`). Exception `ValidationException` → HTTP 400 (domaine fonctionnel hors bornes), mappée dans l'advice existant. `ApiExceptionHandler` gère aussi `HttpMessageNotReadableException` → 400 `VALIDATION_ERROR` (« Corps de requête invalide. », sans écho du JSON reçu) sur **tous** les endpoints (auparavant 500).

DTOs de création de programme : `ProgrammeCreateRequest` (payload API, validé : `athleteId` et `profile` obligatoires, `evaluationId` optionnel, 6 objectifs finaux `snatchGoal`/`cjGoal`/`frontSquatGoal`/`backSquatGoal`/`snatchPullGoal`/`cjPullGoal` obligatoires `@NotNull @Min(1)`) ; `ProgrammeUpdateRequest` (payload de `PUT /programmes/{id}/format`, mêmes validations que `ProgrammeCreateRequest` sans `athleteId`/`evaluationId`/`profile` : `weeks`, `frequency`, `duration` nullable, `startDate`, 6 objectifs `@NotNull @Min(1)` ; `toGenerationRequest(evaluationId)`) ; `ProgrammeProfileRequest` (synthèse saisie, 10 champs) ; `ProgrammeGenerationRequest` (paramètres internes `evaluationId`/`weeks`/`frequency`/`duration`/`startDate`/`snatchGoal`/`cjGoal`/`frontSquatGoal`/`backSquatGoal`/`snatchPullGoal`/`cjPullGoal`, non exposé par l'API, consommé par `ProgrammeGenerationService.generate`, `validateDomain` et `refresh` via `toCreateRequest`). `ProgrammeCreateRequest#toGenerationRequest(evaluationId)` projette la requête sur l'évaluation résolue. Le moteur n'applique plus de coefficients : `ProgrammeGenerationServiceImpl.finalGoalsOf(request)` construit les 6 cibles finales (SN, CJ, FS, BS, SP, CP) directement depuis la requête (création) ou depuis les colonnes de `programmes` (actualisation via `toCreateRequest`) ; `ProgrammeChargeCalculator.finalGoals` et ses coefficients ont été supprimés. `ProgrammeDetailResponse` expose les 4 objectifs squat/tirage. `ProgrammeService.updateFormat(id, ProgrammeUpdateRequest)` (`@Transactional`) : `validateDomain`, génération en mémoire avant toute mutation, mise à jour des colonnes format/objectifs de `programmes`, puis `replaceContent(programme, generation)` ; cette méthode privée (purge `clear()` + `flush()`, re-parentage, `endDate`, `save`) est partagée avec `refresh`, dont le comportement est inchangé. `EvaluationMapper` porte la comparaison de synthèse (`matches`, normalisation `musculation` nul → 0 et points faibles vides → nul) et les constructions `toNewSummary` / `toDuplicatedSummary` / `copyDetail`.

Cases **Renfo spécifique** (`RF`) du moteur : résolues par `ProgrammeGenerationServiceImpl.resolveRenfo(...)` (sélection déléguée au composant injecté `utils/RenfoResolver` : `buildQueues(...)` construit les 3 files une fois par génération, `select(queues, rang, weekNumber)` renvoie l'exercice ou vide) (émission d'un **seul** exercice, pas d'alternatives « ou »), choisi par **rotation hebdomadaire** `index = (weekNumber - 1) % taille_liste`. Trois files/curseurs **indépendants** par mouvement (Arraché `SN`, Épaulé `CL`, Jeté `JK`) associés dans l'ordre d'apparition aux 3 cases RF de la semaine ; chaque file est l'ensemble des exercices `RF` du goal composé `{mouvement}_{objectif technique de l'éval}` (`RenfoResolver.composeRenfoGoal(...)` → `RenfoResolver.findRenfoExercices(...)` via `RefExerciceRepository.findByExerciceTypeAndGoalOrderByRefExerciceIdAsc`, tri `refExerciceId` déterministe, `@EntityGraph` sur `sets`). Charges calculées par `ProgrammeGenerationServiceImpl.emitExercice(...)` (référence `SN`/`CJ` + pourcentage). Repli « à définir » si l'objectif technique est absent, si aucun protocole ne correspond, ou si le rang de case dépasse 3.

---

## Frontend — Angular 22

### Structure des modules

```
src/app/
├── app.component.*     # Composant racine (bootstrap, détection langue navigateur)
├── app.config.ts       # Configuration standalone (providers, i18n, HTTP)
├── app.routes.ts       # Définition des routes (lazy-loaded)
├── components/         # Composants communs / réutilisables
│   ├── layout/         # Shell principal : header, sidebar (wa-page), footer, sélecteur de langue,
│   │                   # hôte unique <wa-toast> (attaché à NotificationService)
│   ├── data-grid/      # Grille générique (pagination/tri côté serveur, colonnes projetables)
│   ├── confirm-dialog/ # Modale de confirmation générique
│   └── wizard/         # Modale de wizard à étapes générique : app-wizard-dialog possède le
│                       # wa-dialog (largeur 70vw, hauteur adaptée au contenu, max 90vh) ;
│                       # header fixe (libellé, compteur, app-wizard-stepper : fragments
│                       # cliquables avec tooltip, saut libre entre étapes) et footer fixe
│                       # (précédent/suivant/valider) ; contenu projeté (app-wizard-step,
│                       # masqué par [hidden] mais monté). Garde wa-after-hide, retour à
│                       # l'étape 1 et événement close centralisés. Ancien app-wizard et
│                       # barre de progression supprimés
├── pages/              # Pages principales
│   ├── athletes/       # Gestion des athlètes (liste + modale CRUD)
│   ├── evaluations/    # Consultation des évaluations + wizard de saisie (modale basée sur app-wizard-dialog)
│   ├── programmes/     # Programmes d'entraînement générés : liste + 3 popups
│   │                   #   (programme-create-dialog : création/génération, wizard à 2 étapes
│   │                   #    (1 Profil + Évaluation, 2 Format) basé sur app-wizard-dialog (components/wizard) ;
│   │                   #    programme-format-fields/ : étape « Format » partagée (création + modification) :
│   │                   #    programme-format-state.ts (createProgrammeFormatState : formatModel, goalsModel
│   │                   #    en linkedSignal, formatForm/goalsForm, endDate, valid, toValue, reset),
│   │                   #    app-programme-format-fields (composant présentationnel, input state),
│   │                   #    programme-goals.util.ts (déplacé depuis programme-create-dialog/) : fonction pure
│   │                   #    defaultSquatPullGoals, renvoie toujours un objet à 4 champs nullables, chacun
│   │                   #    calculé depuis sa seule source ;
│   │                   #    programme-edit-dialog : modale (wa-dialog) de modification du format et des
│   │                   #    objectifs d'un programme existant, basée sur l'état partagé ;
│   │                   #    programme-detail-dialog : consultation/édition, grille
│   │                   #    hebdomadaire (CSS display:grid, role table/row/cell ;
│   │                   #    exercices alternatifs séparés par « ou », séries empilées,
│   │                   #    libellé multi-lignes, pas de scroll horizontal) ;
│   │                   #    programme-cell-dialog : édition hiérarchique d'une case
│   │                   #    (nom d'exercice + ses séries, ajout/suppression des deux) ;
│   │                   #    programme-impression/ : vue imprimable (route hors layout)
│   │                   #    de toutes les semaines en lecture seule, tables sémantiques,
│   │                   #    rupture de page CSS par semaine (impression navigateur) ;
│   │                   #    programme-grid.util.ts : pivot pur partagé (dialog + impression),
│   │                   #    trainingNumbersOf/gridRowsOf + types ProgrammeGridRow/Cell)
│   └── referentiel/    # Référentiel avec onglets routés
│       ├── archetypes/ # Profils archétypes (liste + modale CRUD)
│       ├── planning/   # Grille pivot hebdomadaire du planning de référence, édition inline par cellule
│       ├── protocoles/ # Exercices de référence et leurs séries par mouvement
│                       # (liste + modale protocole-form-dialog)
│       └── timeline/   # Rythme global : timelines de référence (archétype × 8/12/16 semaines),
│                       # liste (data-grid) + modale timeline-form-dialog (un select de type de
│                       # semaine par semaine) ; modèle models/timeline.model.ts, service
│                       # services/timeline.service.ts (CrudService + updateWeekTypes)
├── models/             # Interfaces TypeScript correspondant aux DTOs backend
├── services/           # Services HTTP par domaine métier + loader i18n custom
│                       #   crud.service.ts : classes abstraites ListService (liste réactive httpResource)
│                       #   et CrudService (getById/create/update/delete) ; http-params.util.ts :
│                       #   buildListParams (pagination, tri, filtre) ; notification.service.ts :
│                       #   NotificationService (error/success, attach de l'hôte wa-toast)
├── directives/         # Directives transverses (ex. value accessors Signal Forms pour les composants WebAwesome)
└── pipes/              # Pipes transverses (ex. date localisée, HTML assaini)
```

### Routes

| Path | Composant | Description |
|---|---|---|
| `/` | redirect → `/athletes` | Redirection par défaut |
| `/athletes` | `AthletesComponent` | Liste et gestion des athlètes |
| `/evaluations` | `EvaluationsComponent` | Consultation des évaluations |
| `/programmes` | `ProgrammesComponent` | Liste des programmes générés (grille serveur, filtre athlète, tri) + popups de création/génération (wizard à 2 étapes dans `app-wizard-dialog`, navigation libre par fragments cliquables : **1 Profil + Évaluation** — Athlète obligatoire, Évaluation optionnelle effaçable, synthèse (archétype, force-vitesse, technique, endurance, squat, tirage, musculation, points faibles techniques) dupliquée dans le template sans composant partagé avec le wizard d'évaluation, pré-remplie par un handler explicite à la sélection d'une évaluation (vider la sélection ou changer d'athlète ne réinitialise pas la synthèse ; changer d'athlète ne vide que l'évaluation qui ne lui appartient pas) ; **2 Format** — semaines, fréquence, durée, début, objectifs (arraché, épaulé-jeté + 4 objectifs squat/tirage : Flexion Avant, Flexion Nuque, Tirage Arraché, Tirage Épaulé, préremplis par un `linkedSignal` via `defaultSquatPullGoals` de `programme-goals.util.ts` (BS = CJ×1,35, FS = CJ×1,14, SP = arraché×1,20, CP = CJ×1,30, arrondi `.5` au supérieur en entiers), écrasés à chaque changement d'arraché/épaulé-jeté, vidés si l'un des deux est vide ou < 1, modifiables par le coach ; `required` + `min 1`) ; émet `ProgrammeCreateRequest` avec `athleteId`, `evaluationId` nul ou numérique, `profile` et les 6 objectifs), de consultation/édition (grille hebdomadaire calquée sur l'écran Planning, sélecteur de semaines) et d'édition de cellule. Le menu d'actions de ligne propose **Éditer / Modifier / Actualiser / Imprimer / Supprimer** (valeurs `edit`, `modify`, `refresh`, `print`, `delete`) : « Éditer » ouvre la grille des séances (modale de consultation/édition) ; « Modifier » ouvre `app-programme-edit-dialog` (`wa-dialog`) qui charge `getDetail`, préremplit semaines, fréquence, date de début et les 6 objectifs **tels qu'en base** (objectifs squat/tirage non recalculés à l'ouverture ; recalcul uniquement si le coach modifie l'arraché ou l'épaulé-jeté), garde la durée en base masquée (renvoyée inchangée), affiche un avertissement permanent (modifications manuelles perdues) et émet `ProgrammeUpdateRequest` ; `ProgrammesComponent.onUpdate` (garde anti double soumission `updating`) appelle `ProgrammeService.updateFormat` (`PUT /programmes/{id}/format`), puis ferme la modale, recharge la grille et affiche un toast (en cas d'échec : toast d'erreur, modale conservée). L'étape 2 du wizard de création et la modale « Modifier » partagent `app-programme-format-fields` et `createProgrammeFormatState`. Les objectifs dérivés par défaut sont calculés chacun depuis sa seule source (Tirage Arraché ← arraché ; Flexion Avant, Flexion Nuque, Tirage Épaulé ← épaulé-jeté), donc un arraché seul suffit à proposer le Tirage Arraché. « Actualiser » (non modifiée) : « Actualiser » (`POST /programmes/{id}/refresh`, `ProgrammeService.refresh` côté front) ouvre une confirmation (`app-confirm-dialog`) avertissant que les modifications manuelles seront perdues, puis recharge la grille et affiche un toast de succès (`NotificationService.success`, hôte `wa-toast` unique du layout, partagé succès/erreur et par tous les écrans) ; garde anti double soumission, grille en `loading` pendant l'opération |
| `/programmes/:id/impression` | `ProgrammeImpressionComponent` | Vue imprimable d'un programme (toutes les semaines, lecture seule, **hors du conteneur `LayoutComponent`** — page nue, ouverte dans un nouvel onglet ; impression via le navigateur, rupture de page par semaine) |
| `/referentiel` | `ReferentielComponent` | Conteneur onglets référentiel (Archétypes, Planning, Protocoles, Rythme global) |
| `/referentiel/archetypes` | `ArchetypesComponent` | Profils archétypes |
| `/referentiel/planning` | `PlanningComponent` | Grille pivot hebdomadaire du planning de référence, édition inline par cellule (persistance immédiate) |
| `/referentiel/protocoles` | `ProtocolesComponent` | Exercices de référence et leurs séries par mouvement : grille serveur (une ligne par exercice × archétype), filtres Mouvement / Semaine Type / Objectif (dynamique selon le mouvement) / Archétype, édition inline restreinte (libellé + séries) et modale d'ajout complète, suppression. Référence non affichée (déduite dans la modale). Le mouvement **Renfo spécifique (`RF`)** est géré à l'écran (consultation, filtre, édition inline, modale d'ajout, suppression) avec ses 9 objectifs composés `{mouvement}_{objectif technique}` (`SN_`/`CL_`/`JK_` × `EXT`/`CATCH`/`PATH`) ; sa référence de charge est déduite du préfixe du goal (`SN_`→`SN`, `CL_`/`JK_`→`CJ`) et reste en lecture seule. `CJ` et `PC` restent exclus de l'écran |
| `/referentiel/timeline` | `TimelineComponent` | Rythme global (onglet en dernier) : timelines de référence par archétype et durée (8/12/16 semaines). Grille serveur (colonnes archétype triable, semaines triable, séquence `F / T / S…` non triable ; tri par défaut `archetype,asc`), filtres Archétype / Semaines, menu d'actions Modifier / Supprimer (confirmation `app-confirm-dialog`), modale `timeline-form-dialog` (création : archétype, semaines, un type de semaine par semaine, changer le nombre de semaines réinitialise la séquence ; modification : séquence seule, archétype et semaines immuables). Pas de bouton Supprimer dans la modale. Doublon → toast d'erreur dédié (409) |
