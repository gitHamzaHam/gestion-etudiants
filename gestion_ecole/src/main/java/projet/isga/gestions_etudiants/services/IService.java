package projet.isga.gestions_etudiants.services;

import java.util.List;

/**
 * Contrat CRUD commun.
 *
 * @param <T>  type de l'entité
 * @param <ID> type de la clé primaire
 */
public interface IService<T, ID> {

    /** @throws IllegalArgumentException si les données sont invalides (400) ; ConflictException si doublon (409). */
    T ajouter(T entity);

    List<T> listerTout();

    /** @throws projet.isga.gestions_etudiants.exceptions.ResourceNotFoundException si l'ID n'existe pas (404). */
    T trouverParId(ID id);

    /** @throws projet.isga.gestions_etudiants.exceptions.ResourceNotFoundException si l'ID n'existe pas (404). */
    T modifier(ID id, T entity);

    /** @throws projet.isga.gestions_etudiants.exceptions.ResourceNotFoundException si l'ID n'existe pas (404). */
    void supprimer(ID id);
}
