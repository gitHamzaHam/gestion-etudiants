import {
  accreditationApi,
  filiereApi,
  moduleApi,
  semestreApi,
} from "../api/ecoleApi";
import { ConnectionStatusBanner } from "../components/common/ConnectionStatusBanner";
import { PageHeader } from "../components/ui/PageHeader";
import { useApiResource } from "../hooks/useApiResource";
import "./PageShell.css";

export function DashboardPage() {
  const accreditationsCheck = useApiResource((signal) =>
    accreditationApi.getAll(signal),
  );
  const filieresCheck = useApiResource((signal) => filiereApi.getAll(signal));
  const semestresCheck = useApiResource((signal) =>
    semestreApi.getAll(signal),
  );
  const modulesCheck = useApiResource((signal) => moduleApi.getAll(signal));

  return (
    <section className="page-shell" aria-labelledby="dashboard-title">
      <PageHeader
        title="Tableau de bord"
        subtitle="Vue d'ensemble et vérification de la connectivité avec le service Gestion École via la passerelle API."
        titleId="dashboard-title"
      />

      <div className="page-shell__card">
        <h2 className="page-shell__card-title">
          Architecture académique prête
        </h2>
        <p className="page-shell__subtitle">
          Utilisez la navigation latérale pour accéder aux espaces
          Accréditations, Filières, Semestres et Modules. Les modules de gestion
          détaillée seront ajoutés dans les prochaines étapes.
        </p>
      </div>

      <div className="dashboard-grid">
        <article className="dashboard-card">
          <div className="dashboard-card__header">
            <h2 className="dashboard-card__title">Accréditations</h2>
            <span className="dashboard-card__endpoint">/api/accreditations</span>
          </div>
          <ConnectionStatusBanner
            label="Accréditations"
            state={accreditationsCheck}
          />
        </article>

        <article className="dashboard-card">
          <div className="dashboard-card__header">
            <h2 className="dashboard-card__title">Filières</h2>
            <span className="dashboard-card__endpoint">/api/filieres</span>
          </div>
          <ConnectionStatusBanner label="Filières" state={filieresCheck} />
        </article>

        <article className="dashboard-card">
          <div className="dashboard-card__header">
            <h2 className="dashboard-card__title">Semestres</h2>
            <span className="dashboard-card__endpoint">/api/semestres</span>
          </div>
          <ConnectionStatusBanner label="Semestres" state={semestresCheck} />
        </article>

        <article className="dashboard-card">
          <div className="dashboard-card__header">
            <h2 className="dashboard-card__title">Modules</h2>
            <span className="dashboard-card__endpoint">/api/modules</span>
          </div>
          <ConnectionStatusBanner label="Modules" state={modulesCheck} />
        </article>
      </div>
    </section>
  );
}
