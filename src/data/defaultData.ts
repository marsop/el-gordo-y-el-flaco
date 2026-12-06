import { DayOfWeek, DAYS_OF_WEEK, DinerCount, Meal, PantryItem, WeeklyPlan } from '../types';
import {
  ALL_RECIPES,
  RECIPE_CATALOG,
  USER_FAVORITE_RECIPES,
  DINER_ORIGINALS,
  getRecipeById
} from './recipes';
import { INITIAL_INGREDIENTS } from './defaultIngredients';

export { ALL_RECIPES, RECIPE_CATALOG, USER_FAVORITE_RECIPES, DINER_ORIGINALS, getRecipeById, INITIAL_INGREDIENTS };

export const INITIAL_PANTRY_ITEMS: PantryItem[] = [
  { id: 'p1', name: 'Baby Spinach (Organic)', category: 'Produce', quantity: '1 bag (200g)', daysUntilExpiry: 1 },
  { id: 'p2', name: 'Fresh Cilantro & Limes', category: 'Produce', quantity: '1 bunch + 3 limes', daysUntilExpiry: 2 },
  { id: 'p3', name: 'Ripe Hass Avocados', category: 'Produce', quantity: '2 avocados', daysUntilExpiry: 2 },
  { id: 'p4', name: 'Smoked Cheddar Cheese', category: 'Dairy & Eggs', quantity: '150g block', daysUntilExpiry: 3 },
  { id: 'p5', name: 'Greek Yogurt / Crema', category: 'Dairy & Eggs', quantity: '1 tub (300g)', daysUntilExpiry: 2 },
  { id: 'p6', name: 'Brioche Burger Buns', category: 'Bakery', quantity: '4 buns', daysUntilExpiry: 3 },
  { id: 'p7', name: 'Free-range Eggs', category: 'Dairy & Eggs', quantity: '6 eggs', daysUntilExpiry: 4 },
  { id: 'p8', name: 'Red Bell Peppers', category: 'Produce', quantity: '2 peppers', daysUntilExpiry: 4 },
  { id: 'p9', name: 'Ground Turkey / Lean Beef', category: 'Meat & Seafood', quantity: '500g', daysUntilExpiry: 2 },
  { id: 'p10', name: 'Flour Tortillas', category: 'Bakery', quantity: '8 pack', daysUntilExpiry: 5 },
  { id: 'p11', name: 'Black Beans & Corn', category: 'Pantry', quantity: '2 cans', daysUntilExpiry: 45 },
  { id: 'p12', name: 'Chipotle in Adobo', category: 'Sauces & Condiments', quantity: '1 small jar', daysUntilExpiry: 14 }
];

export function createLeftoverFromMeal(
  sourceMeal: Meal,
  sourceDay: DayOfWeek,
  sourceMealType: 'lunch' | 'dinner',
  dinerCount?: DinerCount
): Meal {
  return {
    ...sourceMeal,
    id: `leftover-${sourceMeal.id}-${Date.now()}`,
    mealType: 'lunch',
    dinerCount: dinerCount ?? sourceMeal.dinerCount ?? 2,
    title: `🔄 Leftover: ${sourceMeal.title.replace('for Two', '').replace('& Mixed Salad', '').trim()}`,
    prepTime: 3,
    cookTime: 0,
    isLeftover: true,
    isBatchCook: false,
    sourceDay,
    sourceMealType,
    sourceMealTitle: sourceMeal.title,
    notes: `Zero effort! Reheat from ${sourceDay} ${sourceMealType}. ${sourceMeal.reheatInstructions || 'Microwave 2 minutes covered.'}`,
    tags: ['Leftovers', 'Zero Cooking', 'Quick Reheat']
  };
}

// Find user favorite recipes helper
const getFav = (id: string) => getRecipeById(id) || ALL_RECIPES[0];

const monDinnerDish = getFav('dish-protein-tomato-pasta');
const tueDinnerDish = getFav('dish-one-pan-udon');
const thuDinnerDish = getFav('dish-fried-rice');
const satDinnerDish = getFav('dish-spanish-lentils-chorizo');

