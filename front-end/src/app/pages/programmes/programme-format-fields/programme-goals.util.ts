/** Coefficients (en centièmes) des règles de calcul par défaut des objectifs squat / tirage. */
const BACK_SQUAT_COEF = 135;
const FRONT_SQUAT_COEF = 114;
const SNATCH_PULL_COEF = 120;
const CJ_PULL_COEF = 130;

/** Objectifs squat et tirage (kg entiers), `null` si leur source est absente ou invalide. */
export interface SquatPullGoals {
  readonly frontSquatGoal: number | null;
  readonly backSquatGoal: number | null;
  readonly snatchPullGoal: number | null;
  readonly cjPullGoal: number | null;
}

/** `round(valeur × coef / 100)`, `.5` arrondi vers le haut, en arithmétique entière (sans flottants). */
function scale(value: number, coefPercent: number): number {
  return Math.floor((value * coefPercent + 50) / 100);
}

function isValidGoal(value: number | null): value is number {
  return value !== null && Number.isFinite(value) && value >= 1;
}

/** Dérive un objectif depuis sa seule source ; `null` si la source est nulle, < 1 ou non finie. */
function derive(source: number | null, coefPercent: number): number | null {
  return isValidGoal(source) ? scale(Math.round(source), coefPercent) : null;
}

/**
 * Objectifs squat / tirage proposés à partir de l'arraché et de l'épaulé-jeté.
 * Chaque objectif dépend de sa seule source : tirage arraché ← arraché ;
 * flexions avant / nuque et tirage épaulé ← épaulé-jeté.
 */
export function defaultSquatPullGoals(snatchGoal: number | null, cjGoal: number | null): SquatPullGoals {
  return {
    frontSquatGoal: derive(cjGoal, FRONT_SQUAT_COEF),
    backSquatGoal: derive(cjGoal, BACK_SQUAT_COEF),
    snatchPullGoal: derive(snatchGoal, SNATCH_PULL_COEF),
    cjPullGoal: derive(cjGoal, CJ_PULL_COEF)
  };
}
