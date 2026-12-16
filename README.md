# Administration d'école — Gestion Académique

> **Statut : En cours de développement (Work in Progress)**

## Description

Plateforme de gestion académique basée sur une architecture microservices Spring Boot et une interface d'administration React/TypeScript.
Elle couvre la gestion des accréditations, filières, semestres, modules, professeurs et affectations d'enseignement.
L'ensemble des échanges est sécurisé par une authentification JWT centralisée et exposé via une passerelle API unique.

## Stack technique

- **Backend :** Java `21`, Spring Boot `4.1.1` (`common-exceptions`, `gestion_ecole`, `gestion_profs`) et `4.1.2` (`eureka.srv`, `gateway`, `auth-service`, `gestion_enseignement`), Spring Cloud `2025.1.4` (Gateway WebFlux, Netflix Eureka, OpenFeign, LoadBalancer), Spring Security & JJWT `0.13.0`, SpringDoc OpenAPI `3.2.1`, gestion d'erreurs RFC 9457 (`common-exceptions`).
- **Frontend :** React `19.3.1`, React Router `7.18.7`, TypeScript `~7.0.2`, Vite `8.4.0`, Axios `1.22.0`, Oxlint `1.94.0`.
- **Base de données & Messagerie :** MySQL (`mysql-connector-j`, une base par service : `auth_db`, `gestion_ecole_db`, `gestion_profs_db`, `enseignement_db`), Apache Kafka (`spring-kafka` déclaré dans `gestion_ecole`, en cours d'intégration).

## Architecture

- **`eureka.srv` (port `8761`) :** Serveur de découverte de services Netflix Eureka permettant l'enregistrement et la localisation dynamique des microservices.
- **`gateway` (port `8888`) :** Passerelle API Spring Cloud Gateway (WebFlux) assurant le routage et le filtrage centralisé des requêtes vers les services.
- **`auth-service` (port `8084`) :** Service d'authentification et d'autorisation gérant les utilisateurs et l'émission/validation de jetons JWT.
- **`gestion_ecole` (port `8080`) :** Microservice métier chargé de la gestion des accréditations, filières, semestres et modules.
- **`gestion_profs` (port `8081`) :** Microservice métier dédié à la gestion des professeurs.
- **`gestion_enseignement` (port `8082`) :** Microservice orchestrant les affectations d'enseignement entre modules et professeurs via OpenFeign.
- **`common-exceptions` :** Bibliothèque partagée fournissant la gestion standardisée des exceptions et réponses d'erreur au format RFC 9457.
- **`frontend` :** Application web d'administration développée avec React, TypeScript et Vite.

## Avancement

- [x] Architecture microservices (Eureka, API Gateway, services métiers)
- [x] API REST et persistance MySQL
- [x] Interface React/TypeScript (Dashboard, Accréditations, Filières, Semestres, Modules, Professeurs) pas de version finale.
- [ ] Intégration événementielle avec Apache Kafka (prochaine étape)
- [ ] Tests et déploiement Docker
