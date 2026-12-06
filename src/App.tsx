import React, { useState, useEffect } from 'react';
import { Header } from './components/Header';
import { MarqueeBanner, PRIORITY_FLAG_OPTIONS } from './components/MarqueeBanner';
import { WeekView } from './components/WeekView';
import { PantryDrawer } from './components/PantryDrawer';
import { GroceryModal } from './components/GroceryModal';
import { MealModal } from './components/MealModal';
import { ExportModal } from './components/ExportModal';
import { RecipeCatalogModal } from './components/RecipeCatalogModal';
import { AllMealsModal } from './components/AllMealsModal';
import { 
  INITIAL_PANTRY_ITEMS, 
  INITIAL_WEEKLY_PLAN, 
  RECIPE_CATALOG, 
  INITIAL_INGREDIENTS,
  createLeftoverFromMeal
} from './data/defaultData';
import { DayOfWeek, DayPlan, Meal, MealType, DinerCount, formatActiveDaysLabel, getActiveDays, getDefaultDinerCount, isValidPriorityFlag, normalizeActiveDays, PantryItem, PlanPriorityFlag, WeeklyPlan, DAYS_OF_WEEK, MasterIngredient, ServingTemp } from './types';
import { getExpiringPantryItems } from './utils/pantryMatcher';
import { organizePlanByCookTime } from './utils/cookTimeUtils';
import { generatePrioritizedWeeklyPlan } from './utils/planGenerator';
import { normalizeMealTags, normalizeWeeklyPlan } from './utils/tagRegistry';
import { Check, Info, Sparkles, ChefHat } from 'lucide-react';

const PLAN_STORAGE_KEY = 'el_gordo_weekly_plan_v3';
const PANTRY_STORAGE_KEY = 'el_gordo_pantry_v3';
const RECIPES_STORAGE_KEY = 'el_gordo_recipes_v3';
const PRIORITIES_STORAGE_KEY = 'el_gordo_active_priorities';
const LEGACY_PRESET_STORAGE_KEY = 'el_gordo_active_preset';

function resolveServingTemp(meal: Meal): ServingTemp {
  if (meal.servingTemp === 'warm' || meal.servingTemp === 'cold') {
    return meal.servingTemp;
  }
  const byId = RECIPE_CATALOG.find(
    (r) => r.id === meal.id || meal.id.startsWith(`leftover-${r.id}-`)
  );
  if (byId?.servingTemp) return byId.servingTemp;

  const targetTitle = (meal.sourceMealTitle || meal.title || '').trim().toLowerCase();
  const byTitle = RECIPE_CATALOG.find(
    (r) => r.title.trim().toLowerCase() === targetTitle
  );
  if (byTitle?.servingTemp) return byTitle.servingTemp;

  return 'warm';
}

function hydrateMeal(meal: Meal): Meal {
  const normalized = normalizeMealTags(meal);
  return {
    ...normalized,
    servingTemp: resolveServingTemp(normalized)
  };
}

function detachOrphanedLeftover(meal: Meal, catalog: Meal[]): Meal {
  const baseRecipe =
    catalog.find((r) => meal.id.startsWith(`leftover-${r.id}-`)) ||
    (meal.sourceMealTitle
      ? catalog.find(
          (r) => r.title.trim().toLowerCase() === meal.sourceMealTitle!.trim().toLowerCase()
        )
      : undefined);

  if (baseRecipe) {
    return {
      ...baseRecipe,
      mealType: meal.mealType,
      dinerCount: meal.dinerCount,
      isLeftover: false,
      isBatchCook: false,
      batchServings: meal.dinerCount ?? baseRecipe.servings
    };
  }

  return {
    ...meal,
    title: meal.sourceMealTitle || meal.title.replace(/^🔄\s*Leftover:\s*/i, ''),
    isLeftover: false,
    sourceDay: undefined,
    sourceMealType: undefined,
    sourceMealTitle: undefined,
    isBatchCook: false
  };
}

