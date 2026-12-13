import { useId } from "react";
import "./FilterBar.css";

export interface FilterSelectOption {
  value: string;
  label: string;
}

export interface FilterSelectConfig {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: readonly FilterSelectOption[];
  placeholder?: string;
  disabled?: boolean;
}

export interface FilterBarProps {
  searchValue?: string;
  onSearchChange?: (value: string) => void;
  searchLabel?: string;
  searchPlaceholder?: string;
  selects?: readonly FilterSelectConfig[];
  onReset?: () => void;
  hasActiveFilters?: boolean;
  resetLabel?: string;
  ariaLabel?: string;
}

export function FilterBar({
  searchValue = "",
  onSearchChange,
  searchLabel = "Rechercher",
  searchPlaceholder = "Rechercher par nom…",
  selects,
  onReset,
  hasActiveFilters,
  resetLabel = "Réinitialiser",
  ariaLabel,
}: FilterBarProps) {
  const searchId = useId();
  const isFilterActive =
    hasActiveFilters ??
    (searchValue.trim() !== "" ||
      Boolean(selects?.some((select) => select.value !== "")));

  return (
    <form
      className="filter-bar"
      role="search"
      aria-label={ariaLabel ?? "Filtres de recherche"}
      onSubmit={(e) => e.preventDefault()}
    >
      {onSearchChange !== undefined ? (
        <div className="filter-bar__field filter-bar__field--search">
          <label htmlFor={searchId} className="filter-bar__label">
            {searchLabel}
          </label>
          <input
            id={searchId}
            type="search"
            className="filter-bar__input"
            value={searchValue}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={searchPlaceholder}
          />
        </div>
      ) : null}

      {selects?.map((select) => (
        <div key={select.id} className="filter-bar__field">
          <label htmlFor={select.id} className="filter-bar__label">
            {select.label}
          </label>
          <select
            id={select.id}
            className="filter-bar__select"
            value={select.value}
            onChange={(e) => select.onChange(e.target.value)}
            disabled={select.disabled}
          >
            <option value="">{select.placeholder ?? "Tous"}</option>
            {select.options.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
      ))}

      {onReset !== undefined ? (
        <div className="filter-bar__actions">
          <button
            type="button"
            className="filter-bar__reset"
            onClick={onReset}
            disabled={!isFilterActive}
          >
            {resetLabel}
          </button>
        </div>
      ) : null}
    </form>
  );
}
