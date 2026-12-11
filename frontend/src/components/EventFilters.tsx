import { useState, type FormEvent, type ReactNode } from 'react';
import { CATEGORIES, type SearchFilters } from '../api/types';
import { CATEGORY_STYLES } from '../lib/categories';
import { SearchIcon } from './icons';
import { Button, inputClass } from './ui';

export type Filters = Required<SearchFilters>;

export const EMPTY_FILTERS: Filters = {
  q: '',
  name: '',
  venue: '',
  category: '',
  from: '',
  to: '',
  minPrice: '',
  maxPrice: '',
};

export const hasFilters = (filters: SearchFilters) =>
  Object.values(filters).some((v) => typeof v === 'string' && v.trim() !== '');

interface EventFiltersProps {
  applied: Filters;
  onApply: (filters: Filters) => void;
}

/** Search box, advanced filters and one-click category chips. */
export function EventFilters({ applied, onApply }: EventFiltersProps) {
  const [draft, setDraft] = useState(applied);
  const [showMore, setShowMore] = useState(false);

  const set = (key: keyof SearchFilters) => (e: { target: { value: string } }) =>
    setDraft((d) => ({ ...d, [key]: e.target.value }));

  const submit = (e: FormEvent) => {
    e.preventDefault();
    onApply(draft);
  };

  const pickCategory = (category: Filters['category']) => {
    const next = { ...draft, category };
    setDraft(next);
    onApply(next);
  };

  const clear = () => {
    setDraft(EMPTY_FILTERS);
    onApply(EMPTY_FILTERS);
  };

  return (
    <div className="space-y-4">
      <form onSubmit={submit} className="rounded-3xl bg-white p-3 shadow-lg shadow-stone-300/30 ring-1 ring-stone-200">
        <div className="flex flex-col gap-2 md:flex-row">
          <div className="relative flex-1">
            <SearchIcon className="pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-stone-400" />
            <input
              aria-label="Search events"
              placeholder="Search by event, venue or code…"
              className={`${inputClass} py-3 pl-11 shadow-none ring-0`}
              value={draft.q}
              onChange={set('q')}
            />
          </div>
          <div className="flex gap-2">
            <Button
              variant="ghost"
              onClick={() => setShowMore((s) => !s)}
              aria-expanded={showMore}
              aria-controls="advanced-filters"
            >
              {showMore ? 'Fewer filters' : 'More filters'}
            </Button>
            <Button type="submit" className="flex-1 px-6 md:flex-none">
              Search
            </Button>
          </div>
        </div>

        <div
          id="advanced-filters"
          className={`${showMore ? 'grid' : 'hidden'} gap-3 border-t border-stone-100 p-2 pt-4 sm:grid-cols-2 lg:grid-cols-6`}
        >
          <FilterField label="Category" id="f-category">
            <select id="f-category" className={inputClass} value={draft.category} onChange={set('category')}>
              <option value="">All categories</option>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {CATEGORY_STYLES[c].label}
                </option>
              ))}
            </select>
          </FilterField>
          <FilterField label="Venue" id="f-venue">
            <input id="f-venue" className={inputClass} value={draft.venue} onChange={set('venue')} placeholder="Any venue" />
          </FilterField>
          <FilterField label="From" id="f-from">
            <input id="f-from" type="date" className={inputClass} value={draft.from} onChange={set('from')} />
          </FilterField>
          <FilterField label="To" id="f-to">
            <input id="f-to" type="date" className={inputClass} value={draft.to} onChange={set('to')} />
          </FilterField>
          <FilterField label="Min price (₹)" id="f-min">
            <input id="f-min" type="number" min="0" className={inputClass} value={draft.minPrice} onChange={set('minPrice')} />
          </FilterField>
          <FilterField label="Max price (₹)" id="f-max">
            <input id="f-max" type="number" min="0" className={inputClass} value={draft.maxPrice} onChange={set('maxPrice')} />
          </FilterField>
        </div>
      </form>

      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Quick filters">
        <Chip active={applied.category === ''} onClick={() => pickCategory('')}>
          All
        </Chip>
        {CATEGORIES.map((c) => (
          <Chip key={c} active={applied.category === c} onClick={() => pickCategory(c)}>
            {CATEGORY_STYLES[c].label}
          </Chip>
        ))}
        {hasFilters(applied) && (
          <button type="button" onClick={clear} className="ml-1 text-sm font-semibold text-brand-600 hover:underline">
            Clear filters
          </button>
        )}
      </div>
    </div>
  );
}

function FilterField({ label, id, children }: { label: string; id: string; children: ReactNode }) {
  return (
    <div className="space-y-1">
      <label htmlFor={id} className="text-xs font-semibold tracking-wide text-stone-500 uppercase">
        {label}
      </label>
      {children}
    </div>
  );
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`rounded-full px-3.5 py-1.5 text-sm font-medium transition ${
        active ? 'bg-ink text-white' : 'bg-white text-stone-700 ring-1 ring-stone-200 hover:ring-stone-400'
      }`}
    >
      {children}
    </button>
  );
}
