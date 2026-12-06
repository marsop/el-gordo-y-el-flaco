import {
  DAYS_OF_WEEK,
  DayOfWeek,
  DayPlan,
  DinerCount,
  Meal,
  MealType,
  PantryItem,
  PlanPriorityFlag,
  WEEKEND_DAYS,
  WeeklyPlan,
  getActiveDays,
  getDefaultDinerCount
} from '../types';
import { createLeftoverFromMeal } from '../data/defaultData';
import { getExpiringIngredientsForMeal } from './pantryMatcher';
import { getTotalCookTime } from './cookTimeUtils';
import { mealMatchesTag } from './tagRegistry';

const FAVORITE_RECIPE_IDS = new Set<string>([
  'dish-spanish-lentils-chorizo',
  'dish-baked-lasagna',
  'dish-fajitas-with-guacamole',
  'dish-red-lentil-mango-curry',
  'dish-kasspatzle-side-salad',
  'dish-burgers-oven-potato-wedges',
  'dish-oven-baked-salmon',
  'dish-shakshuka',
  'dish-vegetable-frittata',
  'dish-crunchy-cheese-veggie-wraps',
  'dish-protein-tomato-pasta',
  'dish-one-pan-udon',
  'dish-pesto-pasta-bowl',
  'dish-fried-rice'
]);

const PREFERRED_BATCH_DAYS = new Set<DayOfWeek>([
  'Monday',
  'Tuesday',
  'Thursday',
  'Saturday'
]);

export interface GeneratePlanOptions {
  plan: WeeklyPlan;
  recipes: Meal[];
  pantryItems: PantryItem[];
  priorities: PlanPriorityFlag[];
}

export interface GeneratePlanResult {
  days: Record<DayOfWeek, DayPlan>;
  reheatCount: number;
  expiringMatchedCount: number;
  appliedPriorities: PlanPriorityFlag[];
}

function isComfortMeal(meal: Meal): boolean {
  return (
    mealMatchesTag(meal, 'Comfort Food') ||
    mealMatchesTag(meal, 'Cozy Warm') ||
    mealMatchesTag(meal, 'Burger Night') ||
    mealMatchesTag(meal, 'Pizza Night') ||
    mealMatchesTag(meal, 'Alpine Classic')
  );
}

interface CandidateScoreContext {
  slotType: MealType;
  dayPositionIndex: number;
  isWeekend: boolean;
  willBatchDinner: boolean;
  prioritySet: Set<PlanPriorityFlag>;
  pantryItems: PantryItem[];
  coveredPantryIds: Set<string>;
}