function sanitizeLeftoversForActiveDays(
  days: Record<DayOfWeek, DayPlan>,
  activeDays: DayOfWeek[],
  catalog: Meal[]
): Record<DayOfWeek, DayPlan> {
  const activeSet = new Set(activeDays);
  const updatedDays = { ...days };

  // 1. Detach active-day leftover lunches whose sourceDay is now excluded
  activeDays.forEach((day) => {
    const dp = updatedDays[day];
    if (!dp) return;
    if (dp.lunch.isLeftover && dp.lunch.sourceDay && !activeSet.has(dp.lunch.sourceDay)) {
      updatedDays[day] = {
        ...dp,
        lunch: detachOrphanedLeftover(dp.lunch, catalog)
      };
    }
  });

  // 2. Revert active-day batch dinners that fed an excluded next day's leftover lunch
  //    and detach that excluded lunch so re-enabling the day later won't expose a broken link
  activeDays.forEach((day) => {
    const dp = updatedDays[day];
    if (!dp || !dp.dinner.isBatchCook) return;
    const dayIdx = DAYS_OF_WEEK.indexOf(day);
    const nextDay = dayIdx < DAYS_OF_WEEK.length - 1 ? DAYS_OF_WEEK[dayIdx + 1] : null;
    if (nextDay && !activeSet.has(nextDay)) {
      const nextDayPlan = updatedDays[nextDay];
      const nextLunch = nextDayPlan?.lunch;
      if (nextLunch?.isLeftover && nextLunch.sourceDay === day) {
        const diners = dp.dinner.dinerCount ?? getDefaultDinerCount(day, 'dinner');
        updatedDays[day] = {
          ...dp,
          dinner: {
            ...dp.dinner,
            isBatchCook: false,
            batchServings: diners
          }
        };
        updatedDays[nextDay] = {
          ...nextDayPlan,
          lunch: detachOrphanedLeftover(nextLunch, catalog)
        };
      }
    }
  });

  return updatedDays;
}

function hydrateWeeklyPlan(weeklyPlan: WeeklyPlan): WeeklyPlan {
  const normalized = normalizeWeeklyPlan(weeklyPlan);
  if (!normalized || !normalized.days) return normalized;
  const activeDays = normalizeActiveDays(normalized.activeDays);
  const days = { ...normalized.days };
  for (const day of Object.keys(days) as DayOfWeek[]) {
    const dp = days[day];
    if (dp) {
      days[day] = {
        ...dp,
        lunch: hydrateMeal(dp.lunch),
        dinner: hydrateMeal(dp.dinner)
      };
    }
  }
  return {
    ...normalized,
    activeDays,
    days: sanitizeLeftoversForActiveDays(days, activeDays, RECIPE_CATALOG)
  };
}

