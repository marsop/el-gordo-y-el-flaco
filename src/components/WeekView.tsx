import React from 'react';
import {
  DAYS_OF_WEEK,
  WEEKDAYS,
  WEEKEND_DAYS,
  DayOfWeek,
  DinerCount,
  formatActiveDaysLabel,
  getActiveDays,
  getDefaultDinerCount,
  MealType,
  PantryItem,
  WeeklyPlan
} from '../types';
import { MealCard } from './MealCard';
import { RefreshCw, RotateCcw, Users, CalendarDays, Clock } from 'lucide-react';

interface WeekViewProps {
  plan: WeeklyPlan;
  pantryItems: PantryItem[];
  onSwapMeal: (day: DayOfWeek, type: 'lunch' | 'dinner') => void;
  onEditMeal: (day: DayOfWeek, type: 'lunch' | 'dinner') => void;
  onShuffleDay: (day: DayOfWeek) => void;
  onToggleBatch?: (day: DayOfWeek, type: 'lunch' | 'dinner') => void;
  onMakeLeftover?: (day: DayOfWeek, type: 'lunch' | 'dinner') => void;
  onChangeDiners: (day: DayOfWeek, type: MealType, count: DinerCount) => void;
  onResetDefaultDiners?: () => void;
  onChangeActiveDays: (days: DayOfWeek[]) => void;
  onOrganizeByCookTime?: () => void;
}

