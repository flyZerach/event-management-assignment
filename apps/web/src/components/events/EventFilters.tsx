import type { FormEvent } from "react";
import type { EventFilters as EventFilterValues } from "../../lib/api";

interface EventFiltersProps {
  value: EventFilterValues;
  loading: boolean;
  onChange(key: keyof EventFilterValues, value: string): void;
  onSubmit(event: FormEvent<HTMLFormElement>): void;
  onClear(): void;
}

export default function EventFilters({ value, loading, onChange, onSubmit, onClear }: EventFiltersProps) {
  return (
    <form className="filters-panel" onSubmit={onSubmit} aria-label="Search and filter events">
      <div className="filters-grid">
        <div className="form-field">
          <label htmlFor="filter-name">Event name</label>
          <input id="filter-name" onChange={(event) => onChange("name", event.target.value)} placeholder="Try ‘jazz’" value={value.name} />
        </div>
        <div className="form-field">
          <label htmlFor="filter-venue">Venue</label>
          <input id="filter-venue" onChange={(event) => onChange("venue", event.target.value)} placeholder="A place or city" value={value.venue} />
        </div>
        <div className="form-field">
          <label htmlFor="filter-category">Category</label>
          <select id="filter-category" onChange={(event) => onChange("category", event.target.value)} value={value.category}>
            <option value="">All categories</option>
            <option value="concert">Concert</option>
            <option value="conference">Conference</option>
            <option value="sports">Sports</option>
            <option value="theatre">Theatre</option>
          </select>
        </div>
        <div className="filter-pair">
          <div className="form-field">
            <label htmlFor="filter-date-from">Date from</label>
            <input id="filter-date-from" onChange={(event) => onChange("dateFrom", event.target.value)} type="date" value={value.dateFrom} />
          </div>
          <div className="form-field">
            <label htmlFor="filter-date-to">Date to</label>
            <input id="filter-date-to" onChange={(event) => onChange("dateTo", event.target.value)} type="date" value={value.dateTo} />
          </div>
        </div>
        <div className="filter-pair">
          <div className="form-field">
            <label htmlFor="filter-min-price">Min price</label>
            <input id="filter-min-price" min="0" onChange={(event) => onChange("minPrice", event.target.value)} placeholder="Any" step="0.01" type="number" value={value.minPrice} />
          </div>
          <div className="form-field">
            <label htmlFor="filter-max-price">Max price</label>
            <input id="filter-max-price" min="0" onChange={(event) => onChange("maxPrice", event.target.value)} placeholder="Any" step="0.01" type="number" value={value.maxPrice} />
          </div>
        </div>
        <div className="filter-actions">
          <button className="button-primary" disabled={loading} type="submit">{loading ? "Searching…" : "Search events"}</button>
          <button className="button-quiet" disabled={loading} onClick={onClear} type="button">Clear filters</button>
        </div>
      </div>
    </form>
  );
}
