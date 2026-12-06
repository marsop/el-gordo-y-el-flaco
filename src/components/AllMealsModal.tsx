import React, { useState } from 'react';
import { 
  X, 
  Search, 
  Clock, 
  Flame, 
  Snowflake,
  ArrowUpNarrowWide,
  ArrowDownWideNarrow,
  ChevronDown, 
  ChevronUp, 
  Calendar, 
  Check, 
  Utensils, 
  RotateCcw,
  Sparkles,
  Layers,
  ChefHat
} from 'lucide-react';
import { Meal, WeeklyPlan, DayOfWeek, DAYS_OF_WEEK, getActiveDays, ServingTemp } from '../types';
import { TagBadge } from './TagBadge';
import { TagMultiSelectDropdown } from './TagMultiSelectDropdown';
import { mealMatchesTag, getTagDefinition, normalizeTagList } from '../utils/tagRegistry';
import { CookTimeSort, sortRecipesByCookTime } from '../utils/cookTimeUtils';


interface AllMealsModalProps {
  isOpen: boolean;
  onClose: () => void;
  recipes: Meal[];
  plan: WeeklyPlan;
  onScheduleMeal: (meal: Meal, day: DayOfWeek, mealType: 'lunch' | 'dinner') => void;
  onEditMeal: (meal: Meal) => void;
}

