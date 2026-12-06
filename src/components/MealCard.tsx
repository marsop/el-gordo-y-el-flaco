import React, { useState } from 'react';
import { 
  Clock, 
  Flame, 
  Shuffle, 
  Edit3, 
  ChevronDown, 
  ChevronUp, 
  AlertCircle, 
  RotateCcw,
  Layers,
  Users,
  UtensilsCrossed
} from 'lucide-react';
import { DinerCount, Meal, PantryItem } from '../types';
import { getExpiringIngredientsForMeal, isIngredientExpiring } from '../utils/pantryMatcher';
import { TagBadge } from './TagBadge';
import { normalizeTagList } from '../utils/tagRegistry';
import { formatScaledIngredientAmount, getMealServingMultiplier } from '../utils/groceryUtils';

interface MealCardProps {
  meal: Meal;
  dayName: string;
  pantryItems: PantryItem[];
  onSwap: () => void;
  onEdit: () => void;
  onToggleBatch?: () => void;
  onMakeLeftover?: () => void;
  onChangeDiners?: (count: DinerCount) => void;
}

const DINER_OPTIONS: { value: DinerCount; label: string; title: string }[] = [
  { value: 0, label: '0', title: '0 people (Skip / Dining out)' },
  { value: 1, label: '1', title: '1 person (Solo meal)' },
  { value: 2, label: '2', title: '2 people (El Gordo & El Flaco)' }
];

