import React, { useState } from 'react';
import { Shuffle, Sparkles, AlertTriangle, Users, Utensils, RotateCcw, Layers, Coffee, Star, Clock, Flame, ChevronDown, ChevronUp } from 'lucide-react';
import { WeeklyPlan, PantryItem, getActiveDays, getDefaultDinerCount } from '../types';
import { getExpiringPantryItems } from '../utils/pantryMatcher';

interface MarqueeBannerProps {
  plan: WeeklyPlan;
  pantryItems: PantryItem[];
  activePreset?: 'favorites' | 'batch_leftovers' | 'quick' | 'comfort' | null;
  onShuffleAll: () => void;
  onPrioritizeExpiring: () => void;
  onApplyPreset: (preset: 'favorites' | 'batch_leftovers' | 'balanced' | 'quick' | 'comfort') => void;
  onAutoBatchLeftovers: () => void;
  onOrganizeByCookTime: () => void;
}

export const MarqueeBanner: React.FC<MarqueeBannerProps> = ({
  plan,
  pantryItems,
  activePreset,
  onShuffleAll,
  onPrioritizeExpiring,
  onApplyPreset,
  onAutoBatchLeftovers,
  onOrganizeByCookTime
}) => {
  const [internalPreset, setInternalPreset] = useState<'favorites' | 'batch_leftovers' | 'quick' | 'comfort' | null>('favorites');
  const [isExpanded, setIsExpanded] = useState<boolean>(false);
  const currentPreset = activePreset !== undefined ? activePreset : internalPreset;

  const handleSelectPreset = (presetId: 'favorites' | 'batch_leftovers' | 'quick' | 'comfort') => {
    setInternalPreset(presetId);
    onApplyPreset(presetId);
  };

  const PRESET_OPTIONS = [
    {
      id: 'favorites' as const,
      label: 'Favorites',
      title: 'Plan curated from your favorite meals',
      Icon: Star,
      isFilled: true
    },
    {
      id: 'batch_leftovers' as const,
      label: 'Leftovers',
      title: 'Cook Once, Eat Twice (Max Leftovers)',
      Icon: RotateCcw,
      isFilled: false
    },
    {
      id: 'quick' as const,
      label: 'Quick 20m',
      title: 'Under 25 Mins',
      Icon: Clock,
      isFilled: false
    },
    {
      id: 'comfort' as const,
      label: 'Comfort',
      title: 'Griddle & Comfort',
      Icon: Flame,
      isFilled: true
    }
  ];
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
          <div className="bg-zinc-950 p-3 sm:p-4 rounded-lg border-2 border-red-600/80 shadow-xl lg:w-96 shrink-0 transition-all duration-200">
            <button
              type="button"
              onClick={() => setIsExpanded((prev) => !prev)}
              aria-expanded={isExpanded}
              aria-controls="diner-controls-content"
              className={`w-full flex items-center justify-between text-left cursor-pointer group select-none transition-colors ${
                isExpanded ? 'border-b border-zinc-800 pb-3' : ''
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-xs uppercase tracking-wider font-bold font-['Oswald'] text-amber-400 flex items-center gap-1.5 group-hover:text-amber-300 transition-colors">
                  <Utensils className="w-3.5 h-3.5 text-red-500 shrink-0" />
                  <span>Diner Controls & Presets</span>
                </span>
                {!isExpanded && currentPreset && (
                  <span className="hidden sm:inline-block px-1.5 py-0.5 text-[10px] bg-amber-400/10 text-amber-300 border border-amber-400/30 rounded font-mono uppercase tracking-wide truncate">
                    {PRESET_OPTIONS.find((p) => p.id === currentPreset)?.label || currentPreset}
                  </span>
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
              <div id="diner-controls-content" className="space-y-4 pt-3">
                {/* Quick Presets Segmented Bar */}
                <div className="space-y-1.5">
                  <span className="text-xs text-zinc-400 block font-['Plus_Jakarta_Sans']">Select Menu Rotation:</span>
                  <div className="grid grid-cols-4 gap-1 p-1 bg-zinc-900 rounded border border-zinc-800" role="tablist">
                    {PRESET_OPTIONS.map((opt) => {
                      const isSelected = currentPreset === opt.id;
                      const Icon = opt.Icon;
                      return (
                        <button
                          key={opt.id}
                          onClick={() => handleSelectPreset(opt.id)}
                          role="tab"
                          aria-selected={isSelected}
                          className={`flex items-center justify-center gap-1 px-1 sm:px-1.5 py-1.5 text-[10.5px] sm:text-[11px] rounded transition-colors cursor-pointer truncate ${
                            isSelected
                              ? 'bg-amber-400 text-zinc-950 font-black shadow-xs border border-amber-300'
                              : 'text-zinc-300 hover:text-white hover:bg-zinc-800/80 font-medium border border-transparent'
                          }`}
                          title={opt.title}
                        >
                          <Icon className={`w-3 h-3 shrink-0 ${opt.isFilled ? 'fill-current' : ''}`} />
                          <span className="truncate">{opt.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Interactive Functional Action Buttons */}
                <div className="space-y-2 pt-1">
                  <button
                    onClick={onAutoBatchLeftovers}
                    className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-bold uppercase tracking-wider bg-teal-600 hover:bg-teal-500 text-white rounded transition-colors font-['Oswald'] cursor-pointer shadow"
                  >
                    <RotateCcw className="w-3.5 h-3.5 text-teal-200" />
                    <span>Cook Once, Eat Twice (Batch Plan)</span>
                  </button>

                  <button
                    onClick={onOrganizeByCookTime}
                    className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-bold uppercase tracking-wider bg-red-600 hover:bg-red-500 text-white rounded transition-colors font-['Oswald'] cursor-pointer shadow"
                    title="Move faster meals to weekdays (Mon–Fri) and slower dishes to the weekend (Sat–Sun)"
                  >
                    <Clock className="w-3.5 h-3.5 text-amber-300" />
                    <span>Quick Weekdays, Slow Weekends</span>
                  </button>

                  <button
                    onClick={onPrioritizeExpiring}
                    className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-bold uppercase tracking-wider bg-amber-500 hover:bg-amber-400 text-zinc-950 rounded transition-colors font-['Oswald'] cursor-pointer shadow"
                  >
                    <AlertTriangle className="w-3.5 h-3.5 text-red-950" />
                    <span>Prioritize Expiring Pantry ({urgentItems.length} Urgent)</span>
                  </button>

                  <button
                    onClick={onShuffleAll}
                    className="w-full flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold uppercase tracking-wider bg-zinc-900 hover:bg-zinc-800 text-zinc-200 border border-zinc-700 rounded transition-colors font-['Oswald'] cursor-pointer shadow-sm"
                  >
                    <Shuffle className="w-3.5 h-3.5 text-amber-400" />
                    <span>Shuffle Week</span>
                  </button>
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
