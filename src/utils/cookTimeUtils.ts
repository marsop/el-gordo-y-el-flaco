import {
  DAYS_OF_WEEK,
  DayOfWeek,
  DayPlan,
  DinerCount,
  Meal,
  SpeedTag,
  WEEKDAYS,
  WEEKEND_DAYS,
  WeeklyPlan,
  getActiveDays,
  getDefaultDinerCount
} from '../types';
import { createLeftoverFromMeal } from '../data/defaultData';

export type CookTimeSort = 'default' | 'fastest' | 'slowest';

const SPEED_WEIGHT: Record<SpeedTag, number> = {
  Quick: 0,
  Standard: 1,
  'Slow Burn': 2
};

export function getTotalCookTime(meal: Pick<Meal, 'prepTime' | 'cookTime'>): number {
  return (Number(meal.prepTime) || 0) + (Number(meal.cookTime) || 0);
}

export function compareMealsByCookTimeAsc(a: Meal, b: Meal): number {
  const timeDiff = getTotalCookTime(a) - getTotalCookTime(b);
  if (timeDiff !== 0) return timeDiff;
  const speedA = a.speed ? SPEED_WEIGHT[a.speed] : 1;
  const speedB = b.speed ? SPEED_WEIGHT[b.speed] : 1;
  if (speedA !== speedB) return speedA - speedB;
  return a.title.localeCompare(b.title);
}

export function sortRecipesByCookTime(recipes: Meal[], sortOrder: CookTimeSort): Meal[] {
  if (sortOrder === 'default') return recipes;
  const copy = [...recipes];
  if (sortOrder === 'fastest') {
    return copy.sort(compareMealsByCookTimeAsc);
  }
  return copy.sort((a, b) => compareMealsByCookTimeAsc(b, a));
}

export interface OrganizeByCookTimeResult {
  days: Record<DayOfWeek, DayPlan>;
  movedMealsCount: number;
  weekdayAvgMins: number | null;
  weekendAvgMins: number | null;
}

/**
 * Reorganizes active plan days so faster meals land on weekdays (Mon-Fri)
 * and more time-consuming / Slow Burn meals are saved for weekends (Sat-Sun).
 * Preserves activeDays, each slot's dinerCount (0, 1, or 2), dual portioning,
 * and valid dinner -> next-day lunch batch/leftover chains.
 */
