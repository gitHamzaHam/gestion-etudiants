package com.ecole.common.exception;

public class ResourceNotFoundException extends RuntimeException {

    public ResourceNotFoundException(String message) {
        super(message);
    }

    public ResourceNotFoundException(String message, Throwable cause) {
        super(message, cause);
    }

    public static ResourceNotFoundException of(String ressource, Long id) {
        return new ResourceNotFoundException(ressource + " introuvable avec l'ID : " + id);
    }
}