// Initial Weekly Plan: quick weeknights (Mon-Fri), Slow Burn feasts on weekends (Sat-Sun), with low-effort batching
export const INITIAL_WEEKLY_PLAN: WeeklyPlan = {
  id: 'week-1',
  weekName: 'Week of Monday, Oct 12',
  startDate: '2026-10-12',
  activeDays: [...DAYS_OF_WEEK],
  days: {
    Monday: {
      day: 'Monday',
      dateLabel: 'Oct 12',
      lunch: { ...getFav('dish-crunchy-cheese-veggie-wraps'), mealType: 'lunch', dinerCount: 0 }, // Skipped by default (0 diners)
      dinner: { 
        ...monDinnerDish, // Protein Tomato Pasta (20m Quick)
        mealType: 'dinner',
        dinerCount: 2,
        isBatchCook: true,
        batchServings: 4,
        notes: 'Quick 20m double batch of Protein Tomato Pasta! Saves Tuesday lunch with zero cooking.'
      }
    },
    Tuesday: {
      day: 'Tuesday',
      dateLabel: 'Oct 13',
      lunch: createLeftoverFromMeal(monDinnerDish, 'Monday', 'dinner', 1),
      dinner: { 
        ...tueDinnerDish, // One-Pan Udon (20m Quick)
        mealType: 'dinner',
        dinerCount: 2,
        isBatchCook: true,
        batchServings: 4,
        notes: 'Fast 20m One-Pan Udon double batch! Wednesday lunch is an effortless reheat.'
      }
    },
    Wednesday: {
      day: 'Wednesday',
      dateLabel: 'Oct 14',
      lunch: createLeftoverFromMeal(tueDinnerDish, 'Tuesday', 'dinner', 1),
      dinner: { ...getFav('dish-fajitas-with-guacamole'), mealType: 'dinner', dinerCount: 2 } // Fajitas with Guacamole (30m)
    },
    Thursday: {
      day: 'Thursday',
      dateLabel: 'Oct 15',
      lunch: { ...getFav('dish-pesto-pasta-bowl'), mealType: 'lunch', dinerCount: 1 }, // Quick 17m lunch (1 diner)
      dinner: { 
        ...thuDinnerDish, // Fried Rice (22m Quick)
        mealType: 'dinner',
        dinerCount: 2,
        isBatchCook: true,
        batchServings: 4,
        notes: 'Speedy 22m wok double batch of Fried Rice! Ready to reheat for Friday lunch.'
      }
    },
    Friday: {
      day: 'Friday',
      dateLabel: 'Oct 16',
      lunch: createLeftoverFromMeal(thuDinnerDish, 'Thursday', 'dinner', 1),
      dinner: { ...getFav('dish-oven-baked-salmon'), mealType: 'dinner', dinerCount: 2 } // Oven-Baked Salmon (34m)
    },
    Saturday: {
      day: 'Saturday',
      dateLabel: 'Oct 17',
      lunch: { ...getFav('dish-shakshuka'), mealType: 'lunch', dinerCount: 2 }, // Weekend brunch Shakshuka (30m)
      dinner: { 
        ...satDinnerDish, // Spanish Lentils with Chorizo (60m Slow Burn)
        mealType: 'dinner',
        dinerCount: 2,
        isBatchCook: true,
        batchServings: 4,
        notes: 'Weekend Slow Burn! Simmer a hearty double batch of Spanish Lentils for effortless Sunday lunch.'
      }
    },
    Sunday: {
      day: 'Sunday',
      dateLabel: 'Oct 18',
      lunch: createLeftoverFromMeal(satDinnerDish, 'Saturday', 'dinner', 2),
      dinner: { ...getFav('dish-baked-lasagna'), mealType: 'dinner', dinerCount: 2 } // Baked Lasagna (65m Slow Burn)
    }
  }
};

