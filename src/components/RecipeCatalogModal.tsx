import React, { useState } from 'react';
import { X, Clock, Flame, Snowflake, Check, AlertCircle, Search, ArrowUpNarrowWide, ArrowDownWideNarrow } from 'lucide-react';
import { Meal, DayOfWeek, PantryItem, ServingTemp } from '../types';
import { getExpiringIngredientsForMeal } from '../utils/pantryMatcher';
import { TagBadge } from './TagBadge';
import { TagMultiSelectDropdown } from './TagMultiSelectDropdown';
import { mealMatchesTag, getTagDefinition, normalizeTagList } from '../utils/tagRegistry';
import { CookTimeSort, sortRecipesByCookTime } from '../utils/cookTimeUtils';

interface RecipeCatalogModalProps {
  isOpen: boolean;
  onClose: () => void;
  recipes: Meal[];
  day: DayOfWeek;
  mealType: 'lunch' | 'dinner';
  pantryItems?: PantryItem[];
  onSelectRecipe: (recipe: Meal) => void;
}

export const RecipeCatalogModal: React.FC<RecipeCatalogModalProps> = ({
  isOpen,
  onClose,
  recipes,
  day,
  mealType,
  pantryItems,
  onSelectRecipe
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [mealTypeFilter, setMealTypeFilter] = useState<'all' | 'lunch' | 'dinner'>('all');
  const [tempFilter, setTempFilter] = useState<'all' | ServingTemp>('all');
  const [timeSort, setTimeSort] = useState<CookTimeSort>('default');
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [filterMode, setFilterMode] = useState<'and' | 'or'>('and');

  const handleToggleTag = (tagLabel: string) => {
    const def = getTagDefinition(tagLabel);
    setSelectedTags((prev) => {
      const exists = prev.some((t) => getTagDefinition(t).id === def.id);
      if (exists) {
        return prev.filter((t) => getTagDefinition(t).id !== def.id);
      } else {
        return [...prev, def.label];
      }
    });
  };

  const handleClearTags = () => {
    setSelectedTags([]);
  };

  if (!isOpen) return null;

  const filtered = sortRecipesByCookTime(
    recipes.filter((r) => {
      const query = searchTerm.toLowerCase();
      const resolvedTemp: ServingTemp = r.servingTemp ?? 'warm';
      const matchesSearch =
        r.title.toLowerCase().includes(query) ||
        resolvedTemp.includes(query) ||
        r.tags.some((t) => t.toLowerCase().includes(query)) ||
        r.ingredients.some((i) => i.name.toLowerCase().includes(query));

      const matchesMealType = mealTypeFilter === 'all' || r.mealType === mealTypeFilter;
      const matchesTemp = tempFilter === 'all' || resolvedTemp === tempFilter;
      const matchesTag =
        selectedTags.length === 0
          ? true
          : filterMode === 'and'
            ? selectedTags.every((t) => mealMatchesTag(r, t))
            : selectedTags.some((t) => mealMatchesTag(r, t));

      return matchesSearch && matchesMealType && matchesTemp && matchesTag;
    }),
    timeSort
  );

  const hasActiveFilters = selectedTags.length > 0 || tempFilter !== 'all' || timeSort !== 'default';

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-3xl bg-white rounded-xl shadow-2xl border-4 border-zinc-900 overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="px-6 py-4 bg-zinc-950 text-amber-50 flex items-center justify-between border-b-2 border-red-600">
          <div>
            <h3 className="text-xl font-black uppercase tracking-wider font-['Oswald'] text-white">
              Diner Recipe Catalog · Choose for {day} {mealType.toUpperCase()}
            </h3>
            <p className="text-xs text-zinc-400">
              Select a meal for 2 people (El Gordo & El Flaco) to swap into this slot.
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-zinc-400 hover:text-white rounded-lg hover:bg-zinc-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Search & Filters */}
        <div className="p-4 bg-zinc-100 border-b border-zinc-200 flex flex-col gap-2.5">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="Search dishes (e.g. Fajitas, Orzo, Lasagna, Poke Bowl, Lentils, Kässpätzle)..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-9 pr-3 py-2 bg-white border border-zinc-300 rounded text-xs focus:ring-2 focus:ring-red-500 focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {/* Meal Type Filter */}
              <div className="flex items-center bg-zinc-200/90 p-0.5 rounded border border-zinc-300">
                <button
                  type="button"
                  onClick={() => setMealTypeFilter('all')}
                  className={`px-2 py-1 text-xs font-bold font-['Oswald'] uppercase rounded transition-colors whitespace-nowrap cursor-pointer ${
                    mealTypeFilter === 'all'
                      ? 'bg-zinc-900 text-amber-300 shadow-xs ring-1 ring-zinc-950 font-black'
                      : 'text-zinc-600 hover:text-zinc-900'
                  }`}
                >
                  All
                </button>
                <button
                  type="button"
                  onClick={() => setMealTypeFilter('lunch')}
                  className={`px-2 py-1 text-xs font-bold font-['Oswald'] uppercase rounded transition-colors whitespace-nowrap cursor-pointer ${
                    mealTypeFilter === 'lunch'
                      ? 'bg-amber-500 text-zinc-950 font-black shadow-xs ring-1 ring-zinc-950'
                      : 'text-zinc-700 hover:text-zinc-900'
                  }`}
                >
                  Lunches
                </button>
                <button
                  type="button"
                  onClick={() => setMealTypeFilter('dinner')}
                  className={`px-2 py-1 text-xs font-bold font-['Oswald'] uppercase rounded transition-colors whitespace-nowrap cursor-pointer ${
                    mealTypeFilter === 'dinner'
                      ? 'bg-red-600 text-white font-black shadow-xs ring-1 ring-zinc-950'
                      : 'text-zinc-700 hover:text-zinc-900'
                  }`}
                >
                  Dinners
                </button>
              </div>

              {/* Serving Temperature Filter */}
              <div
                className="flex items-center bg-zinc-200/90 p-0.5 rounded border border-zinc-300"
                role="group"
                aria-label="Filter by serving temperature"
              >
                <button
                  type="button"
                  onClick={() => setTempFilter('all')}
                  aria-pressed={tempFilter === 'all'}
                  className={`px-2 py-1 text-xs font-bold font-['Oswald'] uppercase rounded transition-colors whitespace-nowrap cursor-pointer ${
                    tempFilter === 'all'
                      ? 'bg-zinc-900 text-amber-300 shadow-xs ring-1 ring-zinc-950 font-black'
                      : 'text-zinc-600 hover:text-zinc-900'
                  }`}
                >
                  All
                </button>
                <button
                  type="button"
                  onClick={() => setTempFilter('warm')}
                  aria-pressed={tempFilter === 'warm'}
                  className={`px-2 py-1 text-xs font-bold font-['Oswald'] uppercase rounded transition-colors whitespace-nowrap cursor-pointer flex items-center gap-1 ${
                    tempFilter === 'warm'
                      ? 'bg-orange-500 text-white font-black shadow-xs ring-1 ring-zinc-950'
                      : 'text-zinc-700 hover:text-zinc-900'
                  }`}
                >
                  <Flame className="w-3 h-3" />
                  <span>Warm</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTempFilter('cold')}
                  aria-pressed={tempFilter === 'cold'}
                  className={`px-2 py-1 text-xs font-bold font-['Oswald'] uppercase rounded transition-colors whitespace-nowrap cursor-pointer flex items-center gap-1 ${
                    tempFilter === 'cold'
                      ? 'bg-sky-600 text-white font-black shadow-xs ring-1 ring-zinc-950'
                      : 'text-zinc-700 hover:text-zinc-900'
                  }`}
                >
                  <Snowflake className="w-3 h-3" />
                  <span>Cold</span>
                </button>
              </div>

              {/* Sort by Cooking Time */}
              <div
                className="flex items-center bg-zinc-200/90 p-0.5 rounded border border-zinc-300"
                role="group"
                aria-label="Sort by cooking time"
              >
                <button
                  type="button"
                  onClick={() => setTimeSort('default')}
                  aria-pressed={timeSort === 'default'}
                  title="Default recipe order"
                  className={`px-2 py-1 text-xs font-bold font-['Oswald'] uppercase rounded transition-colors whitespace-nowrap cursor-pointer ${
                    timeSort === 'default'
                      ? 'bg-zinc-900 text-amber-300 shadow-xs ring-1 ring-zinc-950 font-black'
                      : 'text-zinc-600 hover:text-zinc-900'
                  }`}
                >
                  Default
                </button>
                <button
                  type="button"
                  onClick={() => setTimeSort('fastest')}
                  aria-pressed={timeSort === 'fastest'}
                  title="Sort by total cooking time: fastest first (ideal for weekdays)"
                  className={`px-2 py-1 text-xs font-bold font-['Oswald'] uppercase rounded transition-colors whitespace-nowrap cursor-pointer flex items-center gap-1 ${
                    timeSort === 'fastest'
                      ? 'bg-emerald-600 text-white font-black shadow-xs ring-1 ring-zinc-950'
                      : 'text-zinc-700 hover:text-zinc-900'
                  }`}
                >
                  <ArrowUpNarrowWide className="w-3 h-3" />
                  <span>Fastest</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTimeSort('slowest')}
                  aria-pressed={timeSort === 'slowest'}
                  title="Sort by total cooking time: slowest first (ideal for weekends)"
                  className={`px-2 py-1 text-xs font-bold font-['Oswald'] uppercase rounded transition-colors whitespace-nowrap cursor-pointer flex items-center gap-1 ${
                    timeSort === 'slowest'
                      ? 'bg-amber-600 text-white font-black shadow-xs ring-1 ring-zinc-950'
                      : 'text-zinc-700 hover:text-zinc-900'
                  }`}
                >
                  <ArrowDownWideNarrow className="w-3 h-3" />
                  <span>Slowest</span>
                </button>
              </div>

              {/* Tag Multi-Select Dropdown */}
              <TagMultiSelectDropdown
                recipes={recipes}
                selectedTags={selectedTags}
                onToggleTag={handleToggleTag}
                onClearAll={handleClearTags}
                filterMode={filterMode}
                onFilterModeChange={setFilterMode}
              />
            </div>
          </div>

          {/* Active Filters Chips */}
          {hasActiveFilters && (
            <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-zinc-200/80 animate-in fade-in duration-150">
              <span className="text-[11px] font-mono font-bold text-zinc-500 uppercase tracking-wider mr-1">
                Active Filters{selectedTags.length > 0 ? ` (${filterMode.toUpperCase()})` : ''}:
              </span>
              {tempFilter !== 'all' && (
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[11px] font-['Oswald'] font-bold uppercase tracking-wider ${
                    tempFilter === 'warm'
                      ? 'bg-orange-50 text-orange-900 border-orange-300'
                      : 'bg-sky-50 text-sky-900 border-sky-300'
                  }`}
                >
                  {tempFilter === 'warm' ? (
                    <Flame className="w-3 h-3 text-orange-600" />
                  ) : (
                    <Snowflake className="w-3 h-3 text-sky-600" />
                  )}
                  <span>{tempFilter === 'warm' ? 'Warm' : 'Cold'}</span>
                  <button
                    type="button"
                    onClick={() => setTempFilter('all')}
                    aria-label="Clear temperature filter"
                    className="ml-0.5 hover:text-red-600 cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              )}
              {timeSort !== 'default' && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[11px] font-['Oswald'] font-bold uppercase tracking-wider bg-amber-50 text-amber-900 border-amber-300">
                  <Clock className="w-3 h-3 text-amber-700" />
                  <span>{timeSort === 'fastest' ? 'Fastest First' : 'Slowest First'}</span>
                  <button
                    type="button"
                    onClick={() => setTimeSort('default')}
                    aria-label="Clear cook time sort"
                    className="ml-0.5 hover:text-red-600 cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              )}
              {selectedTags.map((t) => (
                <TagBadge
                  key={t}
                  tag={t}
                  size="xs"
                  removable
                  onRemove={() => handleToggleTag(t)}
                />
              ))}
              <button
                type="button"
                onClick={() => {
                  handleClearTags();
                  setTempFilter('all');
                  setTimeSort('default');
                }}
                className="ml-auto text-[10px] font-mono text-zinc-500 hover:text-red-600 underline uppercase cursor-pointer"
              >
                Clear all
              </button>
            </div>
          )}
        </div>

        {/* Recipe Grid */}
        <div className="p-6 max-h-[65vh] overflow-y-auto grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.length === 0 ? (
            <div className="col-span-full py-12 px-4 text-center space-y-3 bg-white rounded-lg border-2 border-dashed border-zinc-300 p-8 my-auto">
              <p className="text-base font-bold font-['Oswald'] uppercase text-zinc-700">
                No diner dishes matched your filters
              </p>
              <p className="text-xs text-zinc-500 max-w-md mx-auto">
                Try changing the Warm/Cold filter, removing some tags, switching meal slot, or resetting filters.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSelectedTags([]);
                  setSearchTerm('');
                  setMealTypeFilter('all');
                  setTempFilter('all');
                  setTimeSort('default');
                }}
                className="px-4 py-1.5 bg-zinc-900 hover:bg-red-600 text-white font-['Oswald'] uppercase text-xs font-bold rounded transition-colors cursor-pointer"
              >
                Reset All Filters
              </button>
            </div>
          ) : (
            filtered.map((recipe) => {
            const expiringCount = pantryItems
              ? getExpiringIngredientsForMeal(recipe, pantryItems).length
              : recipe.ingredients.filter((i) => i.isExpiring).length;
            const totalTime = recipe.prepTime + recipe.cookTime;

            return (
              <div
                key={recipe.id}
                className="border-2 border-zinc-200 hover:border-red-500 rounded-lg p-4 flex flex-col justify-between space-y-3 bg-white hover:shadow-md transition-all group"
              >
                <div>
                  <div className="flex items-center justify-between text-[11px] font-mono text-zinc-500 mb-1">
                    <div className="flex items-center gap-1.5">
                      <span className={`font-['Oswald'] uppercase font-bold ${
                        recipe.mealType === 'lunch' ? 'text-amber-700' : 'text-red-700'
                      }`}>
                        {recipe.mealType}
                      </span>
                      <span
                        className={`inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded border text-[10px] font-['Oswald'] font-bold uppercase tracking-wide ${
                          (recipe.servingTemp ?? 'warm') === 'cold'
                            ? 'bg-sky-50 text-sky-800 border-sky-200'
                            : 'bg-orange-50 text-orange-800 border-orange-200'
                        }`}
                      >
                        {(recipe.servingTemp ?? 'warm') === 'cold' ? (
                          <Snowflake className="w-2.5 h-2.5 text-sky-600" />
                        ) : (
                          <Flame className="w-2.5 h-2.5 text-orange-600" />
                        )}
                        <span>{(recipe.servingTemp ?? 'warm') === 'cold' ? 'Cold' : 'Warm'}</span>
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="flex items-center gap-0.5">
                        <Clock className="w-3 h-3" />
                        <span>{totalTime}m</span>
                      </span>
                      {recipe.calorieEstimate && (
                        <span>~{recipe.calorieEstimate} kcal</span>
                      )}
                    </div>
                  </div>

                  <h4 className="font-bold text-zinc-900 text-sm group-hover:text-red-600 transition-colors">
                    {recipe.title}
                  </h4>

                  {/* Unified Tags */}
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    {normalizeTagList(recipe.tags).map((tag) => (
                      <TagBadge key={tag} tag={tag} size="xs" />
                    ))}
                  </div>

                  {recipe.leftoverSuitability && (
                    <div className="mt-1.5 text-[11px] font-mono">
                      {recipe.leftoverSuitability === 'excellent' && (
                        <span className="text-teal-700 font-bold">★ Great for leftovers (keeps 3-4 days)</span>
                      )}
                      {recipe.leftoverSuitability === 'good' && (
                        <span className="text-zinc-600">✓ Good keeping quality (keeps 2 days)</span>
                      )}
                      {recipe.leftoverSuitability === 'cook_fresh_only' && (
                        <span className="text-amber-700">⚠️ Best cooked fresh (does not keep well)</span>
                      )}
                    </div>
                  )}

                  {expiringCount > 0 && (
                    <div className="mt-2 text-[11px] text-amber-700 bg-amber-50 p-1.5 rounded flex items-center gap-1 border border-amber-200">
                      <AlertCircle className="w-3 h-3 text-amber-600 shrink-0" />
                      <span>Saves {expiringCount} expiring ingredient(s)</span>
                    </div>
                  )}

                  <div className="mt-2 text-[11px] text-zinc-600 line-clamp-2">
                    {recipe.notes}
                  </div>
                </div>

                <button
                  onClick={() => onSelectRecipe(recipe)}
                  className="w-full py-2 bg-zinc-900 hover:bg-red-600 text-white rounded font-['Oswald'] font-bold text-xs uppercase tracking-wider transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Choose This Meal</span>
                </button>
              </div>
            );
          })
        )}
        </div>
      </div>
    </div>
  );
};
