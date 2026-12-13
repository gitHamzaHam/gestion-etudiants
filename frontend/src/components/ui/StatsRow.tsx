import type { ReactNode } from "react";
import "./StatsRow.css";

export interface StatCardItem {
  id: string;
  label: string;
  value: string | number;
  hint?: string;
  icon?: ReactNode;
  tone?: "default" | "accent";
}

export interface StatsRowProps {
  items: readonly StatCardItem[];
  isLoading?: boolean;
  ariaLabel?: string;
}

export function StatsRow({
  items,
  isLoading = false,
  ariaLabel,
}: StatsRowProps) {
  return (
    <section
      className="stats-row"
      aria-label={ariaLabel}
      aria-busy={isLoading || undefined}
    >
      <div className="stats-row__grid">
        {items.map((item) => {
          const isAccent = item.tone === "accent";
          const cardClassName = isAccent
            ? "stats-card stats-card--accent"
            : "stats-card";

          return (
            <article key={item.id} className={cardClassName}>
              <div className="stats-card__content">
                <span className="stats-card__label">{item.label}</span>
                <span className="stats-card__value">
                  {isLoading ? "—" : item.value}
                </span>
                {item.hint && !isLoading ? (
                  <span className="stats-card__hint">{item.hint}</span>
                ) : null}
              </div>
              {item.icon !== undefined ? (
                <span className="stats-card__icon" aria-hidden="true">
                  {item.icon}
                </span>
              ) : null}
            </article>
          );
        })}
      </div>
    </section>
  );
}