function scoreCandidateMeal(meal: Meal, ctx: CandidateScoreContext): number {
  const {
    slotType,
    dayPositionIndex,
    isWeekend,
    willBatchDinner,
    prioritySet,
    pantryItems,
    coveredPantryIds
  } = ctx;

  let score = 0;

  // Base slot match preference (lunches prefer lunch recipes, dinners prefer dinner recipes)
  if (meal.mealType === slotType) {
    score += 18;
  }

  const totalTime = getTotalCookTime(meal);
  const servingTemp = meal.servingTemp ?? 'warm';

  // 1. Expiring Pantry priority (uses 7-day threshold from pantryMatcher.ts)
  if (prioritySet.has('expiring_pantry')) {
    const expiringMatches = getExpiringIngredientsForMeal(meal, pantryItems);
    if (expiringMatches.length > 0) {
      const earlyDayBoost =
        dayPositionIndex === 0 ? 1.4 : dayPositionIndex === 1 ? 1.2 : 1.0;

      for (const match of expiringMatches) {
        const key = match.pantryItemId || match.name.toLowerCase();
        const isUncovered = !coveredPantryIds.has(key);
        const soonestBonus =
          typeof match.daysUntilExpiry === 'number' && match.daysUntilExpiry <= 2 ? 10 : 0;
        score += (isUncovered ? 35 + soonestBonus : 8) * earlyDayBoost;
      }
    }
  }

  // 2. Quick <= 25m priority
  if (prioritySet.has('quick')) {
    if (totalTime <= 20 || meal.speed === 'Quick') {
      score += 32;
    } else if (totalTime <= 25) {
      score += 26;
    } else if (totalTime <= 30) {
      score += 10;
    } else if (totalTime >= 45 || meal.speed === 'Slow Burn') {
      score -= 22;
    }
  }

  // 3. Favorites priority
  if (prioritySet.has('favorites') && FAVORITE_RECIPE_IDS.has(meal.id)) {
    score += 28;
  }

  // 4. Comfort priority
  if (prioritySet.has('comfort')) {
    if (isComfortMeal(meal)) {
      score += 32;
    } else if (mealMatchesTag(meal, 'Classics') || mealMatchesTag(meal, '80s Diner')) {
      score += 14;
    }
  }

  // 5. Batch Leftovers priority
  if (prioritySet.has('batch_leftovers')) {
    if (willBatchDinner) {
      if (meal.leftoverSuitability === 'excellent') {
        score += 38;
      } else if (meal.leftoverSuitability === 'good') {
        score += 22;
      } else {
        score -= 60;
      }
    } else if (slotType === 'dinner') {
      if (meal.leftoverSuitability === 'excellent') {
        score += 16;
      } else if (meal.leftoverSuitability === 'good') {
        score += 8;
      }
    }
  }

  // 6. Quick Weekdays, Slow Weekends priority
  if (prioritySet.has('weekend_slow_burn')) {
    if (isWeekend) {
      if (meal.speed === 'Slow Burn' || totalTime >= 45) {
        score += 38;
      } else if (totalTime >= 34) {
        score += 18;
      } else if (totalTime <= 20) {
        score -= 14;
      }
    } else {
      if (totalTime <= 25 || meal.speed === 'Quick') {
        score += 30;
      } else if (totalTime <= 32) {
        score += 12;
      } else if (totalTime >= 45 || meal.speed === 'Slow Burn') {
        score -= 32;
      }
    }
  }

  // 7. Serving Temperature priorities (Warm / Cold)
  const wantsWarm = prioritySet.has('warm');
  const wantsCold = prioritySet.has('cold');
  if (wantsWarm && !wantsCold) {
    score += servingTemp === 'warm' ? 36 : -22;
  } else if (wantsCold && !wantsWarm) {
    score += servingTemp === 'cold' ? 45 : -25;
  }

  return score;
}

function pickBestMeal(
  recipes: Meal[],
  usedIds: Set<string>,
  ctx: CandidateScoreContext,
  disallowFreshOnly: boolean
): Meal {
  const unused = recipes.filter((r) => !usedIds.has(r.id));
  const basePool = unused.length > 0 ? unused : recipes;
  const eligible = disallowFreshOnly
    ? basePool.filter((r) => r.leftoverSuitability !== 'cook_fresh_only')
    : basePool;
  const pool = eligible.length > 0 ? eligible : basePool;

  let bestMeal = pool[0];
  let bestScore = Number.NEGATIVE_INFINITY;

  for (const candidate of pool) {
    const score = scoreCandidateMeal(candidate, ctx);
    if (score > bestScore) {
      bestScore = score;
      bestMeal = candidate;
    } else if (score === bestScore) {
      // Deterministic tie-breaker: prefer faster cook time on weekdays, slower on weekends, then title
      const timeDiff = ctx.isWeekend
        ? getTotalCookTime(candidate) - getTotalCookTime(bestMeal)
        : getTotalCookTime(bestMeal) - getTotalCookTime(candidate);
      if (timeDiff > 0 || (timeDiff === 0 && candidate.title.localeCompare(bestMeal.title) < 0)) {
        bestMeal = candidate;
      }
    }
  }

  return bestMeal;
}

/**
 * Composable multi-priority weekly meal plan generator.
 * Scores recipes simultaneously across all active PlanPriorityFlags while respecting
 * activeDays, per-slot dinerCounts (0, 1, 2), dual portioning, and valid batch/leftover chains.
 */
