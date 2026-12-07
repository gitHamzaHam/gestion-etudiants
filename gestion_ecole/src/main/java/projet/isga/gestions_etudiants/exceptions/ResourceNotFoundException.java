package projet.isga.gestions_etudiants.exceptions;


public class ResourceNotFoundException extends RuntimeException {

    public ResourceNotFoundException(String message) {
        super(message);
    }

    public static ResourceNotFoundException of(String ressource, Long id) {
        return new ResourceNotFoundException(ressource + " introuvable avec l'ID : " + id);
    }
}
