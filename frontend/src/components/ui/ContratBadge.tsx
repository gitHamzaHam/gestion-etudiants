import type { TypeContrat } from "../../types/professeur";
import "./ContratBadge.css";

export type ContratBadgeProps = {
  typeContrat: TypeContrat | string;
  size?: "default" | "sm";
};

export function ContratBadge({
  typeContrat,
  size = "default",
}: ContratBadgeProps) {
  let label = typeContrat;
  let title: string | undefined;
  let variantClass = "contrat-badge--neutral";

  if (typeContrat === "PERMANENT") {
    label = "Permanent";
    title = "Permanent à l'établissement";
    variantClass = "contrat-badge--permanent";
  } else if (typeContrat === "TEMPORAIRE") {
    label = "Temporaire";
    title = "Temporaire";
    variantClass = "contrat-badge--temporaire";
  }

  const classes = [
    "contrat-badge",
    variantClass,
    size === "sm" ? "contrat-badge--sm" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <span className={classes} title={title}>
      {label}
    </span>
  );
}
