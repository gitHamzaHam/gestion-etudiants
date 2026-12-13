import { useNavigate } from "react-router-dom";
import { ContratBadge } from "./ContratBadge";
import { Modal } from "./Modal";
import type { Filiere, Module, Semestre } from "../../types/ecole";
import type { TypeContrat } from "../../types/professeur";
import { formatCountLabel } from "../../utils/formatCount";
import "./EntityRecapModal.css";

export interface ProfesseurRecapItem {
  id: number;
  nomComplet: string;
  email?: string | null;
  typeContrat?: TypeContrat | string | null;
  modules: readonly Module[];
}

interface EntityRecapContext {
  title: string;
  subtitle?: string;
  badgeText?: string;
  typeContrat?: TypeContrat | string;
}

interface BaseEntityRecapModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  context?: EntityRecapContext;
  emptyMessage?: string;
}

export type EntityRecapModalProps =
  | (BaseEntityRecapModalProps & {
      kind: "filieres";
      items: readonly Filiere[];
      semestresByFiliereId?: ReadonlyMap<number, readonly Semestre[]>;
      modulesByFiliereId?: ReadonlyMap<number, readonly Module[]>;
    })
  | (BaseEntityRecapModalProps & {
      kind: "modules";
      items: readonly Module[];
      showSemestre?: boolean;
      showFiliere?: boolean;
      showProfesseur?: boolean;
    })
  | (BaseEntityRecapModalProps & {
      kind: "semestres";
      items: readonly Semestre[];
      modulesBySemestreId?: ReadonlyMap<number, readonly Module[]>;
    })
  | (BaseEntityRecapModalProps & {
      kind: "professeurs";
      items: readonly ProfesseurRecapItem[];
    });

const DEFAULT_EMPTY_MESSAGES: Record<EntityRecapModalProps["kind"], string> = {
  filieres: "Aucune filière trouvée.",
  modules: "Aucun module trouvé.",
  semestres: "Aucun semestre trouvé.",
  professeurs: "Aucun professeur trouvé.",
};

function RecapArrowIcon() {
  return (
    <svg
      className="entity-recap__arrow"
      viewBox="0 0 24 24"
      width="14"
      height="14"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M9 18l6-6-6-6" />
    </svg>
  );
}

