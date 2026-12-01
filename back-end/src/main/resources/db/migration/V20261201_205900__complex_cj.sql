UPDATE ref_exercice_sets
SET weight = 75
WHERE ref_exercice_id IN (
    SELECT ref_exercice_id FROM ref_exercices WHERE exercice_name = '1 Épaulé Deb. Susp. H. + 1 Épaulé Deb. Susp. B. + 1 Épaulé Debout + 1 Jeté'
);

UPDATE ref_exercice_sets
SET weight = 80
WHERE ref_exercice_id IN (
    SELECT ref_exercice_id FROM ref_exercices WHERE exercice_name = '1 Épaulé Debout + 1 Épaulé Susp. B. + 1 Épaulé Susp. H. + 1 Jeté'
);

-- +5 points sur toutes les séries des exercices de tirage en surélevé
-- Valeur haute en premier pour éviter la double mise à jour en cascade

-- Tirage Arraché Surélevé — F/STR/séance 1 : 75 → 80, puis 70 → 75
UPDATE ref_exercice_sets
SET weight = 80
WHERE weight = 75
  AND ref_exercice_id IN (
    SELECT ref_exercice_id FROM ref_exercices
    WHERE exercice_name = 'Tirage Arraché Surélevé' AND week_type = 'F' AND goal = 'STR' AND training_order = 1
);

UPDATE ref_exercice_sets
SET weight = 75
WHERE weight = 70
  AND ref_exercice_id IN (
    SELECT ref_exercice_id FROM ref_exercices
    WHERE exercice_name = 'Tirage Arraché Surélevé' AND week_type = 'F' AND goal = 'STR' AND training_order = 1
);

-- Tirage Arraché Surélevé — S/STR/séance 1 : 85 → 90, puis 80 → 85
UPDATE ref_exercice_sets
SET weight = 90
WHERE weight = 85
  AND ref_exercice_id IN (
    SELECT ref_exercice_id FROM ref_exercices
    WHERE exercice_name = 'Tirage Arraché Surélevé' AND week_type = 'S' AND goal = 'STR' AND training_order = 1
);

UPDATE ref_exercice_sets
SET weight = 85
WHERE weight = 80
  AND ref_exercice_id IN (
    SELECT ref_exercice_id FROM ref_exercices
    WHERE exercice_name = 'Tirage Arraché Surélevé' AND week_type = 'S' AND goal = 'STR' AND training_order = 1
);

-- Tirage Arraché Surélevé — A/KEEP/séance 1 : 85 → 90, puis 80 → 85
UPDATE ref_exercice_sets
SET weight = 90
WHERE weight = 85
  AND ref_exercice_id IN (
    SELECT ref_exercice_id FROM ref_exercices
    WHERE exercice_name = 'Tirage Arraché Surélevé' AND week_type = 'A' AND goal = 'KEEP' AND training_order = 1
);

UPDATE ref_exercice_sets
SET weight = 85
WHERE weight = 80
  AND ref_exercice_id IN (
    SELECT ref_exercice_id FROM ref_exercices
    WHERE exercice_name = 'Tirage Arraché Surélevé' AND week_type = 'A' AND goal = 'KEEP' AND training_order = 1
);

-- Tirage Épaulé Surélevé — D/KEEP/séance 2 : 65 → 70, puis 60 → 65
UPDATE ref_exercice_sets
SET weight = 70
WHERE weight = 65
  AND ref_exercice_id IN (
    SELECT ref_exercice_id FROM ref_exercices
    WHERE exercice_name = 'Tirage Épaulé Surélevé' AND week_type = 'D' AND goal = 'KEEP' AND training_order = 2
);

UPDATE ref_exercice_sets
SET weight = 65
WHERE weight = 60
  AND ref_exercice_id IN (
    SELECT ref_exercice_id FROM ref_exercices
    WHERE exercice_name = 'Tirage Épaulé Surélevé' AND week_type = 'D' AND goal = 'KEEP' AND training_order = 2
);

-- Tirage Épaulé Surélevé — D/STR/séance 3 : 65 → 70, puis 60 → 65
UPDATE ref_exercice_sets
SET weight = 70
WHERE weight = 65
  AND ref_exercice_id IN (
    SELECT ref_exercice_id FROM ref_exercices
    WHERE exercice_name = 'Tirage Épaulé Surélevé' AND week_type = 'D' AND goal = 'STR' AND training_order = 3
);

UPDATE ref_exercice_sets
SET weight = 65
WHERE weight = 60
  AND ref_exercice_id IN (
    SELECT ref_exercice_id FROM ref_exercices
    WHERE exercice_name = 'Tirage Épaulé Surélevé' AND week_type = 'D' AND goal = 'STR' AND training_order = 3
);

-- Tirage Épaulé Surélevé — D/SPD/séance 2 : 65 → 70, puis 60 → 65
UPDATE ref_exercice_sets
SET weight = 70
WHERE weight = 65
  AND ref_exercice_id IN (
    SELECT ref_exercice_id FROM ref_exercices
    WHERE exercice_name = 'Tirage Épaulé Surélevé' AND week_type = 'D' AND goal = 'SPD' AND training_order = 2
);

UPDATE ref_exercice_sets
SET weight = 65
WHERE weight = 60
  AND ref_exercice_id IN (
    SELECT ref_exercice_id FROM ref_exercices
    WHERE exercice_name = 'Tirage Épaulé Surélevé' AND week_type = 'D' AND goal = 'SPD' AND training_order = 2
);