export const WeekView: React.FC<WeekViewProps> = ({
  plan,
  pantryItems,
  onSwapMeal,
  onEditMeal,
  onShuffleDay,
  onToggleBatch,
  onMakeLeftover,
  onChangeDiners,
  onResetDefaultDiners,
  onChangeActiveDays,
  onOrganizeByCookTime
}) => {
  const activeDays = getActiveDays(plan);
  const isAllSelected = activeDays.length === DAYS_OF_WEEK.length;
  const isWeekdaysSelected =
    activeDays.length === WEEKDAYS.length &&
    WEEKDAYS.every((d) => activeDays.includes(d));
  const isWeekendSelected =
    activeDays.length === WEEKEND_DAYS.length &&
    WEEKEND_DAYS.every((d) => activeDays.includes(d));
  const isSingleDay = activeDays.length === 1;

  // Compute weekly headcount stats across active plan days only
  let activeMealSlots = 0;
  let totalWeeklyServings = 0;
  let hasCustomDiners = false;

  activeDays.forEach((day) => {
    const dp = plan.days[day];
    if (!dp) return;
    (['lunch', 'dinner'] as const).forEach((mealType) => {
      const defaultCount = getDefaultDinerCount(day, mealType);
      const count = dp[mealType].dinerCount ?? defaultCount;
      if (count > 0) activeMealSlots += 1;
      totalWeeklyServings += count;
      if (count !== defaultCount) hasCustomDiners = true;
    });
  });

  const handleSelectAll = () => {
    onChangeActiveDays([...DAYS_OF_WEEK]);
  };

  const handleSelectWeekdays = () => {
    onChangeActiveDays([...WEEKDAYS]);
  };

  const handleSelectWeekend = () => {
    onChangeActiveDays([...WEEKEND_DAYS]);
  };

  const handleToggleDay = (day: DayOfWeek, e: React.MouseEvent) => {
    if (e.altKey) {
      onChangeActiveDays([day]);
      return;
    }

    if (activeDays.includes(day)) {
      if (activeDays.length === 1) {
        // Keep at least 1 day active so the plan is never empty
        return;
      }
      onChangeActiveDays(activeDays.filter((d) => d !== day));
    } else {
      onChangeActiveDays(DAYS_OF_WEEK.filter((d) => activeDays.includes(d) || d === day));
    }
  };

  const handleDayDoubleClick = (day: DayOfWeek) => {
    onChangeActiveDays([day]);
  };

  const getGridColsClass = () => {
    switch (activeDays.length) {
      case 1:
        return 'grid-cols-1';
      case 2:
        return 'grid-cols-1 md:grid-cols-2';
      case 3:
        return 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3';
      default:
        return 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4';
    }
  };

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      {/* Sub-header & Active Plan Days Selector */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b-2 border-zinc-200 pb-4">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="text-2xl font-black uppercase tracking-tight text-zinc-950 font-['Oswald']">
              Weekly Meal Rotation
            </h2>
            <span className="text-xs font-bold uppercase tracking-wider px-2 py-0.5 bg-red-600 text-white rounded font-mono">
              {formatActiveDaysLabel(activeDays)}
            </span>
            <span className="inline-flex items-center gap-1 text-xs font-bold uppercase tracking-wider px-2 py-0.5 bg-amber-100 text-amber-950 border border-amber-300 rounded font-mono">
              <Users className="w-3 h-3 text-amber-700" />
              <span>{activeMealSlots} Meals · {totalWeeklyServings} Servings</span>
            </span>
          </div>
          <p className="text-xs sm:text-sm text-zinc-600 font-['Plus_Jakarta_Sans'] mt-0.5">
            Select active plan days and 0–2 diners per slot. Groceries, stats, and exports update automatically!
          </p>
        </div>

        {/* Active Plan Days Selector Bar (Persisted to Plan) */}
        <div className="flex flex-col sm:items-end gap-1.5">
          <div className="flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-wider text-zinc-500">
            <CalendarDays className="w-3 h-3 text-red-600" />
            <span>Active Plan Days ({activeDays.length}/7) · affects groceries &amp; exports</span>
          </div>
          <div className="flex items-center gap-1 flex-wrap">
            <button
              type="button"
              onClick={handleSelectAll}
              aria-pressed={isAllSelected}
              className={`px-2.5 py-1.5 text-xs font-bold uppercase tracking-wider rounded font-['Oswald'] transition-colors whitespace-nowrap cursor-pointer ${
                isAllSelected
                  ? 'bg-zinc-950 text-amber-400 shadow-sm'
                  : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200'
              }`}
            >
              All 7 Days
            </button>
            <button
              type="button"
              onClick={handleSelectWeekdays}
              aria-pressed={isWeekdaysSelected}
              className={`px-2.5 py-1.5 text-xs font-bold uppercase tracking-wider rounded font-['Oswald'] transition-colors whitespace-nowrap cursor-pointer ${
                isWeekdaysSelected
                  ? 'bg-zinc-950 text-amber-400 shadow-sm'
                  : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200'
              }`}
            >
              Weekdays
            </button>
            <button
              type="button"
              onClick={handleSelectWeekend}
              aria-pressed={isWeekendSelected}
              className={`px-2.5 py-1.5 text-xs font-bold uppercase tracking-wider rounded font-['Oswald'] transition-colors whitespace-nowrap cursor-pointer ${
                isWeekendSelected
                  ? 'bg-zinc-950 text-amber-400 shadow-sm'
                  : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200'
              }`}
            >
              Weekend
            </button>
            <span className="h-4 w-px bg-zinc-300 mx-0.5 hidden sm:inline-block" aria-hidden="true" />
            {DAYS_OF_WEEK.map((day) => {
              const shortName = day.slice(0, 3);
              const isSelected = activeDays.includes(day);
              const isOnlySelected = isSelected && activeDays.length === 1;

              return (
                <button
                  type="button"
                  key={day}
                  onClick={(e) => handleToggleDay(day, e)}
                  onDoubleClick={() => handleDayDoubleClick(day)}
                  aria-pressed={isSelected}
                  disabled={isOnlySelected}
                  title={
                    isOnlySelected
                      ? `${day} is the only active plan day (keep at least 1 day active)`
                      : isSelected
                      ? `Exclude ${day} from plan (Double-click or Alt-click to solo)`
                      : `Include ${day} in plan (Double-click or Alt-click to solo)`
                  }
                  className={`px-2.5 py-1.5 text-xs font-bold uppercase tracking-wider rounded font-['Oswald'] transition-colors whitespace-nowrap border ${
                    isSelected
                      ? isOnlySelected
                        ? 'bg-red-600 text-white border-red-700 shadow-sm cursor-default'
                        : 'bg-red-600 hover:bg-red-500 text-white border-red-700 shadow-sm cursor-pointer'
                      : 'bg-zinc-100 text-zinc-400 border-zinc-200 hover:bg-zinc-200 hover:text-zinc-700 cursor-pointer'
                  }`}
                >
                  {shortName}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Diner Color Legend Bar */}
      <div className="flex items-center justify-between gap-3 flex-wrap p-2.5 sm:px-4 sm:py-2.5 bg-white rounded-lg border-2 border-zinc-200/90 shadow-2xs text-xs font-['Oswald'] uppercase tracking-wider">
        <div className="flex items-center gap-3 sm:gap-4 flex-wrap">
          <span className="text-zinc-500 font-bold font-mono text-[11px] uppercase tracking-normal">Guide:</span>
          <div className="flex items-center gap-1.5" title="Standard lunch">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-400 border border-amber-500 shadow-2xs"></span>
            <span className="text-amber-900 font-medium">Lunch</span>
          </div>
          <div className="flex items-center gap-1.5" title="Standard dinner">
            <span className="w-2.5 h-2.5 rounded-full bg-red-600 border border-red-700 shadow-2xs"></span>
            <span className="text-red-900 font-medium">Dinner</span>
          </div>
          <div className="flex items-center gap-1.5" title="Double batch cook for leftovers">
            <span className="w-2.5 h-2.5 rounded-full bg-red-800 border border-red-900 shadow-2xs"></span>
            <span className="text-red-950 font-bold">2× Batch</span>
          </div>
          <div className="flex items-center gap-1.5" title="Reheated meal with 0m active cooking">
            <span className="w-2.5 h-2.5 rounded-full bg-teal-500 border border-teal-600 shadow-2xs"></span>
            <span className="text-teal-900 font-medium">Leftover</span>
          </div>
          <div className="flex items-center gap-1.5" title="0 diners — dining out or skipped">
            <span className="w-2.5 h-2.5 rounded-full bg-zinc-300 border border-dashed border-zinc-500 shadow-2xs"></span>
            <span className="text-zinc-600 font-medium">0 Diners (Off)</span>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {onOrganizeByCookTime && (
            <button
              type="button"
              onClick={onOrganizeByCookTime}
              title="Rebalance active days: put faster meals on weekdays (Mon–Fri) and slower meals on weekends (Sat–Sun)"
              className="flex items-center gap-1.5 px-2.5 py-1 bg-zinc-900 hover:bg-red-600 text-amber-300 hover:text-white border border-zinc-950 rounded text-[11px] font-bold uppercase tracking-wider transition-colors cursor-pointer shadow-2xs"
            >
              <Clock className="w-3 h-3" />
              <span>Organize by Cook Time</span>
            </button>
          )}

          {hasCustomDiners && onResetDefaultDiners && (
            <button
              type="button"
              onClick={onResetDefaultDiners}
              title="Reset headcounts to default (Mon lunch 0, Tue–Fri lunch 1, Sat–Sun lunch 2, all dinners 2)"
              className="flex items-center gap-1 px-2.5 py-1 bg-zinc-100 hover:bg-zinc-200 text-zinc-700 border border-zinc-300 rounded text-[11px] font-bold uppercase tracking-wider transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset Default Diners</span>
            </button>
          )}
        </div>
      </div>

      {/* Grid of Days: Monday Through Sunday */}
      <div className={`grid ${getGridColsClass()} gap-6`}>
        {activeDays.map((day) => {
          const dayPlan = plan.days[day];
          if (!dayPlan) return null;

          const lunchDiners = dayPlan.lunch.dinerCount ?? getDefaultDinerCount(day, 'lunch');
          const dinnerDiners = dayPlan.dinner.dinerCount ?? getDefaultDinerCount(day, 'dinner');

          const totalDayTime =
            (lunchDiners > 0 ? dayPlan.lunch.prepTime + dayPlan.lunch.cookTime : 0) +
            (dinnerDiners > 0 ? dayPlan.dinner.prepTime + dayPlan.dinner.cookTime : 0);

          return (
            <div
              key={day}
              className="flex flex-col rounded-xl border-2 border-zinc-800 bg-amber-50/40 p-3.5 shadow-sm space-y-3 relative overflow-hidden"
            >
              {/* Day Header Bar */}
              <div className="flex items-center justify-between border-b-2 border-zinc-300 pb-2.5">
                <div>
                  <div className="flex items-baseline gap-2">
                    <h3 className={`font-black uppercase tracking-tight text-zinc-900 font-['Oswald'] ${isSingleDay ? 'text-xl sm:text-2xl' : 'text-lg'}`}>
                      {day}
                    </h3>
                    <span className="text-xs font-mono font-semibold text-zinc-500">
                      {dayPlan.dateLabel}
                    </span>
                  </div>
                  <span className="text-[11px] text-zinc-500 block">
                    Active Kitchen Time: ~{totalDayTime} mins · {lunchDiners + dinnerDiners} {lunchDiners + dinnerDiners === 1 ? 'serving' : 'servings'}
                  </span>
                </div>

                <button
                  onClick={() => onShuffleDay(day)}
                  title={`Shuffle ${day}'s Lunch and Dinner`}
                  className={
                    isSingleDay
                      ? "flex items-center gap-1.5 px-2.5 py-1 bg-white hover:bg-zinc-100 text-zinc-700 border border-zinc-300 rounded font-['Oswald'] text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer"
                      : "p-1.5 text-zinc-500 hover:text-zinc-900 hover:bg-zinc-200 rounded transition-colors cursor-pointer"
                  }
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  {isSingleDay && <span className="hidden sm:inline">Shuffle Day</span>}
                </button>
              </div>

              {/* Day's Meals: Lunch & Dinner */}
              <div
                className={
                  isSingleDay
                    ? "grid grid-cols-1 md:grid-cols-2 gap-4 items-start"
                    : "space-y-3 flex-1 flex flex-col justify-between"
                }
              >
                {/* 1. Lunch */}
                <MealCard
                  meal={dayPlan.lunch}
                  dayName={day}
                  pantryItems={pantryItems}
                  onSwap={() => onSwapMeal(day, 'lunch')}
                  onEdit={() => onEditMeal(day, 'lunch')}
                  onToggleBatch={() => onToggleBatch && onToggleBatch(day, 'lunch')}
                  onMakeLeftover={() => onMakeLeftover && onMakeLeftover(day, 'lunch')}
                  onChangeDiners={(count) => onChangeDiners(day, 'lunch', count)}
                />

                {/* 2. Dinner */}
                <MealCard
                  meal={dayPlan.dinner}
                  dayName={day}
                  pantryItems={pantryItems}
                  onSwap={() => onSwapMeal(day, 'dinner')}
                  onEdit={() => onEditMeal(day, 'dinner')}
                  onToggleBatch={() => onToggleBatch && onToggleBatch(day, 'dinner')}
                  onMakeLeftover={() => onMakeLeftover && onMakeLeftover(day, 'dinner')}
                  onChangeDiners={(count) => onChangeDiners(day, 'dinner', count)}
                />
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};
