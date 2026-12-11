import type { Category } from '../api/types';

/** Display label and colour treatment for each category. */
export const CATEGORY_STYLES: Record<Category, { label: string; badge: string; stub: string }> = {
  concert: { label: 'Concert', badge: 'bg-rose-100 text-rose-800', stub: 'from-rose-500 to-orange-400' },
  conference: { label: 'Conference', badge: 'bg-sky-100 text-sky-800', stub: 'from-sky-600 to-cyan-400' },
  sports: { label: 'Sports', badge: 'bg-emerald-100 text-emerald-800', stub: 'from-emerald-600 to-lime-400' },
  theatre: { label: 'Theatre', badge: 'bg-violet-100 text-violet-800', stub: 'from-violet-600 to-fuchsia-400' },
  comedy: { label: 'Comedy', badge: 'bg-amber-100 text-amber-800', stub: 'from-amber-500 to-yellow-300' },
  festival: { label: 'Festival', badge: 'bg-fuchsia-100 text-fuchsia-800', stub: 'from-fuchsia-600 to-pink-400' },
  other: { label: 'Other', badge: 'bg-stone-200 text-stone-700', stub: 'from-stone-600 to-stone-400' },
};