export function generatePrioritizedWeeklyPlan({
  plan,
  recipes,
  pantryItems,
  priorities
}: GeneratePlanOptions): GeneratePlanResult {
  const activeDays = getActiveDays(plan);
  const activeSet = new Set(activeDays);
  const prioritySet = new Set<PlanPriorityFlag>(priorities);
  const newDays: Record<DayOfWeek, DayPlan> = { ...plan.days };

  if (recipes.length === 0) {
    return {
      days: newDays,
      reheatCount: 0,
      expiringMatchedCount: 0,
      appliedPriorities: [...prioritySet]
    };
  }

  const getSlotDiners = (day: DayOfWeek, mealType: MealType): DinerCount =>
    plan.days[day]?.[mealType]?.dinerCount ?? getDefaultDinerCount(day, mealType);

  const usedIds = new Set<string>();
  const coveredPantryIds = new Set<string>();
  let reheatCount = 0;

  const markPantryCovered = (meal: Meal) => {
    const matches = getExpiringIngredientsForMeal(meal, pantryItems);
    for (const m of matches) {
      coveredPantryIds.add(m.pantryItemId || m.name.toLowerCase());
    }
  };

  activeDays.forEach((day, dayPositionIndex) => {
    const dayIdx = DAYS_OF_WEEK.indexOf(day);
    const prevDay = dayIdx > 0 ? DAYS_OF_WEEK[dayIdx - 1] : null;
    const nextDay = dayIdx < DAYS_OF_WEEK.length - 1 ? DAYS_OF_WEEK[dayIdx + 1] : null;
    const isWeekend = WEEKEND_DAYS.includes(day);

    const lunchDiners = getSlotDiners(day, 'lunch');
    const dinnerDiners = getSlotDiners(day, 'dinner');

    // 1. Lunch slot
    const prevBatchedDinner =
      prioritySet.has('batch_leftovers') &&
      prevDay !== null &&
      activeSet.has(prevDay) &&
      newDays[prevDay].dinner.isBatchCook
        ? newDays[prevDay].dinner
        : null;

    let lunchMeal: Meal;
    if (lunchDiners === 0) {
      // Keep skipped slot paused without consuming a recipe from the pool
      lunchMeal = {
        ...newDays[day].lunch,
        dinerCount: 0,
        isLeftover: false,
        isBatchCook: false,
        batchServings: 0
      };
    } else if (prevBatchedDinner && prevDay) {
      lunchMeal = createLeftoverFromMeal(prevBatchedDinner, prevDay, 'dinner', lunchDiners);
      reheatCount += 1;
    } else {
      const pickedLunch = pickBestMeal(
        recipes,
        usedIds,
        {
          slotType: 'lunch',
          dayPositionIndex,
          isWeekend,
          willBatchDinner: false,
          prioritySet,
          pantryItems,
          coveredPantryIds
        },
        false
      );
      usedIds.add(pickedLunch.id);
      markPantryCovered(pickedLunch);
      lunchMeal = {
        ...pickedLunch,
        mealType: 'lunch',
        dinerCount: lunchDiners,
        isLeftover: false,
        isBatchCook: false,
        batchServings: lunchDiners,
        sourceDay: undefined,
        sourceMealType: undefined,
        sourceMealTitle: undefined
      };
    }

    // 2. Dinner slot
    const nextIsActiveWithLunch =
      nextDay !== null && activeSet.has(nextDay) && getSlotDiners(nextDay, 'lunch') > 0;
    const shouldTryBatchDinner =
      prioritySet.has('batch_leftovers') &&
      dinnerDiners > 0 &&
      nextIsActiveWithLunch &&
      (PREFERRED_BATCH_DAYS.has(day) || !prevBatchedDinner);

    let dinnerMeal: Meal;
    if (dinnerDiners === 0) {
      dinnerMeal = {
        ...newDays[day].dinner,
        dinerCount: 0,
        isLeftover: false,
        isBatchCook: false,
        batchServings: 0
      };
    } else {
      const pickedDinner = pickBestMeal(
        recipes,
        usedIds,
        {
          slotType: 'dinner',
          dayPositionIndex,
          isWeekend,
          willBatchDinner: shouldTryBatchDinner,
          prioritySet,
          pantryItems,
          coveredPantryIds
        },
        shouldTryBatchDinner
      );
      usedIds.add(pickedDinner.id);
      markPantryCovered(pickedDinner);

      const actuallyBatch =
        shouldTryBatchDinner && pickedDinner.leftoverSuitability !== 'cook_fresh_only';

      dinnerMeal = {
        ...pickedDinner,
        mealType: 'dinner',
        dinerCount: dinnerDiners,
        isLeftover: false,
        isBatchCook: actuallyBatch,
        batchServings: actuallyBatch ? dinnerDiners * 2 : dinnerDiners,
        sourceDay: undefined,
        sourceMealType: undefined,
        sourceMealTitle: undefined
      };
    }

    newDays[day] = {
      ...newDays[day],
      lunch: lunchMeal,
      dinner: dinnerMeal
    };
  });

  return {
    days: newDays,
    reheatCount,
    expiringMatchedCount: coveredPantryIds.size,
    appliedPriorities: [...prioritySet]
  };
}
