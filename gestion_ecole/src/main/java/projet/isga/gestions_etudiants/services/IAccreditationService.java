package projet.isga.gestions_etudiants.services;

import projet.isga.gestions_etudiants.dtos.AccreditationCascadeRequest;
import projet.isga.gestions_etudiants.dtos.AccreditationCascadeResponse;
import projet.isga.gestions_etudiants.entities.Accreditation;

import java.util.List;

public interface IAccreditationService extends IService<Accreditation, Long>{

    List<Accreditation> trouverParNom(String nom);

    boolean existsByNom(String nom);

    AccreditationCascadeResponse createCascade(AccreditationCascadeRequest request);
}