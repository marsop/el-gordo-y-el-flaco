import { WeeklyPlan, PantryItem, DinerCount, formatActiveDaysLabel, getActiveDays, getDefaultDinerCount, Meal, DayOfWeek } from '../types';
import { isIngredientExpiring } from './pantryMatcher';
import { formatScaledIngredientAmount, getAggregatedGroceryList, getMealServingMultiplier } from './groceryUtils';
import { getTagDefinition, normalizeTagList } from './tagRegistry';

function getDiners(meal: Meal, day: DayOfWeek): DinerCount {
  return meal.dinerCount ?? getDefaultDinerCount(day, meal.mealType);
}

/**
 * Escapes values for safe CSV format
 */
function escapeCSV(val: string | number | undefined): string {
  if (val === undefined || val === null) return '""';
  const str = String(val).replace(/"/g, '""');
  return `"${str}"`;
}

/**
 * Export the weekly plan as a clean RFC 4180 CSV file
 */
export function exportToCSV(plan: WeeklyPlan): void {
  const headers = [
    'Day',
    'Date',
    'Meal Type',
    'Dish Title',
    'Diners',
    'Cooking Strategy',
    'Leftover Suitability',
    'Servings',
    'Prep Time (mins)',
    'Cook Time (mins)',
    'Est Calories (per serving)',
    'Tags',
    'Ingredients',
    'Reheat Instructions',
    'Notes',
    'Gordo Portion Note',
    'Flaco Portion Note'
  ];

  const rows: string[] = [headers.join(',')];
  const activeDays = getActiveDays(plan);

  activeDays.forEach((day) => {
    const dayPlan = plan.days[day];
    if (!dayPlan) return;

    (['lunch', 'dinner'] as const).forEach((slot) => {
      const meal = dayPlan[slot];
      const diners = getDiners(meal, day);
      const isSkipped = diners === 0;
      const multiplier = getMealServingMultiplier({ ...meal, dinerCount: diners }, day);
      const effectiveServings = isSkipped ? 0 : !meal.isLeftover && meal.isBatchCook ? diners * 2 : diners;

      const cookingStrategy = isSkipped
        ? 'Skipped / No Cooking'
        : meal.isLeftover
        ? `Leftovers (from ${meal.sourceDay || 'previous'} ${meal.sourceMealType || 'dinner'})`
        : meal.isBatchCook
        ? 'Double Batch Cook'
        : 'Cook Fresh';

      const ings = isSkipped
        ? ''
        : meal.ingredients
            .map((i) => `${formatScaledIngredientAmount(i.amount, multiplier)} ${i.name}`)
            .join('; ');

      rows.push([
        escapeCSV(day),
        escapeCSV(dayPlan.dateLabel),
        escapeCSV(slot === 'lunch' ? 'Lunch' : 'Dinner'),
        escapeCSV(isSkipped ? `Skipped (Paused: ${meal.title})` : meal.title),
        escapeCSV(diners),
        escapeCSV(cookingStrategy),
        escapeCSV(isSkipped ? '' : meal.leftoverSuitability || ''),
        escapeCSV(effectiveServings),
        escapeCSV(isSkipped ? 0 : meal.prepTime),
        escapeCSV(isSkipped ? 0 : meal.cookTime),
        escapeCSV(isSkipped ? '' : meal.calorieEstimate || ''),
        escapeCSV(isSkipped ? '' : normalizeTagList(meal.tags).join(', ')),
        escapeCSV(ings),
        escapeCSV(isSkipped ? '' : meal.reheatInstructions || ''),
        escapeCSV(isSkipped ? '' : meal.notes),
        escapeCSV(isSkipped ? '' : meal.gordoPortionNotes || ''),
        escapeCSV(isSkipped ? '' : meal.flacoPortionNotes || '')
      ].join(','));
    });
  });

  const csvContent = '\uFEFF' + rows.join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', `el_gordo_y_el_flaco_${plan.weekName.replace(/\s+/g, '_').toLowerCase()}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Generate rich Markdown content for copying or downloading
 */
export function generateMarkdown(plan: WeeklyPlan, pantryItems?: PantryItem[]): string {
  const lines: string[] = [];
  const activeDays = getActiveDays(plan);

  // Count metrics across active days only
  let leftoverCount = 0;
  let activeMealCount = 0;
  let totalServings = 0;
  activeDays.forEach((d) => {
    const dp = plan.days[d];
    if (!dp) return;
    (['lunch', 'dinner'] as const).forEach((slot) => {
      const meal = dp[slot];
      const diners = getDiners(meal, d);
      if (diners > 0) {
        activeMealCount++;
        totalServings += diners;
        if (meal.isLeftover) leftoverCount++;
      }
    });
  });

  lines.push(`# 🍔🌮 EL GORDO & EL FLACO — WEEKLY MEAL PLAN`);
  lines.push(`**${plan.weekName}** | Days: ${formatActiveDaysLabel(activeDays)} (${activeDays.length} ${activeDays.length === 1 ? 'Day' : 'Days'}) | ${activeMealCount} Active Meals · ${totalServings} Total Servings`);
  lines.push(`*Efficiency Strategy: ${leftoverCount} Leftover Reheat Meals (Zero active cooking!)*\n`);

  lines.push(`## 🗓️ Weekly Schedule At A Glance\n`);
  lines.push(`| Day | Date | Lunch | Dinner |`);
  lines.push(`| :--- | :--- | :--- | :--- |`);

  activeDays.forEach((day) => {
    const dp = plan.days[day];
    if (dp) {
      const formatCell = (meal: Meal) => {
        const diners = getDiners(meal, day);
        if (diners === 0) return `⏭️ *Skipped (0 diners)*`;
        const prefix = meal.isLeftover ? '🔄 **[LEFTOVER]** ' : '';
        const dinerTag = ` **[${diners}p]**`;
        const batchSuffix = !meal.isLeftover && meal.isBatchCook ? ` *(🥘 2× Batch · ${diners * 2} serv)*` : '';
        return `${prefix}${meal.title}${dinerTag}${batchSuffix} *(${meal.prepTime + meal.cookTime}m)*`;
      };
      lines.push(
        `| **${day}** | ${dp.dateLabel} | ${formatCell(dp.lunch)} | ${formatCell(dp.dinner)} |`
      );
    }
  });

  lines.push(`\n---\n`);
  lines.push(`## 🍽️ Day-by-Day Meal Breakdown & Portions\n`);

  activeDays.forEach((day) => {
    const dp = plan.days[day];
    if (!dp) return;

    lines.push(`### ${day} (${dp.dateLabel})`);

    (['lunch', 'dinner'] as const).forEach((slot) => {
      const meal = dp[slot];
      const icon = slot === 'lunch' ? '☀️ Lunch' : '🌙 Dinner';
      const diners = getDiners(meal, day);

      if (diners === 0) {
        lines.push(`#### ${icon}: ⏭️ Skipped (0 Diners)`);
        lines.push(`> *No cooking scheduled (Dining out or skipped). Paused dish: ${meal.title}.*`);
        lines.push('');
        return;
      }

      const multiplier = getMealServingMultiplier({ ...meal, dinerCount: diners }, day);
      const isBatch = !meal.isLeftover && !!meal.isBatchCook;
      const cookedServings = isBatch ? diners * 2 : diners;
      const dinerLabel = diners === 1 ? '1 Diner (Solo)' : '2 Diners';

      const heading = meal.isLeftover
        ? `#### ${icon}: 🔄 [LEFTOVER REHEAT · ${dinerLabel}] ${meal.title}`
        : isBatch
        ? `#### ${icon}: 🥘 [DOUBLE BATCH · ${cookedServings} SERVINGS] ${meal.title}`
        : `#### ${icon}: [${dinerLabel}] ${meal.title}`;
      lines.push(heading);

      if (meal.isLeftover) {
        lines.push(`> **Zero Cooking:** Saved from ${meal.sourceDay || 'previous'} ${meal.sourceMealType || 'dinner'}. Reheat: ${meal.reheatInstructions || 'Microwave 2m covered.'}`);
      } else {
        lines.push(`- **Time:** ${meal.prepTime}m prep · ${meal.cookTime}m cook | **Est:** ~${meal.calorieEstimate || 550} kcal/serving`);
        if (meal.leftoverSuitability) {
          lines.push(`- **Keeping Quality:** ${meal.leftoverSuitability === 'excellent' ? 'Excellent (keeps 3-4 days)' : meal.leftoverSuitability === 'good' ? 'Good (keeps 2 days)' : 'Cook fresh only'}`);
        }
      }

      const tagsFormatted = normalizeTagList(meal.tags).map((t) => {
        const def = getTagDefinition(t);
        return `${def.emoji} ${def.label}`;
      }).join(' · ');
      lines.push(`- **Tags:** ${tagsFormatted}`);
      lines.push(`- **Ingredients (${isBatch ? `Double Batch for ${cookedServings} Servings` : `Serves ${diners}`}):**`);
      meal.ingredients.forEach((ing) => {
        const isExp = pantryItems ? isIngredientExpiring(ing, meal, pantryItems) : ing.isExpiring;
        const scaledAmt = formatScaledIngredientAmount(ing.amount, multiplier);
        lines.push(`  - [ ] ${scaledAmt} ${ing.name} ${isExp ? '*(Expiring soon)*' : ''}`);
      });
      if (meal.notes) {
        lines.push(`- **Diner Tip:** ${meal.notes}`);
      }
      if (diners === 2) {
        if (meal.gordoPortionNotes) {
          lines.push(`- **El Gordo Portion:** ${meal.gordoPortionNotes}`);
        }
        if (meal.flacoPortionNotes) {
          lines.push(`- **El Flaco Portion:** ${meal.flacoPortionNotes}`);
        }
      }
      lines.push('');
    });

    lines.push('---\n');
  });

  // Consolidated Grocery List
  lines.push(`## 🛒 Consolidated Grocery List\n`);
  const aggregatedGroceries = getAggregatedGroceryList(plan, { pantryItems });

  Object.entries(aggregatedGroceries).forEach(([cat, items]) => {
    if (items.length === 0) return;
    lines.push(`### ${cat}`);
    items.forEach((item) => {
      const qtyBadge = item.totalCount > 1 ? `${item.totalCount}× ` : '';
      const sourcesSummary = item.sources
        .map((s) => `${s.day.slice(0, 3)} ${s.mealType === 'lunch' ? 'Lunch' : 'Dinner'}${s.dinerCount === 1 ? ' (1p)' : ''}${s.isBatchCook ? ' (×2 batch)' : ''}`)
        .join(', ');
      const pantryNote = item.pantryStock ? ` *(In pantry: ${item.pantryStock.quantity})*` : '';
      lines.push(`- [ ] ${qtyBadge}**${item.name}** (${item.displayAmount}) — *${sourcesSummary}*${pantryNote}`);
    });
    lines.push('');
  });

  lines.push(`\n*Generated by El Gordo & El Flaco Meal Planner · 80s Diner Drive-Thru Edition*`);

  return lines.join('\n');
}

/**
 * Trigger download of Markdown file
 */
export function exportToMarkdown(plan: WeeklyPlan, pantryItems?: PantryItem[]): void {
  const content = generateMarkdown(plan, pantryItems);
  const blob = new Blob([content], { type: 'text/markdown;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', `el_gordo_y_el_flaco_${plan.weekName.replace(/\s+/g, '_').toLowerCase()}.md`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Trigger browser Print dialog for PDF saving or printing
 */
export function triggerPrintPlan(): void {
  window.print();
}