export function organizePlanByCookTime(
  plan: WeeklyPlan,
  catalog: Meal[]
): OrganizeByCookTimeResult {
  const activeDays = getActiveDays(plan);
  const activeSet = new Set(activeDays);
  const newDays: Record<DayOfWeek, DayPlan> = { ...plan.days };

  const getSlotDiners = (day: DayOfWeek, mealType: 'lunch' | 'dinner'): DinerCount =>
    plan.days[day]?.[mealType]?.dinerCount ?? getDefaultDinerCount(day, mealType);

  // 1. Detect intact active dinner -> next-day leftover lunch chains
  const chainedDinnerDays = new Set<DayOfWeek>();
  const chainedLunchDays = new Set<DayOfWeek>();

  activeDays.forEach((day) => {
    const dp = plan.days[day];
    if (!dp) return;
    const lunch = dp.lunch;
    const lunchDiners = getSlotDiners(day, 'lunch');
    if (lunch.isLeftover && lunch.sourceDay && activeSet.has(lunch.sourceDay) && lunchDiners > 0) {
      const sourceIdx = DAYS_OF_WEEK.indexOf(lunch.sourceDay);
      const dayIdx = DAYS_OF_WEEK.indexOf(day);
      if (dayIdx === sourceIdx + 1 && getSlotDiners(lunch.sourceDay, 'dinner') > 0) {
        chainedDinnerDays.add(lunch.sourceDay);
        chainedLunchDays.add(day);
      }
    }
  });

  // 2. Gather active cooked dinner slots and active cooked lunch slots (excluding 0-diner & leftover slots)
  // activeDays is already in canonical Monday -> Sunday order (weekdays first, weekends last).
  const activeDinnerSlots: { day: DayOfWeek; diners: DinerCount; meal: Meal }[] = [];
  const activeLunchSlots: { day: DayOfWeek; diners: DinerCount; meal: Meal }[] = [];

  activeDays.forEach((day) => {
    const dp = plan.days[day];
    if (!dp) return;

    const dinnerDiners = getSlotDiners(day, 'dinner');
    if (dinnerDiners > 0 && !dp.dinner.isLeftover) {
      activeDinnerSlots.push({ day, diners: dinnerDiners, meal: dp.dinner });
    }

    const lunchDiners = getSlotDiners(day, 'lunch');
    if (lunchDiners > 0 && !dp.lunch.isLeftover && !chainedLunchDays.has(day)) {
      activeLunchSlots.push({ day, diners: lunchDiners, meal: dp.lunch });
    }
  });

  let movedMealsCount = 0;

  // 3. Reassign cooked dinners sorted fastest -> slowest across Mon..Fri -> Sat..Sun
  const sortedDinners = activeDinnerSlots.map((s) => s.meal).sort(compareMealsByCookTimeAsc);
  activeDinnerSlots.forEach((slot, idx) => {
    const assigned = sortedDinners[idx];
    if (assigned.id !== slot.meal.id) movedMealsCount += 1;
    newDays[slot.day] = {
      ...newDays[slot.day],
      dinner: {
        ...assigned,
        mealType: 'dinner',
        dinerCount: slot.diners,
        isLeftover: false,
        isBatchCook: false,
        batchServings: slot.diners,
        sourceDay: undefined,
        sourceMealType: undefined,
        sourceMealTitle: undefined
      }
    };
  });

  // 4. Reassign cooked lunches sorted fastest -> slowest across Mon..Fri -> Sat..Sun
  const sortedLunches = activeLunchSlots.map((s) => s.meal).sort(compareMealsByCookTimeAsc);
  activeLunchSlots.forEach((slot, idx) => {
    const assigned = sortedLunches[idx];
    if (assigned.id !== slot.meal.id) movedMealsCount += 1;
    newDays[slot.day] = {
      ...newDays[slot.day],
      lunch: {
        ...assigned,
        mealType: 'lunch',
        dinerCount: slot.diners,
        isLeftover: false,
        isBatchCook: false,
        batchServings: slot.diners,
        sourceDay: undefined,
        sourceMealType: undefined,
        sourceMealTitle: undefined
      }
    };
  });

  // 5. Rebuild valid batch dinner -> next-day leftover lunch chains cleanly
  const quickFallbackLunches = catalog
    .filter((r) => r.mealType === 'lunch')
    .sort(compareMealsByCookTimeAsc);

  chainedDinnerDays.forEach((sourceDay) => {
    const sourceIdx = DAYS_OF_WEEK.indexOf(sourceDay);
    const nextDay = DAYS_OF_WEEK[sourceIdx + 1];
    if (!nextDay || !activeSet.has(nextDay)) return;

    const dinner = newDays[sourceDay].dinner;
    const dinnerDiners = getSlotDiners(sourceDay, 'dinner');
    const nextLunchDiners = getSlotDiners(nextDay, 'lunch');

    if (dinnerDiners > 0 && nextLunchDiners > 0 && dinner.leftoverSuitability !== 'cook_fresh_only') {
      newDays[sourceDay] = {
        ...newDays[sourceDay],
        dinner: {
          ...dinner,
          isBatchCook: true,
          batchServings: dinnerDiners * 2
        }
      };
      newDays[nextDay] = {
        ...newDays[nextDay],
        lunch: createLeftoverFromMeal(dinner, sourceDay, 'dinner', nextLunchDiners)
      };
    } else if (nextLunchDiners > 0) {
      // Source dinner cannot be batch-cooked; replace next day's leftover lunch with a quick fresh lunch
      const fallbackLunch =
        quickFallbackLunches.find((r) => r.id !== newDays[nextDay].dinner.id) ||
        quickFallbackLunches[0] ||
        catalog[0];

      if (fallbackLunch) {
        newDays[nextDay] = {
          ...newDays[nextDay],
          lunch: {
            ...fallbackLunch,
            mealType: 'lunch',
            dinerCount: nextLunchDiners,
            isLeftover: false,
            isBatchCook: false,
            batchServings: nextLunchDiners
          }
        };
      }
    }
  });

  // 6. Compute average cooked meal time on active weekdays vs. active weekends
  const computeAvg = (dayList: DayOfWeek[]): number | null => {
    let totalMins = 0;
    let count = 0;
    dayList.forEach((day) => {
      if (!activeSet.has(day)) return;
      const dp = newDays[day];
      if (!dp) return;
      (['lunch', 'dinner'] as const).forEach((mealType) => {
        const meal = dp[mealType];
        const diners = getSlotDiners(day, mealType);
        if (diners > 0 && !meal.isLeftover) {
          totalMins += getTotalCookTime(meal);
          count += 1;
        }
      });
    });
    return count > 0 ? Math.round(totalMins / count) : null;
  };

  return {
    days: newDays,
    movedMealsCount,
    weekdayAvgMins: computeAvg(WEEKDAYS),
    weekendAvgMins: computeAvg(WEEKEND_DAYS)
  };
}