export const AllMealsModal: React.FC<AllMealsModalProps> = ({
  isOpen,
  onClose,
  recipes,
  plan,
  onScheduleMeal,
  onEditMeal
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [tempFilter, setTempFilter] = useState<'all' | ServingTemp>('all');
  const [timeSort, setTimeSort] = useState<CookTimeSort>('default');
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [filterMode, setFilterMode] = useState<'and' | 'or'>('and');
  const [expandedId, setExpandedId] = useState<string | null>(null);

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

  // Scheduling popover state for a specific card
  const [schedulingMealId, setSchedulingMealId] = useState<string | null>(null);
  const [targetDay, setTargetDay] = useState<DayOfWeek>('Monday');
  const [targetMealType, setTargetMealType] = useState<'lunch' | 'dinner'>('dinner');

  if (!isOpen) return null;

  // Build a map of which meals are currently scheduled in this week's active plan days
  const activeDays = getActiveDays(plan);
  const scheduledMap = new Map<string, { day: DayOfWeek; mealType: 'lunch' | 'dinner' }>();
  activeDays.forEach((day) => {
    const dp = plan.days[day];
    if (dp) {
      scheduledMap.set(dp.lunch.id, { day, mealType: 'lunch' });
      scheduledMap.set(dp.dinner.id, { day, mealType: 'dinner' });
    }
  });

  const filtered = sortRecipesByCookTime(
    recipes.filter((r) => {
      const query = searchTerm.toLowerCase();
      const resolvedTemp: ServingTemp = r.servingTemp ?? 'warm';
      const matchesSearch =
        r.title.toLowerCase().includes(query) ||
        resolvedTemp.includes(query) ||
        r.tags.some((t) => t.toLowerCase().includes(query)) ||
        r.ingredients.some((i) => i.name.toLowerCase().includes(query));

      const matchesTemp = tempFilter === 'all' || resolvedTemp === tempFilter;

      const matchesTag =
        selectedTags.length === 0
          ? true
          : filterMode === 'and'
            ? selectedTags.every((t) => mealMatchesTag(r, t))
            : selectedTags.some((t) => mealMatchesTag(r, t));

      return matchesSearch && matchesTemp && matchesTag;
    }),
    timeSort
  );

  const hasActiveFilters = selectedTags.length > 0 || tempFilter !== 'all' || timeSort !== 'default';

  const handleResetFilters = () => {
    setSelectedTags([]);
    setTempFilter('all');
    setTimeSort('default');
    setSearchTerm('');
  };

  const handleConfirmSchedule = (meal: Meal) => {
    onScheduleMeal(meal, targetDay, targetMealType);
    setSchedulingMealId(null);
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
      <div className="w-full max-w-5xl bg-white rounded-xl shadow-2xl border-4 border-zinc-900 overflow-hidden animate-in fade-in zoom-in-95 duration-200 flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="px-6 py-4 bg-zinc-950 text-amber-50 flex items-center justify-between border-b-2 border-red-600 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded bg-red-600 flex items-center justify-center text-amber-300 font-black text-sm border border-amber-400">
              <Utensils className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-xl sm:text-2xl font-black uppercase tracking-wider font-['Oswald'] text-white">
                  Diner Menu Book · All Included Meals
                </h3>
                <span className="text-xs font-mono font-bold px-2 py-0.5 bg-amber-400 text-zinc-950 rounded">
                  {filtered.length === recipes.length
                    ? `${recipes.length} Dishes`
                    : `${filtered.length} / ${recipes.length} Dishes`}
                </span>
              </div>
              <p className="text-xs text-zinc-400">
                Browse, search, and schedule meals from your complete favorite dishes collection.
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 text-zinc-400 hover:text-white rounded-lg hover:bg-zinc-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Toolbar: Search & Multi-Select Tag Dropdown */}
        <div className="p-4 bg-zinc-100 border-b border-zinc-200 flex flex-col gap-2.5 shrink-0">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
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

            {/* Serving Temperature & Retro Multi-Select Tag Dropdown */}
            <div className="flex flex-wrap items-center gap-2">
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

          {/* Active Filter Chips / Summary Bar */}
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
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 bg-amber-50/20">
          {filtered.length === 0 ? (
            <div className="col-span-full py-12 px-4 text-center space-y-3 bg-white rounded-lg border-2 border-dashed border-zinc-300 p-8 my-auto">
              <p className="text-base font-bold font-['Oswald'] uppercase text-zinc-700">
                No diner dishes matched your active filters
              </p>
              <p className="text-xs text-zinc-500 max-w-md mx-auto">
                Try changing the Warm/Cold filter, removing some tags, switching match mode to &quot;Any Tag (OR)&quot;, or adjusting your search keyword.
              </p>
              <button
                type="button"
                onClick={handleResetFilters}
                className="px-4 py-1.5 bg-zinc-900 hover:bg-red-600 text-white font-['Oswald'] uppercase text-xs font-bold rounded transition-colors cursor-pointer"
              >
                Reset All Filters
              </button>
            </div>
          ) : (
            filtered.map((meal) => {
            const isExpanded = expandedId === meal.id;
            const scheduledInfo = scheduledMap.get(meal.id);
            const totalTime = meal.prepTime + meal.cookTime;
            const isScheduling = schedulingMealId === meal.id;

            return (
              <div
                key={meal.id}
                className="bg-white rounded-lg border-2 border-zinc-200 hover:border-red-600 transition-all flex flex-col justify-between shadow-xs relative"
              >
                {/* Header */}
                <div className="p-4 space-y-2">
                  <div className="flex items-center justify-between text-[11px] font-mono text-zinc-500">
                    <div className="flex items-center gap-1.5">
                      <span className={`font-['Oswald'] uppercase font-bold ${
                        meal.mealType === 'lunch' ? 'text-amber-700' : 'text-red-700'
                      }`}>
                        {meal.mealType}
                      </span>
                      <span
                        className={`inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded border text-[10px] font-['Oswald'] font-bold uppercase tracking-wide ${
                          (meal.servingTemp ?? 'warm') === 'cold'
                            ? 'bg-sky-50 text-sky-800 border-sky-200'
                            : 'bg-orange-50 text-orange-800 border-orange-200'
                        }`}
                      >
                        {(meal.servingTemp ?? 'warm') === 'cold' ? (
                          <Snowflake className="w-2.5 h-2.5 text-sky-600" />
                        ) : (
                          <Flame className="w-2.5 h-2.5 text-orange-600" />
                        )}
                        <span>{(meal.servingTemp ?? 'warm') === 'cold' ? 'Cold' : 'Warm'}</span>
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        <span>{totalTime}m</span>
                      </span>
                      {meal.calorieEstimate && (
                        <span>~{meal.calorieEstimate} kcal</span>
                      )}
                    </div>
                  </div>

                  <h4 className="font-bold text-zinc-900 text-base leading-snug font-['Plus_Jakarta_Sans']">
                    {meal.title}
                  </h4>

                  {/* Scheduled Status Tag */}
                  {scheduledInfo && (
                    <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 text-[11px] font-mono font-semibold border border-emerald-200">
                      <Check className="w-3 h-3 text-emerald-600" />
                      <span>In Active Plan: {scheduledInfo.day} ({scheduledInfo.mealType})</span>
                    </div>
                  )}

                  {/* Unified Tags */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    {normalizeTagList(meal.tags).map((t) => (
                      <TagBadge key={t} tag={t} size="xs" />
                    ))}
                  </div>

                  {/* Leftover Quality Badge */}
                  {meal.leftoverSuitability && (
                    <div className="text-[11px] font-mono">
                      {meal.leftoverSuitability === 'excellent' && (
                        <span className="text-teal-700 font-bold flex items-center gap-1">
                          <RotateCcw className="w-3 h-3 text-teal-600" />
                          <span>Keeps 3-4 days (Batch Legend)</span>
                        </span>
                      )}
                      {meal.leftoverSuitability === 'good' && (
                        <span className="text-zinc-600">✓ Keeps 2 days in fridge</span>
                      )}
                      {meal.leftoverSuitability === 'cook_fresh_only' && (
                        <span className="text-amber-700">⚠️ Best cooked fresh</span>
                      )}
                    </div>
                  )}

                  {/* Description / Notes snippet */}
                  <p className="text-xs text-zinc-600 line-clamp-2">
                    {meal.notes}
                  </p>

                  {/* Expanded View for Ingredients & Portions */}
                  {isExpanded && (
                    <div className="pt-2 border-t border-zinc-200 space-y-2 text-xs animate-in fade-in duration-150">
                      <div>
                        <span className="font-bold text-zinc-800 uppercase tracking-wider font-['Oswald'] block mb-1">
                          Ingredients for 2 Diners:
                        </span>
                        <ul className="space-y-0.5 text-zinc-600 text-[11px]">
                          {meal.ingredients.map((ing) => (
                            <li key={ing.id} className="flex items-center justify-between">
                              <span>• {ing.name}</span>
                              <span className="font-mono text-zinc-400">{ing.amount}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      {meal.gordoPortionNotes && (
                        <div className="p-1.5 bg-amber-50 rounded border border-amber-200 text-[11px]">
                          <strong className="text-amber-800">El Gordo:</strong> {meal.gordoPortionNotes}
                        </div>
                      )}
                      {meal.flacoPortionNotes && (
                        <div className="p-1.5 bg-teal-50 rounded border border-teal-200 text-[11px]">
                          <strong className="text-teal-800">El Flaco:</strong> {meal.flacoPortionNotes}
                        </div>
                      )}

                      {meal.reheatInstructions && (
                        <div className="text-[11px] text-teal-800 italic">
                          <strong>Reheat:</strong> {meal.reheatInstructions}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Scheduling Popover Panel */}
                {isScheduling && (
                  <div className="p-3 bg-zinc-950 text-white border-t-2 border-amber-400 space-y-2.5 text-xs font-['Oswald']">
                    <span className="uppercase tracking-wider font-bold text-amber-400 block">
                      Assign to Weekly Schedule:
                    </span>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="text-[10px] text-zinc-400 uppercase block mb-0.5">Day</label>
                        <select
                          value={targetDay}
                          onChange={(e) => setTargetDay(e.target.value as DayOfWeek)}
                          className="w-full bg-zinc-800 text-white px-2 py-1 rounded text-xs border border-zinc-700"
                        >
                          {DAYS_OF_WEEK.map((d) => (
                            <option key={d} value={d}>{d}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="text-[10px] text-zinc-400 uppercase block mb-0.5">Meal Slot</label>
                        <select
                          value={targetMealType}
                          onChange={(e) => setTargetMealType(e.target.value as 'lunch' | 'dinner')}
                          className="w-full bg-zinc-800 text-white px-2 py-1 rounded text-xs border border-zinc-700"
                        >
                          <option value="lunch">Lunch</option>
                          <option value="dinner">Dinner</option>
                        </select>
                      </div>
                    </div>
                    <div className="flex items-center justify-end gap-2 pt-1">
                      <button
                        onClick={() => setSchedulingMealId(null)}
                        className="px-2.5 py-1 text-zinc-400 hover:text-white uppercase text-[11px]"
                      >
                        Cancel
                      </button>
                      <button
                        onClick={() => handleConfirmSchedule(meal)}
                        className="px-3 py-1 bg-red-600 hover:bg-red-500 text-white font-bold uppercase rounded text-[11px]"
                      >
                        Set in {targetDay} {targetMealType}
                      </button>
                    </div>
                  </div>
                )}

                {/* Card Footer Actions */}
                <div className="px-3 py-2 bg-zinc-50 border-t border-zinc-200 flex items-center justify-between text-xs font-['Oswald']">
                  <button
                    onClick={() => setExpandedId(isExpanded ? null : meal.id)}
                    className="text-zinc-600 hover:text-zinc-900 transition-colors uppercase flex items-center gap-1 cursor-pointer"
                  >
                    <span>{isExpanded ? 'Less' : 'Details'}</span>
                    {isExpanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                  </button>

                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => setSchedulingMealId(isScheduling ? null : meal.id)}
                      className="px-2 py-1 bg-zinc-900 hover:bg-red-600 text-white rounded font-bold uppercase text-[11px] transition-colors cursor-pointer flex items-center gap-1"
                    >
                      <Calendar className="w-3 h-3" />
                      <span>Schedule</span>
                    </button>
                    <button
                      onClick={() => onEditMeal(meal)}
                      className="px-2 py-1 text-zinc-700 hover:bg-zinc-200 rounded uppercase text-[11px] transition-colors cursor-pointer"
                    >
                      Edit
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}
        </div>
      </div>
    </div>
  );
};
