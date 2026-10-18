package projet.isga.gestions_etudiants.services;

import java.util.List;

// T représente le type d'entité (Filiere, Etudiant...)
// ID représente le type de la clé primaire (Long)
public interface IService<T, ID> {
    T ajouter(T entity);
    List<T> listerTout();
    T trouverParId(ID id);
    T modifier(T entity);
    void supprimer(ID id);
}