export type DayOfWeek = 
  | 'Monday' 
  | 'Tuesday' 
  | 'Wednesday' 
  | 'Thursday' 
  | 'Friday' 
  | 'Saturday' 
  | 'Sunday';

export const DAYS_OF_WEEK: DayOfWeek[] = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
];

export const WEEKDAYS: DayOfWeek[] = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
];

export const WEEKEND_DAYS: DayOfWeek[] = ['Saturday', 'Sunday'];

export function normalizeActiveDays(days?: DayOfWeek[]): DayOfWeek[] {
  if (!Array.isArray(days) || days.length === 0) {
    return [...DAYS_OF_WEEK];
  }
  const daySet = new Set(days);
  const valid = DAYS_OF_WEEK.filter((d) => daySet.has(d));
  return valid.length > 0 ? valid : [...DAYS_OF_WEEK];
}

export function getActiveDays(plan: Pick<WeeklyPlan, 'activeDays'>): DayOfWeek[] {
  return normalizeActiveDays(plan.activeDays);
}

export function formatActiveDaysLabel(activeDays: DayOfWeek[]): string {
  const normalized = normalizeActiveDays(activeDays);
  if (normalized.length === DAYS_OF_WEEK.length) return 'Mon — Sun';
  if (
    normalized.length === WEEKDAYS.length &&
    WEEKDAYS.every((d) => normalized.includes(d))
  ) {
    return 'Weekdays (Mon–Fri)';
  }
  if (
    normalized.length === WEEKEND_DAYS.length &&
    WEEKEND_DAYS.every((d) => normalized.includes(d))
  ) {
    return 'Weekend (Sat–Sun)';
  }
  if (normalized.length === 1) return normalized[0];
  return normalized.map((d) => d.slice(0, 3)).join(', ');
}

export type MealType = 'lunch' | 'dinner';

export type DinerCount = 0 | 1 | 2;

export function getDefaultDinerCount(day: DayOfWeek, mealType: MealType): DinerCount {
  if (mealType === 'dinner') return 2;
  if (day === 'Monday') return 0;
  if (day === 'Saturday' || day === 'Sunday') return 2;
  return 1; // Tuesday through Friday lunch
}

export type IngredientCategory = 
  | 'Produce' 
  | 'Dairy & Eggs' 
  | 'Meat & Seafood' 
  | 'Bakery' 
  | 'Pantry' 
  | 'Sauces & Condiments';

export interface Ingredient {
  id: string;
  name: string;
  amount: string;
  category: IngredientCategory;
  isExpiring?: boolean;
}

export interface MasterIngredient {
  id: string;
  name: string;
  category: IngredientCategory;
  defaultQuantity?: string;
  defaultDaysUntilExpiry?: number;
  usedInDishes?: string[];
}

export type LeftoverSuitability = 'excellent' | 'good' | 'cook_fresh_only';

export type MasterCategory = 
  | 'High Protein & High Fiber' 
  | 'Great Base' 
  | 'Moderately Balanced' 
  | 'Remastered Classics';

export type SpeedTag = 'Quick' | 'Standard' | 'Slow Burn';
export type SeasonTag = 'All Year' | 'Summer' | 'Winter';
export type ServingTemp = 'warm' | 'cold';

export type PlanPriorityFlag =
  | 'favorites'
  | 'batch_leftovers'
  | 'quick'
  | 'comfort'
  | 'expiring_pantry'
  | 'weekend_slow_burn'
  | 'warm'
  | 'cold';

export const ALL_PRIORITY_FLAGS: PlanPriorityFlag[] = [
  'favorites',
  'batch_leftovers',
  'quick',
  'comfort',
  'expiring_pantry',
  'weekend_slow_burn',
  'warm',
  'cold',
];

export function isValidPriorityFlag(value: unknown): value is PlanPriorityFlag {
  return typeof value === 'string' && ALL_PRIORITY_FLAGS.includes(value as PlanPriorityFlag);
}

export interface TagDefinition {
  id: string; // Normalized slug, e.g. 'high-protein'
  label: string; // Display label, e.g. 'High Protein'
  emoji: string; // Associated emoji, e.g. '🟢'
  bgClass: string; // 'bg-emerald-50'
  textClass: string; // 'text-emerald-950'
  borderClass: string; // 'border-emerald-300'
  badgeClass: string; // Pre-composed styling string
  category?: 'pillar' | 'dietary' | 'style' | 'leftover' | 'custom';
}

export interface Meal {
  id: string;
  title: string;
  mealType: MealType;
  prepTime: number; // in mins
  cookTime: number; // in mins
  servings: number; // base recipe servings, default 2 (El Gordo & El Flaco)
  dinerCount?: DinerCount; // scheduled headcount for this meal slot: 0 (skipped), 1 (solo), or 2 (both)
  tags: string[];
  ingredients: Ingredient[];
  notes: string;
  calorieEstimate?: number; // per serving
  gordoPortionNotes?: string;
  flacoPortionNotes?: string;
  usesExpiringItemIds?: string[];
  
  // Master Recipe Metadata
  category?: MasterCategory;
  speed?: SpeedTag;
  season?: SeasonTag;
  servingTemp?: ServingTemp;

  // Leftover & Low-Effort Batch Cooking
  leftoverSuitability?: LeftoverSuitability;
  isLeftover?: boolean;
  sourceDay?: DayOfWeek;
  sourceMealType?: MealType;
  sourceMealTitle?: string;
  isBatchCook?: boolean;
  batchServings?: number; // e.g. 4 (2 people x 2 meals)
  reheatInstructions?: string;
}

export interface DayPlan {
  day: DayOfWeek;
  dateLabel: string;
  lunch: Meal;
  dinner: Meal;
}

export interface WeeklyPlan {
  id: string;
  weekName: string;
  startDate: string;
  activeDays: DayOfWeek[];
  days: Record<DayOfWeek, DayPlan>;
}

export interface PantryItem {
  id: string;
  name: string;
  category: IngredientCategory;
  quantity: string;
  daysUntilExpiry: number; // e.g. 1 = tomorrow, 0 = today, negative = past
  addedDate?: string;
}

export interface PersonProfile {
  id: 'gordo' | 'flaco';
  name: string;
  nickname: string;
  appetitePreference: string;
  badgeColor: string;
}