export const MealCard: React.FC<MealCardProps> = ({
  meal,
  dayName,
  pantryItems,
  onSwap,
  onEdit,
  onToggleBatch,
  onMakeLeftover,
  onChangeDiners
}) => {
  const [isExpanded, setIsExpanded] = useState(false);

  const dinerCount: DinerCount = meal.dinerCount ?? 2;
  const isSkipped = dinerCount === 0;
  const isSolo = dinerCount === 1;

  // Dynamically recalculate which pantry items this meal uses that are expiring soon based on current pantry list
  const expiringIngredients = getExpiringIngredientsForMeal(meal, pantryItems);
  const totalTime = meal.prepTime + meal.cookTime;
  const isLunch = meal.mealType === 'lunch';
  const isLeftover = !!meal.isLeftover;
  const isBatch = !!meal.isBatchCook && !isSkipped && !isLeftover;
  const servingMultiplier = getMealServingMultiplier(meal);
  const cookedServings = isBatch ? dinerCount * 2 : dinerCount;

  const renderDinerToggle = () => {
    if (!onChangeDiners) return null;
    return (
      <div
        className="flex items-center gap-1 bg-white/85 border border-zinc-300/90 rounded-md p-0.5 shadow-2xs shrink-0"
        role="group"
        aria-label={`${dayName} ${meal.mealType} diner count`}
      >
        <Users className="w-3 h-3 text-zinc-500 ml-1 mr-0.5 shrink-0" aria-hidden="true" />
        {DINER_OPTIONS.map((opt) => {
          const isActive = dinerCount === opt.value;
          const activeClass =
            opt.value === 0
              ? 'bg-zinc-700 text-white font-black shadow-2xs'
              : opt.value === 1
              ? 'bg-amber-500 text-zinc-950 font-black shadow-2xs'
              : 'bg-red-600 text-white font-black shadow-2xs';

          return (
            <button
              key={opt.value}
              type="button"
              onClick={() => onChangeDiners(opt.value)}
              title={opt.title}
              aria-pressed={isActive}
              className={`min-w-[20px] h-5 px-1.5 rounded text-[11px] font-mono leading-none transition-colors cursor-pointer ${
                isActive
                  ? activeClass
                  : 'text-zinc-600 hover:bg-zinc-200/80 hover:text-zinc-950 font-semibold'
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>
    );
  };

  if (isSkipped) {
    return (
      <article className="relative flex flex-col justify-between rounded-lg border-2 border-dashed border-zinc-300 bg-zinc-50/90 hover:border-zinc-400 transition-all duration-200 overflow-hidden">
        {/* Top Header Strip */}
        <div className="px-3 py-1.5 flex items-center justify-between gap-2 border-b border-zinc-200 bg-zinc-200/60 text-zinc-600 text-xs font-['Oswald'] uppercase tracking-wider">
          <div className="flex items-center gap-1.5 font-bold min-w-0">
            <span className="w-2 h-2 rounded-full bg-zinc-400 shrink-0"></span>
            <span className="truncate">{isLunch ? 'Lunch · Off' : 'Dinner · Off'}</span>
          </div>
          {renderDinerToggle()}
        </div>

        {/* Compact Skipped Ticket Body */}
        <div className="px-3.5 py-3 flex items-start gap-2.5 text-xs">
          <div className="w-7 h-7 rounded-md bg-zinc-200/80 border border-zinc-300 flex items-center justify-center text-zinc-500 shrink-0 mt-0.5">
            <UtensilsCrossed className="w-3.5 h-3.5" />
          </div>
          <div className="min-w-0 flex-1 space-y-0.5">
            <p className="font-bold text-zinc-700 font-['Oswald'] uppercase tracking-wide text-[12px]">
              No Cooking · Dining Out / Skipped
            </p>
            <p className="text-[11px] text-zinc-500 truncate" title={`Paused dish: ${meal.title}`}>
              Paused: <span className="italic">{meal.title}</span>
            </p>
            <p className="text-[10px] font-mono text-zinc-400">
              Excluded from groceries · Select 1 or 2 to restore
            </p>
          </div>
        </div>
      </article>
    );
  }

  return (
    <article 
      className={`relative flex flex-col justify-between rounded-lg border-2 transition-all duration-200 bg-white overflow-hidden ${
        isLeftover
          ? 'border-teal-500 shadow-sm bg-teal-50/20'
          : isBatch
          ? isLunch
            ? 'border-amber-600 hover:border-amber-700 shadow-sm bg-amber-50/20'
            : 'border-red-800 hover:border-red-900 shadow-sm bg-red-50/20'
          : isLunch 
          ? 'border-amber-400 hover:border-amber-500 shadow-sm' 
          : 'border-red-600 hover:border-red-700 shadow-sm'
      }`}
    >
      {/* Top Header Strip */}
      <div 
        className={`px-3 py-1.5 flex items-center justify-between gap-2 border-b text-xs font-['Oswald'] uppercase tracking-wider ${
          isLeftover
            ? 'bg-teal-100 border-teal-300 text-teal-950 font-bold'
            : isBatch
            ? isLunch
              ? 'bg-amber-200 border-amber-400 text-amber-950 font-bold'
              : 'bg-red-200 border-red-300 text-red-950 font-bold'
            : isLunch 
            ? 'bg-amber-100/70 border-amber-300 text-amber-900' 
            : 'bg-red-50 border-red-200 text-red-900'
        }`}
      >
        <div className="flex items-center gap-1.5 font-bold min-w-0">
          {isLeftover ? (
            <span className="flex items-center gap-1 text-teal-800 truncate">
              <RotateCcw className="w-3.5 h-3.5 text-teal-600 shrink-0" />
              <span className="truncate">Leftover</span>
            </span>
          ) : isBatch ? (
            <span className={`flex items-center gap-1.5 truncate ${isLunch ? 'text-amber-950' : 'text-red-950'}`}>
              <Layers className={`w-3.5 h-3.5 shrink-0 ${isLunch ? 'text-amber-800' : 'text-red-800'}`} />
              <span className="truncate">{isLunch ? 'Lunch 2×' : 'Dinner 2×'}</span>
            </span>
          ) : (
            <span className="flex items-center gap-1.5 truncate">
              <span className="w-2 h-2 rounded-full bg-current shrink-0"></span>
              <span className="truncate">{isLunch ? 'Lunch' : 'Dinner'}</span>
            </span>
          )}
        </div>

        {renderDinerToggle()}
      </div>

      {/* Main Content Area */}
      <div className="p-3.5 flex-1 flex flex-col justify-between space-y-2.5">
        <div>
          {/* Dish Title */}
          <h4 className={`text-base font-bold text-zinc-900 leading-snug font-['Plus_Jakarta_Sans'] transition-colors ${
            isLeftover
              ? 'hover:text-teal-700'
              : isBatch
              ? isLunch
                ? 'hover:text-amber-800'
                : 'hover:text-red-900'
              : isLunch
              ? 'hover:text-amber-700'
              : 'hover:text-red-700'
          }`}>
            {meal.title}
          </h4>

          {/* Compact Time, Calories & Diner Count Metadata Row */}
          <div className="mt-1.5 flex items-center flex-wrap gap-x-2 gap-y-1 font-mono text-[11px] text-zinc-500">
            <span className="flex items-center gap-1">
              <Clock className="w-3 h-3" />
              <span>{isLeftover ? `${meal.prepTime}m reheat` : `${totalTime}m`}</span>
            </span>
            {meal.calorieEstimate && (
              <>
                <span aria-hidden="true" className="opacity-40">·</span>
                <span className="flex items-center gap-0.5">
                  <Flame className={`w-3 h-3 ${
                    isLeftover 
                      ? 'text-teal-700' 
                      : isBatch 
                      ? (isLunch ? 'text-amber-800' : 'text-red-700') 
                      : (isLunch ? 'text-amber-600' : 'text-red-600')
                  }`} />
                  <span>{meal.calorieEstimate} kcal</span>
                </span>
              </>
            )}
            <span aria-hidden="true" className="opacity-40">·</span>
            <span className={`px-1.5 py-0.2 rounded font-bold text-[10px] uppercase tracking-tight ${
              isSolo
                ? 'bg-amber-100 text-amber-900 border border-amber-300'
                : 'bg-zinc-100 text-zinc-700 border border-zinc-200'
            }`}>
              {isSolo ? '1 Person (Solo)' : '2 People'}
            </span>
          </div>

          {/* Unified Tags */}
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            {normalizeTagList(meal.tags).map((tag) => (
              <TagBadge key={tag} tag={tag} size="xs" />
            ))}
          </div>

          {/* Leftover Suitability metadata */}
          {meal.leftoverSuitability && !isLeftover && (
            <div className="mt-1.5 text-[11px] font-mono">
              <span className={
                meal.leftoverSuitability === 'excellent' 
                  ? 'text-teal-700 font-semibold' 
                  : meal.leftoverSuitability === 'good' 
                  ? 'text-zinc-600' 
                  : 'text-amber-700'
              }>
                {meal.leftoverSuitability === 'excellent' 
                  ? '★ Keeps 3-4 days' 
                  : meal.leftoverSuitability === 'good' 
                  ? '✓ Keeps 2 days' 
                  : '⚠️ Best cooked fresh'}
              </span>
            </div>
          )}

          {/* Expiring Ingredients Alert Banner (if any) */}
          {expiringIngredients.length > 0 && !isLeftover && (
            <div className="mt-2.5 p-2 rounded bg-amber-50 border border-amber-300 text-amber-900 text-xs flex items-start gap-1.5">
              <AlertCircle className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
              <div className="leading-tight">
                <span className="font-semibold">Uses expiring stock: </span>
                <span>{expiringIngredients.map((i) => i.name).join(', ')}</span>
              </div>
            </div>
          )}
        </div>

        {/* Expandable Ingredients & Notes */}
        {isExpanded && (
          <div className="pt-2 border-t border-zinc-200 space-y-2 text-xs">
            <div>
              <span className="font-bold text-zinc-800 uppercase tracking-wider font-['Oswald'] block mb-1">
                {isBatch
                  ? `Ingredients (Double Batch · ${cookedServings} Servings):`
                  : isSolo
                  ? 'Ingredients (Scaled for 1 Person):'
                  : 'Ingredients (Portioned for 2):'}
              </span>
              <ul className="space-y-1 text-zinc-600">
                {meal.ingredients.map((ing) => {
                  const isExpiring = isIngredientExpiring(ing, meal, pantryItems);
                  const scaledAmount = formatScaledIngredientAmount(ing.amount, servingMultiplier);
                  return (
                    <li key={ing.id} className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5 min-w-0">
                        <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${isExpiring ? 'bg-amber-500' : 'bg-zinc-400'}`}></span>
                        <span className={`truncate ${isExpiring ? 'font-semibold text-amber-950' : ''}`}>{ing.name}</span>
                        {isExpiring && (
                          <span className="text-[10px] font-semibold text-amber-800 bg-amber-100 border border-amber-300 px-1.5 py-0.2 rounded font-mono shrink-0">
                            Expiring
                          </span>
                        )}
                      </span>
                      <span className="font-mono text-zinc-500 shrink-0">
                        {scaledAmount}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>

            {meal.notes && (
              <div className="pt-2 border-t border-zinc-100 text-zinc-600 italic">
                <span className="font-bold not-italic text-zinc-700">Diner Prep Tip: </span>
                {meal.notes}
              </div>
            )}

            {meal.reheatInstructions && (
              <div className="pt-1 text-teal-800">
                <span className="font-bold text-teal-900">Reheat Guide: </span>
                {meal.reheatInstructions}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Card Action Footer */}
      <div className="border-t border-zinc-200 text-xs font-['Oswald']">
        {/* Top Tier: Ingredients / Details Disclosure */}
        <div className="px-3.5 py-1.5 bg-zinc-50/90 flex items-center justify-between border-b border-zinc-200/70">
          <button
            onClick={() => setIsExpanded(!isExpanded)}
            className="flex items-center gap-1.5 text-zinc-600 hover:text-zinc-950 transition-colors uppercase tracking-wider cursor-pointer font-medium"
          >
            {isExpanded ? (
              <>
                <span>Hide Details</span>
                <ChevronUp className="w-3.5 h-3.5 text-zinc-500" />
              </>
            ) : (
              <>
                <span>{isLeftover ? 'Reheat Tip' : `Ingredients (${meal.ingredients?.length ?? 0})`}</span>
                <ChevronDown className="w-3.5 h-3.5 text-zinc-500" />
              </>
            )}
          </button>

          <span className={`text-[11px] font-mono uppercase tracking-tight font-semibold ${
            isLeftover
              ? 'text-teal-700'
              : isBatch
              ? isLunch
                ? 'text-amber-800'
                : 'text-red-800'
              : isSolo
              ? 'text-amber-700'
              : 'text-zinc-400'
          }`}>
            {isLeftover
              ? `Reheat · ${dinerCount}p`
              : isBatch
              ? `${cookedServings} Servings (2×)`
              : isSolo
              ? '1 Serving'
              : '2 Servings'}
          </span>
        </div>

        {/* Bottom Tier: Action Buttons Toolbar */}
        <div className="px-3 py-2 bg-zinc-100/70 flex items-center justify-end gap-1.5 sm:gap-2 flex-wrap">
          {onToggleBatch && !isLeftover && (
            <button
              onClick={onToggleBatch}
              title={
                isBatch
                  ? `Change back to standard ${dinerCount} ${dinerCount === 1 ? 'serving' : 'servings'}`
                  : `Batch cook double portion (${dinerCount * 2} servings) for leftovers`
              }
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded border transition-colors uppercase cursor-pointer font-medium ${
                isBatch 
                  ? isLunch
                    ? 'bg-amber-300 border-amber-500 text-amber-950 font-bold shadow-xs' 
                    : 'bg-red-200 border-red-400 text-red-950 font-bold shadow-xs'
                  : 'bg-white border-zinc-300 text-zinc-700 hover:bg-zinc-50 hover:border-zinc-400 hover:text-zinc-900'
              }`}
            >
              <Layers className={`w-3.5 h-3.5 shrink-0 ${
                isBatch 
                  ? isLunch ? 'text-amber-900' : 'text-red-900'
                  : isLunch ? 'text-amber-700' : 'text-red-700'
              }`} />
              <span>{isBatch ? `Batch: ${cookedServings}s` : 'Batch 2x'}</span>
            </button>
          )}

          {onMakeLeftover && isLunch && !isLeftover && (
            <button
              onClick={onMakeLeftover}
              title="Set this lunch as leftovers from yesterday's dinner"
              className="flex items-center gap-1.5 px-2.5 py-1 bg-white border border-teal-300 text-teal-800 hover:bg-teal-50 hover:border-teal-400 hover:text-teal-950 rounded transition-colors uppercase cursor-pointer font-medium"
            >
              <RotateCcw className="w-3.5 h-3.5 text-teal-600 shrink-0" />
              <span>Leftover</span>
            </button>
          )}

          <button
            onClick={onSwap}
            title="Swap dish with another recipe from diner catalog"
            className="flex items-center gap-1.5 px-2.5 py-1 bg-white border border-zinc-300 text-zinc-700 hover:bg-amber-50 hover:border-amber-300 hover:text-zinc-900 rounded transition-colors uppercase cursor-pointer font-medium"
          >
            <Shuffle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
            <span>Swap</span>
          </button>

          <button
            onClick={onEdit}
            title="Edit recipe title, cook times or ingredients"
            className="flex items-center gap-1.5 px-2.5 py-1 bg-white border border-zinc-300 text-zinc-700 hover:bg-red-50 hover:border-red-300 hover:text-zinc-900 rounded transition-colors uppercase cursor-pointer font-medium"
          >
            <Edit3 className="w-3.5 h-3.5 text-red-600 shrink-0" />
            <span>Edit</span>
          </button>
        </div>
      </div>
    </article>
  );
};