export default function App() {
  const [plan, setPlan] = useState<WeeklyPlan>(() => {
    try {
      const saved = localStorage.getItem(PLAN_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        const monDinner = parsed?.days?.Monday?.dinner;
        if (monDinner?.id && !monDinner.id.startsWith('fav-') && !monDinner.id.startsWith('rec-')) {
          return hydrateWeeklyPlan(parsed);
        }
      }
    } catch {}
    return hydrateWeeklyPlan(INITIAL_WEEKLY_PLAN);
  });

  const [pantryItems, setPantryItems] = useState<PantryItem[]>(() => {
    try {
      const saved = localStorage.getItem(PANTRY_STORAGE_KEY) || localStorage.getItem('el_gordo_pantry');
      if (saved) return JSON.parse(saved);
    } catch {}
    return INITIAL_PANTRY_ITEMS;
  });

  // Fixed dish-anchored canonical ingredients catalog (required for 1 or more diner recipes)
  const availableIngredients: MasterIngredient[] = INITIAL_INGREDIENTS;

  const [recipes, setRecipes] = useState<Meal[]>(() => {
    try {
      const saved = localStorage.getItem(RECIPES_STORAGE_KEY);
      if (saved) {
        const parsed: Meal[] = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0 && !parsed.some((r) => r.id.startsWith('fav-') || r.id.startsWith('rec-'))) {
          return parsed.map(hydrateMeal);
        }
      }
    } catch {}
    return RECIPE_CATALOG.map(hydrateMeal);
  });

  useEffect(() => {
    try {
      localStorage.removeItem('el_gordo_weekly_plan');
      localStorage.removeItem('el_gordo_recipes');
      localStorage.removeItem('el_gordo_ingredients_v3');
      localStorage.removeItem('el_gordo_ingredients_v4');
    } catch {}
  }, []);

  useEffect(() => {
    try { localStorage.setItem(PLAN_STORAGE_KEY, JSON.stringify(plan)); } catch {}
  }, [plan]);

  useEffect(() => {
    try { localStorage.setItem(PANTRY_STORAGE_KEY, JSON.stringify(pantryItems)); } catch {}
  }, [pantryItems]);

  useEffect(() => {
    try { localStorage.setItem(RECIPES_STORAGE_KEY, JSON.stringify(recipes)); } catch {}
  }, [recipes]);

  // Active multi-select priority flags (persisted with safe migration from legacy single preset)
  const [activePriorities, setActivePriorities] = useState<PlanPriorityFlag[]>(() => {
    try {
      const saved = localStorage.getItem(PRIORITIES_STORAGE_KEY);
      if (saved !== null) {
        const parsed: unknown = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          const seen = new Set<PlanPriorityFlag>();
          const valid: PlanPriorityFlag[] = [];
          for (const item of parsed) {
            if (isValidPriorityFlag(item) && !seen.has(item)) {
              seen.add(item);
              valid.push(item);
            }
          }
          return valid;
        }
      }
      const legacy = localStorage.getItem(LEGACY_PRESET_STORAGE_KEY);
      if (legacy && isValidPriorityFlag(legacy)) {
        return [legacy];
      }
    } catch {}
    return ['favorites'];
  });

  useEffect(() => {
    try {
      localStorage.setItem(PRIORITIES_STORAGE_KEY, JSON.stringify(activePriorities));
    } catch {}
  }, [activePriorities]);

  // Modal visibility states
  const [isExportOpen, setIsExportOpen] = useState(false);
  const [isPantryOpen, setIsPantryOpen] = useState(false);
  const [isGroceryOpen, setIsGroceryOpen] = useState(false);
  const [isAllMealsOpen, setIsAllMealsOpen] = useState(false);

  // Active Meal being edited
  const [editingTarget, setEditingTarget] = useState<{
    day: DayOfWeek;
    mealType: 'lunch' | 'dinner';
    meal: Meal;
  } | null>(null);

  // Active Meal being swapped
  const [swappingTarget, setSwappingTarget] = useState<{
    day: DayOfWeek;
    mealType: 'lunch' | 'dinner';
  } | null>(null);

  // Notification Toast state
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  // 1. Swap a single meal with selected recipe
  const handleSelectSwapRecipe = (recipe: Meal) => {
    if (!swappingTarget) return;
    const { day, mealType } = swappingTarget;

    setPlan((prev) => {
      const existingDiners = prev.days[day][mealType].dinerCount ?? getDefaultDinerCount(day, mealType);
      return {
        ...prev,
        days: {
          ...prev.days,
          [day]: {
            ...prev.days[day],
            [mealType]: {
              ...normalizeMealTags(recipe),
              mealType,
              isLeftover: false,
              dinerCount: existingDiners
            }
          }
        }
      };
    });

    setSwappingTarget(null);
    showToast(`Updated ${day} ${mealType} to "${recipe.title}"!`);
  };

  // 1b. Change diner headcount (0, 1, or 2) for a meal spot
  const handleChangeDiners = (day: DayOfWeek, mealType: MealType, count: DinerCount) => {
    setPlan((prev) => {
      const current = prev.days[day][mealType];
      const isBatchCook = count === 0 ? false : !!current.isBatchCook;
      return {
        ...prev,
        days: {
          ...prev.days,
          [day]: {
            ...prev.days[day],
            [mealType]: {
              ...current,
              dinerCount: count,
              isBatchCook,
              batchServings: isBatchCook ? count * 2 : count
            }
          }
        }
      };
    });

    const label =
      count === 0
        ? '0 diners (Skipped)'
        : count === 1
        ? '1 diner (Solo)'
        : '2 diners';
    showToast(`${day} ${mealType} set to ${label}.`);
  };

  // 1c. Reset active plan days back to default weekly diner counts
  const handleResetDefaultDiners = () => {
    setPlan((prev) => {
      const activeDays = getActiveDays(prev);
      const updatedDays = { ...prev.days };
      activeDays.forEach((day) => {
        const dp = updatedDays[day];
        if (!dp) return;
        const lunchDefault = getDefaultDinerCount(day, 'lunch');
        const dinnerDefault = getDefaultDinerCount(day, 'dinner');
        const lunchBatch = lunchDefault === 0 ? false : !!dp.lunch.isBatchCook;
        const dinnerBatch = dinnerDefault === 0 ? false : !!dp.dinner.isBatchCook;
        updatedDays[day] = {
          ...dp,
          lunch: {
            ...dp.lunch,
            dinerCount: lunchDefault,
            isBatchCook: lunchBatch,
            batchServings: lunchBatch ? lunchDefault * 2 : lunchDefault
          },
          dinner: {
            ...dp.dinner,
            dinerCount: dinnerDefault,
            isBatchCook: dinnerBatch,
            batchServings: dinnerBatch ? dinnerDefault * 2 : dinnerDefault
          }
        };
      });
      return { ...prev, days: updatedDays };
    });
    showToast('Reset diners to default across active plan days.');
  };

  // 1d. Update active days included in the plan (persisted to localStorage)
  const handleChangeActiveDays = (nextDays: DayOfWeek[]) => {
    const normalized = normalizeActiveDays(nextDays);
    setPlan((prev) => ({
      ...prev,
      activeDays: normalized,
      days: sanitizeLeftoversForActiveDays(prev.days, normalized, recipes)
    }));
    showToast(`Active plan days updated: ${formatActiveDaysLabel(normalized)}.`);
  };

  // 2. Save edited meal
  const handleSaveMeal = (updatedMeal: Meal) => {
    if (!editingTarget) return;
    const { day, mealType } = editingTarget;

    setPlan((prev) => {
      const existingDiners = prev.days[day][mealType].dinerCount ?? getDefaultDinerCount(day, mealType);
      return {
        ...prev,
        days: {
          ...prev.days,
          [day]: {
            ...prev.days[day],
            [mealType]: {
              ...normalizeMealTags(updatedMeal),
              dinerCount: updatedMeal.dinerCount ?? existingDiners
            }
          }
        }
      };
    });

    if (updatedMeal.servingTemp) {
      setRecipes((prev) =>
        prev.map((r) =>
          r.id === updatedMeal.id ? { ...r, servingTemp: updatedMeal.servingTemp } : r
        )
      );
    }

    setEditingTarget(null);
    showToast(`Saved recipe details for ${day} ${mealType}!`);
  };

  // 3. Toggle Batch Cooking on a meal
  const handleToggleBatch = (day: DayOfWeek, mealType: 'lunch' | 'dinner') => {
    const currentMeal = plan.days[day][mealType];
    const dinerCount = currentMeal.dinerCount ?? getDefaultDinerCount(day, mealType);
    if (dinerCount === 0) {
      showToast('Set at least 1 diner before batch cooking this meal.');
      return;
    }

    const willBeBatch = !currentMeal.isBatchCook;
    const cookedServings = willBeBatch ? dinerCount * 2 : dinerCount;

    const activeDays = getActiveDays(plan);
    const dayIndex = DAYS_OF_WEEK.indexOf(day);
    const nextDay = dayIndex < DAYS_OF_WEEK.length - 1 ? DAYS_OF_WEEK[dayIndex + 1] : null;
    const isNextDayActive = nextDay !== null && activeDays.includes(nextDay);
    const nextLunchDiners = isNextDayActive
      ? plan.days[nextDay].lunch.dinerCount ?? getDefaultDinerCount(nextDay, 'lunch')
      : 0;
    const willAutoFillNextLunch =
      mealType === 'dinner' && willBeBatch && isNextDayActive && nextLunchDiners > 0;

    setPlan((prev) => {
      const updatedDays = { ...prev.days };
      updatedDays[day] = {
        ...updatedDays[day],
        [mealType]: {
          ...currentMeal,
          dinerCount,
          isBatchCook: willBeBatch,
          batchServings: cookedServings
        }
      };

      // If dinner is made into a double batch and tomorrow is an active day with lunch diners, set tomorrow's lunch as leftovers
      if (willAutoFillNextLunch && nextDay) {
        updatedDays[nextDay] = {
          ...updatedDays[nextDay],
          lunch: createLeftoverFromMeal(currentMeal, day, 'dinner', nextLunchDiners)
        };
      }

      return { ...prev, days: updatedDays };
    });

    if (willAutoFillNextLunch && nextDay) {
      showToast(`Double batch set (${cookedServings} servings)! ${nextDay} lunch is now zero-effort leftovers.`);
    } else {
      showToast(
        willBeBatch
          ? `Set ${day} ${mealType} as double batch (${cookedServings} servings)!`
          : `Reverted to ${dinerCount} ${dinerCount === 1 ? 'serving' : 'servings'}.`
      );
    }
  };

  // 4. Set a lunch slot as leftover from the previous day's dinner
  const handleMakeLeftover = (day: DayOfWeek, mealType: 'lunch' | 'dinner') => {
    const activeDays = getActiveDays(plan);
    const dayIndex = DAYS_OF_WEEK.indexOf(day);
    if (dayIndex === 0) {
      showToast('Monday is the start of the week! Monday lunch is prepared fresh.');
      return;
    }

    const previousDay = DAYS_OF_WEEK[dayIndex - 1];
    if (!activeDays.includes(previousDay)) {
      showToast(`${previousDay} is not in your active plan days — include ${previousDay} first to chain leftovers.`);
      return;
    }
    const previousDinner = plan.days[previousDay].dinner;
    const prevDinnerDiners = previousDinner.dinerCount ?? getDefaultDinerCount(previousDay, 'dinner');
    if (prevDinnerDiners === 0) {
      showToast(`${previousDay} dinner is set to 0 diners. Add diners there first to make leftovers.`);
      return;
    }

    const currentLunchDiners = plan.days[day].lunch.dinerCount ?? getDefaultDinerCount(day, 'lunch');
    const targetLunchDiners: DinerCount = currentLunchDiners > 0 ? currentLunchDiners : 1;

    if (previousDinner.leftoverSuitability === 'cook_fresh_only') {
      showToast(`Warning: ${previousDinner.title} is best eaten fresh and does not preserve well.`);
    }

    const leftoverMeal = createLeftoverFromMeal(previousDinner, previousDay, 'dinner', targetLunchDiners);

    setPlan((prev) => {
      const updatedDays = { ...prev.days };
      // Also ensure previous dinner is marked as double batch
      updatedDays[previousDay] = {
        ...updatedDays[previousDay],
        dinner: {
          ...previousDinner,
          dinerCount: prevDinnerDiners,
          isBatchCook: true,
          batchServings: prevDinnerDiners * 2
        }
      };
      updatedDays[day] = {
        ...updatedDays[day],
        lunch: leftoverMeal
      };
      return { ...prev, days: updatedDays };
    });

    showToast(`${day} lunch set as leftovers from ${previousDay} dinner!`);
  };

  // 5. Composable Multi-Priority Weekly Plan Builder (active days only)
  const handleTogglePriority = (flag: PlanPriorityFlag) => {
    setActivePriorities((prev) =>
      prev.includes(flag) ? prev.filter((f) => f !== flag) : [...prev, flag]
    );
  };

  const handleClearPriorities = () => {
    setActivePriorities([]);
  };

  const handleApplyPriorities = (overrideFlags?: PlanPriorityFlag[]) => {
    const prioritiesToApply = overrideFlags ?? activePriorities;
    const activeDays = getActiveDays(plan);
    const result = generatePrioritizedWeeklyPlan({
      plan,
      recipes,
      pantryItems,
      priorities: prioritiesToApply
    });

    setPlan((prev) =>
      hydrateWeeklyPlan({
        ...prev,
        days: sanitizeLeftoversForActiveDays(result.days, activeDays, recipes)
      })
    );

    if (prioritiesToApply.length === 0) {
      showToast(
        `Generated a balanced lineup across ${activeDays.length} active ${activeDays.length === 1 ? 'day' : 'days'}!`
      );
      return;
    }

    const labels = prioritiesToApply
      .map((f) => PRIORITY_FLAG_OPTIONS.find((opt) => opt.id === f)?.shortLabel || f)
      .join(' + ');
    const extras: string[] = [];
    if (result.reheatCount > 0) {
      extras.push(`${result.reheatCount} leftover ${result.reheatCount === 1 ? 'reheat' : 'reheats'}`);
    }
    if (prioritiesToApply.includes('expiring_pantry') && result.expiringMatchedCount > 0) {
      extras.push(`${result.expiringMatchedCount} expiring pantry ${result.expiringMatchedCount === 1 ? 'item' : 'items'} matched`);
    }
    const suffix = extras.length > 0 ? ` (${extras.join(', ')})` : '';
    showToast(`Applied ${labels}${suffix}!`);
  };

  // 5b. Organize active plan days by cook time: faster meals on weekdays, slower meals on weekends
  const handleOrganizeByCookTime = () => {
    const activeDays = getActiveDays(plan);
    const { days: organizedDays, movedMealsCount, weekdayAvgMins, weekendAvgMins } =
      organizePlanByCookTime(plan, recipes);

    setPlan((prev) =>
      hydrateWeeklyPlan({
        ...prev,
        days: sanitizeLeftoversForActiveDays(organizedDays, activeDays, recipes)
      })
    );

    if (movedMealsCount === 0) {
      showToast('Already organized! Quickest meals are on weekdays & slowest on the weekend.');
    } else if (weekdayAvgMins !== null && weekendAvgMins !== null) {
      showToast(
        `Organized by cook time! Weekdays avg ${weekdayAvgMins}m · Weekends avg ${weekendAvgMins}m.`
      );
    } else {
      showToast(`Organized ${activeDays.length} active days by cook time (fastest earlier)!`);
    }
  };

  // 6. Shuffle a single day's lunch & dinner
  const handleShuffleDay = (day: DayOfWeek) => {
    const lunches = recipes.filter((r) => r.mealType === 'lunch');
    const dinners = recipes.filter((r) => r.mealType === 'dinner');

    const randomLunch = lunches[Math.floor(Math.random() * lunches.length)] || recipes[0];
    const randomDinner = dinners[Math.floor(Math.random() * dinners.length)] || recipes[1];

    setPlan((prev) => {
      const lunchDiners = prev.days[day].lunch.dinerCount ?? getDefaultDinerCount(day, 'lunch');
      const dinnerDiners = prev.days[day].dinner.dinerCount ?? getDefaultDinerCount(day, 'dinner');
      return hydrateWeeklyPlan({
        ...prev,
        days: {
          ...prev.days,
          [day]: {
            ...prev.days[day],
            lunch: { ...randomLunch, mealType: 'lunch', isLeftover: false, isBatchCook: false, dinerCount: lunchDiners },
            dinner: { ...randomDinner, mealType: 'dinner', isLeftover: false, isBatchCook: false, dinerCount: dinnerDiners }
          }
        }
      });
    });

    showToast(`Shuffled lunch & dinner for ${day}!`);
  };

  // 7. Shuffle active plan days
  const handleShuffleAll = () => {
    const activeDays = getActiveDays(plan);
    const lunches = recipes.filter((r) => r.mealType === 'lunch');
    const dinners = recipes.filter((r) => r.mealType === 'dinner');

    const newDays = { ...plan.days };
    activeDays.forEach((day, index) => {
      const lunchPick = lunches[(index * 2) % lunches.length] || recipes[0];
      const dinnerPick = dinners[(index * 2 + 1) % dinners.length] || recipes[1];
      const lunchDiners = newDays[day].lunch.dinerCount ?? getDefaultDinerCount(day, 'lunch');
      const dinnerDiners = newDays[day].dinner.dinerCount ?? getDefaultDinerCount(day, 'dinner');
      newDays[day] = {
        ...newDays[day],
        lunch: { ...lunchPick, mealType: 'lunch', isLeftover: false, isBatchCook: false, dinerCount: lunchDiners },
        dinner: { ...dinnerPick, mealType: 'dinner', isLeftover: false, isBatchCook: false, dinerCount: dinnerDiners }
      };
    });

    setPlan((prev) =>
      hydrateWeeklyPlan({
        ...prev,
        days: sanitizeLeftoversForActiveDays(newDays, activeDays, recipes)
      })
    );
    showToast(`Weekly diner lineup refreshed across ${activeDays.length} active ${activeDays.length === 1 ? 'day' : 'days'}!`);
  };

  // 8. Prioritize soon-to-expire ingredients (composes with all other active priority flags)
  const handlePrioritizeExpiring = () => {
    const nextPriorities: PlanPriorityFlag[] = activePriorities.includes('expiring_pantry')
      ? activePriorities
      : [...activePriorities, 'expiring_pantry'];
    setActivePriorities(nextPriorities);
    handleApplyPriorities(nextPriorities);
  };

  // 10. Add & delete pantry items
  const handleAddPantryItem = (item: Omit<PantryItem, 'id'>) => {
    const canonical = availableIngredients.find(
      (ing) => ing.name.toLowerCase() === item.name.trim().toLowerCase()
    );
    if (!canonical) return;

    const newItem: PantryItem = {
      id: `p-${Date.now()}`,
      name: canonical.name,
      category: canonical.category,
      quantity: canonical.defaultQuantity || '1 portion',
      daysUntilExpiry: item.daysUntilExpiry
    };
    setPantryItems((prev) => [newItem, ...prev]);
    showToast(`Added "${newItem.name}" to expiry tracker!`);
  };

  const handleDeletePantryItem = (id: string) => {
    setPantryItems((prev) => prev.filter((p) => p.id !== id));
    showToast('Removed item from pantry.');
  };

  const handleUpdatePantryItem = (id: string, updates: Pick<PantryItem, 'daysUntilExpiry'>) => {
    setPantryItems((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, daysUntilExpiry: updates.daysUntilExpiry } : item
      )
    );
  };

  const urgentPantryCount = getExpiringPantryItems(pantryItems).length;

  return (
    <div className="min-h-screen flex flex-col bg-amber-50/40 text-zinc-900 font-['Plus_Jakarta_Sans']">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-5 right-5 z-50 bg-zinc-950 text-amber-300 border-2 border-red-500 px-4 py-2.5 rounded-lg shadow-xl text-xs font-['Oswald'] uppercase tracking-wider flex items-center gap-2 animate-in fade-in slide-in-from-bottom-2 duration-200">
          <Check className="w-4 h-4 text-emerald-400" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* 3-Zone Top Navigation Bar */}
      <Header
        onOpenExport={() => setIsExportOpen(true)}
        onOpenPantry={() => setIsPantryOpen(true)}
        onOpenGrocery={() => setIsGroceryOpen(true)}
        onOpenAllMeals={() => setIsAllMealsOpen(true)}
        expiringCount={urgentPantryCount}
      />

      {/* Main Drive-thru Diner Hero Marquee */}
      <main className="flex-1">
        <MarqueeBanner
          plan={plan}
          pantryItems={pantryItems}
          activePriorities={activePriorities}
          onTogglePriority={handleTogglePriority}
          onClearPriorities={handleClearPriorities}
          onApplyPriorities={() => handleApplyPriorities()}
          onShuffleAll={handleShuffleAll}
          onOrganizeByCookTime={handleOrganizeByCookTime}
        />

        {/* Monday to Sunday Schedule View */}
        <WeekView
          plan={plan}
          pantryItems={pantryItems}
          onSwapMeal={(day, type) => setSwappingTarget({ day, mealType: type })}
          onEditMeal={(day, type) =>
            setEditingTarget({
              day,
              mealType: type,
              meal: plan.days[day][type]
            })
          }
          onShuffleDay={handleShuffleDay}
          onToggleBatch={handleToggleBatch}
          onMakeLeftover={handleMakeLeftover}
          onChangeDiners={handleChangeDiners}
          onResetDefaultDiners={handleResetDefaultDiners}
          onChangeActiveDays={handleChangeActiveDays}
          onOrganizeByCookTime={handleOrganizeByCookTime}
        />
      </main>

      {/* 80s Diner Footer */}
      <footer className="mt-auto bg-zinc-950 text-zinc-400 border-t-2 border-red-600 no-print">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs font-mono">
          <div className="flex items-center gap-2 text-zinc-300">
            <span className="w-2 h-2 bg-red-600 rounded-full"></span>
            <span className="font-['Oswald'] text-sm uppercase tracking-wider font-bold text-white">
              EL GORDO <span className="text-amber-400">&</span> EL FLACO
            </span>
            <span>— 80s Fast Food Kitchen Dispatch · Cook Once, Eat Twice</span>
          </div>

          <div className="text-zinc-400">
            <span>Made with ♥️ by </span>
            <a
              href="https://albertogregorio.com"
              target="_blank"
              rel="noopener noreferrer"
              className="text-amber-400 hover:text-amber-300 underline underline-offset-2 transition-colors font-medium"
            >
              Alberto Gregorio
            </a>
          </div>
        </div>
      </footer>

      {/* Modals & Slide-overs */}
      <ExportModal
        isOpen={isExportOpen}
        onClose={() => setIsExportOpen(false)}
        plan={plan}
        pantryItems={pantryItems}
      />

      <PantryDrawer
        isOpen={isPantryOpen}
        onClose={() => setIsPantryOpen(false)}
        pantryItems={pantryItems}
        availableIngredients={availableIngredients}
        onAddPantryItem={handleAddPantryItem}
        onDeletePantryItem={handleDeletePantryItem}
        onUpdatePantryItem={handleUpdatePantryItem}
        onPrioritizeExpiring={handlePrioritizeExpiring}
        plan={plan}
      />

      <GroceryModal
        isOpen={isGroceryOpen}
        onClose={() => setIsGroceryOpen(false)}
        plan={plan}
        pantryItems={pantryItems}
      />

      {editingTarget && (
        <MealModal
          isOpen={!!editingTarget}
          onClose={() => setEditingTarget(null)}
          meal={editingTarget.meal}
          dayName={editingTarget.day}
          onSave={handleSaveMeal}
        />
      )}

      {swappingTarget && (
        <RecipeCatalogModal
          isOpen={!!swappingTarget}
          onClose={() => setSwappingTarget(null)}
          recipes={recipes}
          day={swappingTarget.day}
          mealType={swappingTarget.mealType}
          pantryItems={pantryItems}
          onSelectRecipe={handleSelectSwapRecipe}
        />
      )}

      <AllMealsModal
        isOpen={isAllMealsOpen}
        onClose={() => setIsAllMealsOpen(false)}
        recipes={recipes}
        plan={plan}
        onScheduleMeal={(meal, day, mealType) => {
          setPlan((prev) => {
            const currentActive = getActiveDays(prev);
            const nextActive = currentActive.includes(day)
              ? currentActive
              : normalizeActiveDays([...currentActive, day]);
            const currentDiners = prev.days[day][mealType].dinerCount ?? getDefaultDinerCount(day, mealType);
            const targetDiners: DinerCount = currentDiners === 0 ? (mealType === 'dinner' ? 2 : 1) : currentDiners;
            const nextDays: Record<DayOfWeek, DayPlan> = {
              ...prev.days,
              [day]: {
                ...prev.days[day],
                [mealType]: {
                  ...normalizeMealTags(meal),
                  mealType,
                  isLeftover: false,
                  dinerCount: targetDiners
                }
              }
            };
            return {
              ...prev,
              activeDays: nextActive,
              days: sanitizeLeftoversForActiveDays(nextDays, nextActive, recipes)
            };
          });
          setIsAllMealsOpen(false);
          showToast(`Scheduled "${meal.title}" into ${day} ${mealType}!`);
        }}
        onEditMeal={(meal) => {
          setIsAllMealsOpen(false);
          setEditingTarget({
            day: 'Monday',
            mealType: meal.mealType,
            meal
          });
        }}
      />
    </div>
  );
}
