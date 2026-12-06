import React, { useState } from 'react';
import {
  Shuffle,
  Sparkles,
  AlertTriangle,
  Utensils,
  RotateCcw,
  Star,
  Clock,
  Flame,
  Snowflake,
  CalendarClock,
  Check,
  X,
  ChevronDown,
  ChevronUp
} from 'lucide-react';
import {
  WeeklyPlan,
  PantryItem,
  PlanPriorityFlag,
  getActiveDays,
  getDefaultDinerCount
} from '../types';
import { getExpiringPantryItems } from '../utils/pantryMatcher';

export interface PriorityFlagMeta {
  id: PlanPriorityFlag;
  label: string;
  shortLabel: string;
  title: string;
  Icon: React.ComponentType<{ className?: string }>;
  isFilled?: boolean;
}

export const PRIORITY_FLAG_OPTIONS: PriorityFlagMeta[] = [
  {
    id: 'favorites',
    label: 'Favorites',
    shortLabel: 'Favorites',
    title: 'Prioritize your curated diner favorite dishes',
    Icon: Star,
    isFilled: true
  },
  {
    id: 'batch_leftovers',
    label: 'Batch Leftovers',
    shortLabel: 'Batch',
    title: 'Cook Once, Eat Twice — chain batch dinners into next-day lunches',
    Icon: RotateCcw
  },
  {
    id: 'quick',
    label: 'Quick ≤25m',
    shortLabel: 'Quick',
    title: 'Prioritize fast meals under 25 minutes total time',
    Icon: Clock
  },
  {
    id: 'comfort',
    label: 'Comfort',
    shortLabel: 'Comfort',
    title: 'Prioritize hearty 80s griddle & comfort food classics',
    Icon: Flame,
    isFilled: true
  },
  {
    id: 'expiring_pantry',
    label: 'Expiring Pantry',
    shortLabel: 'Pantry',
    title: 'Prioritize recipes using pantry items expiring within 7 days',
    Icon: AlertTriangle
  },
  {
    id: 'weekend_slow_burn',
    label: 'Slow Weekends',
    shortLabel: 'Slow Wknd',
    title: 'Put faster meals on weekdays (Mon–Fri) and Slow Burn dishes on Sat–Sun',
    Icon: CalendarClock
  },
  {
    id: 'warm',
    label: 'Warm Meals',
    shortLabel: 'Warm',
    title: 'Favor warm cooked dishes',
    Icon: Flame
  },
  {
    id: 'cold',
    label: 'Cold Meals',
    shortLabel: 'Cold',
    title: 'Favor crisp cold dishes (salads, wraps, sandwiches, poke bowls)',
    Icon: Snowflake
  }
];

interface MarqueeBannerProps {
  plan: WeeklyPlan;
  pantryItems: PantryItem[];
  activePriorities: PlanPriorityFlag[];
  onTogglePriority: (flag: PlanPriorityFlag) => void;
  onClearPriorities: () => void;
  onApplyPriorities: () => void;
  onShuffleAll: () => void;
  onOrganizeByCookTime: () => void;
}

