import type { ReactNode } from "react";
import "./PageHeader.css";

export interface PageHeaderProps {
  title: string;
  subtitle?: string;
  action?: ReactNode;
  titleId?: string;
}

export function PageHeader({
  title,
  subtitle,
  action,
  titleId,
}: PageHeaderProps) {
  return (
    <header className="page-header">
      <div className="page-header__heading">
        <h1 id={titleId} className="page-header__title">
          {title}
        </h1>
        {subtitle ? <p className="page-header__subtitle">{subtitle}</p> : null}
      </div>
      {action ? <div className="page-header__action">{action}</div> : null}
    </header>
  );
}