export function EntityRecapModal(props: EntityRecapModalProps) {
  const { isOpen, onClose, title, context, emptyMessage, kind, items } = props;
  const navigate = useNavigate();
  const resolvedEmptyMessage = emptyMessage ?? DEFAULT_EMPTY_MESSAGES[kind];

  const handleNavigate = (to: string) => {
    onClose();
    navigate(to);
  };

  const renderContent = () => {
    if (items.length === 0) {
      return (
        <div className="entity-recap__empty" role="status">
          {resolvedEmptyMessage}
        </div>
      );
    }

    if (props.kind === "filieres") {
      return (
        <ul className="entity-recap__list" aria-label={title}>
          {props.items.map((filiere) => {
            const semestresCount = props.semestresByFiliereId?.get(
              filiere.id,
            )?.length;
            const modulesCount = props.modulesByFiliereId?.get(
              filiere.id,
            )?.length;
            return (
              <li
                key={filiere.id}
                className="entity-recap__item entity-recap__item--clickable"
              >
                <button
                  type="button"
                  className="entity-recap__row-btn"
                  onClick={() => handleNavigate(`/filieres?focusId=${filiere.id}`)}
                  aria-label={`Ouvrir la filière ${filiere.nom}`}
                >
                  <span className="entity-recap__item-name">{filiere.nom}</span>
                  <span className="entity-recap__row-end">
                    {semestresCount !== undefined ? (
                      <span className="entity-recap__pill">
                        {formatCountLabel(semestresCount, "semestre")}
                      </span>
                    ) : null}
                    {modulesCount !== undefined ? (
                      <span className="entity-recap__pill entity-recap__pill--accent">
                        {formatCountLabel(modulesCount, "module")}
                      </span>
                    ) : null}
                    <RecapArrowIcon />
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      );
    }

    if (props.kind === "modules") {
      const showSemestre = props.showSemestre ?? true;
      const showFiliere = props.showFiliere ?? true;
      const showProfesseur = props.showProfesseur ?? true;

      return (
        <ul className="entity-recap__list" aria-label={title}>
          {props.items.map((mod) => {
            const profLabel =
              mod.professeurNomComplet ??
              (mod.professeurId != null ? "Professeur assigné" : null);

            return (
              <li key={mod.id} className="entity-recap__item">
                <div className="entity-recap__item-main">
                  <button
                    type="button"
                    className="entity-recap__nav-btn"
                    onClick={() => handleNavigate(`/modules?focusId=${mod.id}`)}
                    aria-label={`Ouvrir le module ${mod.nom}`}
                  >
                    <span className="entity-recap__item-name">{mod.nom}</span>
                    <span className="entity-recap__pill">
                      Coeff. {mod.coefficient}
                    </span>
                    <RecapArrowIcon />
                  </button>
                  {showSemestre && mod.semestreNom ? (
                    mod.semestreId != null ? (
                      <button
                        type="button"
                        className="entity-recap__pill entity-recap__pill-btn"
                        onClick={() =>
                          handleNavigate(`/semestres?focusId=${mod.semestreId}`)
                        }
                        aria-label={`Ouvrir le semestre ${mod.semestreNom}`}
                      >
                        <span>{mod.semestreNom}</span>
                        <RecapArrowIcon />
                      </button>
                    ) : (
                      <span className="entity-recap__pill">
                        {mod.semestreNom}
                      </span>
                    )
                  ) : null}
                  {showFiliere && mod.filiereNom ? (
                    mod.filiereId != null ? (
                      <button
                        type="button"
                        className="entity-recap__pill entity-recap__pill--accent entity-recap__pill-btn"
                        onClick={() =>
                          handleNavigate(`/filieres?focusId=${mod.filiereId}`)
                        }
                        aria-label={`Ouvrir la filière ${mod.filiereNom}`}
                      >
                        <span>{mod.filiereNom}</span>
                        <RecapArrowIcon />
                      </button>
                    ) : (
                      <span className="entity-recap__pill entity-recap__pill--accent">
                        {mod.filiereNom}
                      </span>
                    )
                  ) : null}
                </div>

                {showProfesseur ? (
                  <div className="entity-recap__meta">
                    {profLabel !== null ? (
                      mod.professeurId != null ? (
                        <button
                          type="button"
                          className="entity-recap__prof-btn"
                          onClick={() =>
                            handleNavigate(
                              `/professeurs?focusId=${mod.professeurId}`,
                            )
                          }
                          aria-label={`Ouvrir le professeur ${profLabel}`}
                        >
                          <span className="entity-recap__prof-inline-name">
                            {profLabel}
                          </span>
                          {mod.professeurTypeContrat ? (
                            <ContratBadge
                              typeContrat={mod.professeurTypeContrat}
                              size="sm"
                            />
                          ) : null}
                          <RecapArrowIcon />
                        </button>
                      ) : (
                        <span className="entity-recap__prof-inline">
                          <span className="entity-recap__prof-inline-name">
                            {profLabel}
                          </span>
                          {mod.professeurTypeContrat ? (
                            <ContratBadge
                              typeContrat={mod.professeurTypeContrat}
                              size="sm"
                            />
                          ) : null}
                        </span>
                      )
                    ) : (
                      <span className="entity-recap__muted">Non assigné</span>
                    )}
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      );
    }

    if (props.kind === "semestres") {
      return (
        <ul className="entity-recap__list" aria-label={title}>
          {props.items.map((sem) => {
            const modulesCount =
              props.modulesBySemestreId?.get(sem.id)?.length ??
              sem.modules.length;
            return (
              <li
                key={sem.id}
                className="entity-recap__item entity-recap__item--clickable"
              >
                <button
                  type="button"
                  className="entity-recap__row-btn"
                  onClick={() => handleNavigate(`/semestres?focusId=${sem.id}`)}
                  aria-label={`Ouvrir le semestre ${sem.nom}`}
                >
                  <span className="entity-recap__item-name">{sem.nom}</span>
                  <span className="entity-recap__row-end">
                    <span className="entity-recap__pill entity-recap__pill--accent">
                      {formatCountLabel(modulesCount, "module")}
                    </span>
                    <RecapArrowIcon />
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      );
    }

    return (
      <ul className="entity-recap__list" aria-label={title}>
        {props.items.map((prof) => (
          <li key={prof.id} className="entity-recap__prof-card">
            <button
              type="button"
              className="entity-recap__prof-header entity-recap__prof-header-btn"
              onClick={() => handleNavigate(`/professeurs?focusId=${prof.id}`)}
              aria-label={`Ouvrir le professeur ${prof.nomComplet}`}
            >
              <div className="entity-recap__prof-info">
                <span className="entity-recap__prof-name">
                  {prof.nomComplet}
                </span>
                <span className="entity-recap__prof-email">
                  {prof.email && prof.email.trim() !== ""
                    ? prof.email
                    : "Email non renseigné"}
                </span>
              </div>
              <span className="entity-recap__row-end">
                {prof.typeContrat ? (
                  <ContratBadge typeContrat={prof.typeContrat} size="sm" />
                ) : null}
                <RecapArrowIcon />
              </span>
            </button>

            {prof.modules.length > 0 ? (
              <ul
                className="entity-recap__sublist"
                aria-label={`Modules enseignés par ${prof.nomComplet}`}
              >
                {prof.modules.map((mod) => (
                  <li
                    key={mod.id}
                    className="entity-recap__subitem entity-recap__item--clickable"
                  >
                    <button
                      type="button"
                      className="entity-recap__row-btn"
                      onClick={() => handleNavigate(`/modules?focusId=${mod.id}`)}
                      aria-label={`Ouvrir le module ${mod.nom}`}
                    >
                      <span className="entity-recap__item-name">{mod.nom}</span>
                      <div className="entity-recap__meta">
                        <span className="entity-recap__pill">
                          Coeff. {mod.coefficient}
                        </span>
                        {mod.semestreNom ? (
                          <span className="entity-recap__pill">
                            {mod.semestreNom}
                          </span>
                        ) : null}
                        <RecapArrowIcon />
                      </div>
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
          </li>
        ))}
      </ul>
    );
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={title} size="lg">
      <div className="entity-recap">
        {context ? (
          <div className="entity-recap__summary">
            <div className="entity-recap__summary-info">
              <strong className="entity-recap__summary-title">
                {context.title}
              </strong>
              {context.subtitle ? (
                <span className="entity-recap__summary-subtitle">
                  {context.subtitle}
                </span>
              ) : null}
            </div>
            {context.typeContrat || context.badgeText ? (
              <div className="entity-recap__summary-badges">
                {context.badgeText ? (
                  <span className="entity-recap__pill entity-recap__pill--accent">
                    {context.badgeText}
                  </span>
                ) : null}
                {context.typeContrat ? (
                  <ContratBadge typeContrat={context.typeContrat} />
                ) : null}
              </div>
            ) : null}
          </div>
        ) : null}

        {renderContent()}
      </div>
    </Modal>
  );
}