export const MarqueeBanner: React.FC<MarqueeBannerProps> = ({
  plan,
  pantryItems,
  activePriorities,
  onTogglePriority,
  onClearPriorities,
  onApplyPriorities,
  onShuffleAll,
  onOrganizeByCookTime
}) => {
  const [isExpanded, setIsExpanded] = useState<boolean>(false);

  // Calculate stats across active plan days (skip 0-diner meals)
  const urgentItems = getExpiringPantryItems(pantryItems);
  const activeDays = getActiveDays(plan);
  let totalPrepTime = 0;
  let totalMeals = 0;

  activeDays.forEach((day) => {
    const d = plan.days[day];
    if (!d) return;
    const lunchDiners = d.lunch.dinerCount ?? getDefaultDinerCount(day, 'lunch');
    const dinnerDiners = d.dinner.dinerCount ?? getDefaultDinerCount(day, 'dinner');
    if (lunchDiners > 0) {
      totalPrepTime += d.lunch.prepTime + d.lunch.cookTime;
      totalMeals += 1;
    }
    if (dinnerDiners > 0) {
      totalPrepTime += d.dinner.prepTime + d.dinner.cookTime;
      totalMeals += 1;
    }
  });

  const avgMinutesPerMeal = totalMeals > 0 ? Math.round(totalPrepTime / totalMeals) : 0;
  const activeMetaList = activePriorities
    .map((id) => PRIORITY_FLAG_OPTIONS.find((opt) => opt.id === id))
    .filter((item): item is PriorityFlagMeta => Boolean(item));

  return (
    <section className="relative overflow-hidden bg-zinc-900 border-b-4 border-amber-400 text-amber-50">
      {/* 80s Checkerboard Top Strip */}
      <div className="h-2.5 w-full bg-checker-pattern opacity-80 border-b border-zinc-700"></div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 md:py-8">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          {/* Brand & Concept Hero */}
          <div className="space-y-2 max-w-2xl">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-amber-400 font-['Oswald']">
              <span>Flexible 0–2 Diners / Meal · Weekly Planner</span>
            </div>

            <h1 className="text-3xl sm:text-4xl md:text-5xl font-black uppercase tracking-tight font-['Oswald'] text-white drop-shadow-sm">
              EL GORDO <span className="text-amber-400">&</span> EL FLACO
            </h1>
          </div>

          {/* 80s Quick Action Menu Board */}
          <div className="bg-zinc-950 p-3 sm:p-4 rounded-lg border-2 border-red-600/80 shadow-xl lg:w-[28rem] shrink-0 transition-all duration-200">
            <button
              type="button"
              onClick={() => setIsExpanded((prev) => !prev)}
              aria-expanded={isExpanded}
              aria-controls="diner-controls-content"
              className={`w-full flex items-center justify-between gap-2 text-left cursor-pointer group select-none transition-colors ${
                isExpanded ? 'border-b border-zinc-800 pb-3' : ''
              }`}
            >
              <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
                <span className="text-xs uppercase tracking-wider font-bold font-['Oswald'] text-amber-400 flex items-center gap-1.5 group-hover:text-amber-300 transition-colors shrink-0">
                  <Utensils className="w-3.5 h-3.5 text-red-500 shrink-0" />
                  <span>Diner Controls &amp; Priorities</span>
                </span>
                {!isExpanded && activeMetaList.length > 0 && (
                  <div className="hidden sm:flex items-center gap-1 flex-wrap">
                    {activeMetaList.slice(0, 2).map((meta) => (
                      <span
                        key={meta.id}
                        className="px-1.5 py-0.5 text-[10px] bg-amber-400/15 text-amber-300 border border-amber-400/35 rounded font-mono uppercase tracking-wide whitespace-nowrap"
                      >
                        {meta.shortLabel}
                      </span>
                    ))}
                    {activeMetaList.length > 2 && (
                      <span className="px-1.5 py-0.5 text-[10px] bg-red-600/25 text-amber-200 border border-red-500/40 rounded font-mono font-bold whitespace-nowrap">
                        +{activeMetaList.length - 2}
                      </span>
                    )}
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <span className="text-xs font-mono text-zinc-400">Avg {avgMinutesPerMeal}m</span>
                <span className="flex items-center justify-center w-6 h-6 rounded bg-zinc-900 border border-zinc-800 group-hover:border-amber-400/50 group-hover:bg-zinc-800 text-amber-400 transition-colors">
                  {isExpanded ? (
                    <ChevronUp className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5" />
                  )}
                </span>
              </div>
            </button>

            {isExpanded && (
              <div id="diner-controls-content" className="space-y-3.5 pt-3">
                {/* Multi-Select Priority Flags */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs text-zinc-300 font-['Plus_Jakarta_Sans']">
                      Combine priorities ({activePriorities.length} selected):
                    </span>
                    {activePriorities.length > 0 && (
                      <button
                        type="button"
                        onClick={onClearPriorities}
                        className="flex items-center gap-0.5 text-[10px] font-mono uppercase text-zinc-400 hover:text-amber-300 transition-colors cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                        <span>Clear</span>
                      </button>
                    )}
                  </div>

                  <div
                    className="grid grid-cols-2 gap-1.5"
                    role="group"
                    aria-label="Weekly meal plan priorities"
                  >
                    {PRIORITY_FLAG_OPTIONS.map((opt) => {
                      const isSelected = activePriorities.includes(opt.id);
                      const Icon = opt.Icon;
                      const showUrgentBadge = opt.id === 'expiring_pantry' && urgentItems.length > 0;

                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => onTogglePriority(opt.id)}
                          aria-pressed={isSelected}
                          title={opt.title}
                          className={`flex items-center justify-between gap-1.5 px-2 py-1.5 text-[11px] rounded border transition-all cursor-pointer text-left ${
                            isSelected
                              ? 'bg-amber-400 text-zinc-950 font-black border-amber-300 shadow-xs'
                              : 'bg-zinc-900 text-zinc-300 border-zinc-800 hover:bg-zinc-800 hover:text-white font-medium'
                          }`}
                        >
                          <span className="flex items-center gap-1.5 min-w-0">
                            <Icon
                              className={`w-3.5 h-3.5 shrink-0 ${
                                opt.isFilled ? 'fill-current' : ''
                              } ${
                                isSelected
                                  ? 'text-zinc-950'
                                  : opt.id === 'expiring_pantry'
                                  ? 'text-amber-400'
                                  : opt.id === 'cold'
                                  ? 'text-sky-400'
                                  : opt.id === 'warm'
                                  ? 'text-orange-400'
                                  : 'text-zinc-400'
                              }`}
                            />
                            <span className="truncate font-['Oswald'] uppercase tracking-wide">
                              {opt.label}
                            </span>
                          </span>

                          <span className="flex items-center gap-1 shrink-0">
                            {showUrgentBadge && (
                              <span
                                className={`px-1 py-0.2 text-[9px] font-mono font-black rounded ${
                                  isSelected
                                    ? 'bg-red-700 text-white'
                                    : 'bg-red-600/90 text-amber-100'
                                }`}
                              >
                                {urgentItems.length}
                              </span>
                            )}
                            {isSelected && <Check className="w-3 h-3 text-zinc-950 stroke-[3]" />}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Primary Apply + Secondary Utility Actions */}
                <div className="space-y-2 pt-1 border-t border-zinc-800/80">
                  <button
                    type="button"
                    onClick={onApplyPriorities}
                    className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-bold uppercase tracking-wider bg-red-600 hover:bg-red-500 text-white border border-amber-400/70 rounded transition-colors font-['Oswald'] cursor-pointer shadow"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                    <span>
                      {activePriorities.length > 0
                        ? `Generate Plan (${activePriorities.length} ${activePriorities.length === 1 ? 'Priority' : 'Priorities'})`
                        : 'Generate Balanced Plan'}
                    </span>
                  </button>

                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={onOrganizeByCookTime}
                      className="flex items-center justify-center gap-1.5 px-2.5 py-2 text-[11px] font-semibold uppercase tracking-wider bg-zinc-900 hover:bg-zinc-800 text-zinc-200 border border-zinc-700 rounded transition-colors font-['Oswald'] cursor-pointer shadow-sm"
                      title="Rebalance current plan: faster meals on weekdays, slower on weekends"
                    >
                      <Clock className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                      <span className="truncate">Sort by Time</span>
                    </button>

                    <button
                      type="button"
                      onClick={onShuffleAll}
                      className="flex items-center justify-center gap-1.5 px-2.5 py-2 text-[11px] font-semibold uppercase tracking-wider bg-zinc-900 hover:bg-zinc-800 text-zinc-200 border border-zinc-700 rounded transition-colors font-['Oswald'] cursor-pointer shadow-sm"
                    >
                      <Shuffle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                      <span className="truncate">Shuffle Week</span>
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 80s Checkerboard Bottom Strip */}
      <div className="h-2 w-full bg-checker-pattern opacity-80 border-t border-zinc-700"></div>
    </section>
  );
};
