package com.ecole.common.exception;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import jakarta.validation.ConstraintViolation;
import jakarta.validation.ConstraintViolationException;
import jakarta.validation.Path;
import java.util.Set;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.core.MethodParameter;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.MediaType;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.InternalAuthenticationServiceException;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.validation.BeanPropertyBindingResult;
import org.springframework.validation.FieldError;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

class GlobalExceptionHandlerTest {

    private MockMvc mockMvc;

    @BeforeEach
    void setUp() {
        mockMvc = MockMvcBuilders.standaloneSetup(new TestController())
                .setControllerAdvice(
                        new GlobalExceptionHandler(),
                        new DataIntegrityExceptionHandler(),
                        new SecurityExceptionHandler()
                )
                .build();
    }

    @Test
    void notFoundReturns404ProblemDetail() throws Exception {
        mockMvc.perform(get("/test/not-found"))
                .andExpect(status().isNotFound())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.status").value(404))
                .andExpect(jsonPath("$.title").value("Ressource introuvable"))
                .andExpect(jsonPath("$.detail").value("Fili\u00e8re introuvable avec l'ID : 42"))
                .andExpect(jsonPath("$.instance").value("/test/not-found"));
    }

    @Test
    void conflictReturns409ProblemDetail() throws Exception {
        mockMvc.perform(get("/test/conflict"))
                .andExpect(status().isConflict())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.status").value(409))
                .andExpect(jsonPath("$.title").value("Conflit"))
                .andExpect(jsonPath("$.detail").value("Doublon d\u00e9tect\u00e9"))
                .andExpect(jsonPath("$.instance").value("/test/conflict"));
    }

    @Test
    void badRequestExceptionReturns400ProblemDetail() throws Exception {
        mockMvc.perform(get("/test/bad-request"))
                .andExpect(status().isBadRequest())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.title").value("Requ\u00eate invalide"))
                .andExpect(jsonPath("$.detail").value("Param\u00e8tre invalide"))
                .andExpect(jsonPath("$.instance").value("/test/bad-request"));
    }

    @Test
    void illegalArgumentExceptionReturns400ProblemDetail() throws Exception {
        mockMvc.perform(get("/test/illegal-arg"))
                .andExpect(status().isBadRequest())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.title").value("Requ\u00eate invalide"))
                .andExpect(jsonPath("$.detail").value("Argument invalide"))
                .andExpect(jsonPath("$.instance").value("/test/illegal-arg"));
    }

    @Test
    void unauthorizedExceptionReturns401ProblemDetail() throws Exception {
        mockMvc.perform(get("/test/unauthorized"))
                .andExpect(status().isUnauthorized())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.status").value(401))
                .andExpect(jsonPath("$.title").value("Non autoris\u00e9"))
                .andExpect(jsonPath("$.detail").value("Jeton expir\u00e9"))
                .andExpect(jsonPath("$.instance").value("/test/unauthorized"));
    }

    @Test
    void forbiddenExceptionReturns403ProblemDetail() throws Exception {
        mockMvc.perform(get("/test/forbidden"))
                .andExpect(status().isForbidden())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.status").value(403))
                .andExpect(jsonPath("$.title").value("Acc\u00e8s refus\u00e9"))
                .andExpect(jsonPath("$.detail").value("Action interdite"))
                .andExpect(jsonPath("$.instance").value("/test/forbidden"));
    }

    @Test
    void methodArgumentNotValidReturns400WithFieldErrors() throws Exception {
        mockMvc.perform(post("/test/validation")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isBadRequest())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.title").value("Erreur de validation"))
                .andExpect(jsonPath("$.detail").value("Donn\u00e9es de requ\u00eate invalides."))
                .andExpect(jsonPath("$.instance").value("/test/validation"))
                .andExpect(jsonPath("$.errors.email").value("Email invalide"));
    }

    @Test
    void constraintViolationReturns400WithErrors() throws Exception {
        mockMvc.perform(get("/test/constraint-violation"))
                .andExpect(status().isBadRequest())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.title").value("Erreur de validation"))
                .andExpect(jsonPath("$.detail").value("Donn\u00e9es de requ\u00eate invalides."))
                .andExpect(jsonPath("$.instance").value("/test/constraint-violation"))
                .andExpect(jsonPath("$.errors.id").value("doit \u00eatre positif"));
    }

    @Test
    void dataIntegrityViolationReturns409ProblemDetail() throws Exception {
        mockMvc.perform(get("/test/data-integrity"))
                .andExpect(status().isConflict())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.status").value(409))
                .andExpect(jsonPath("$.title").value("Conflit d'int\u00e9grit\u00e9"))
                .andExpect(jsonPath("$.detail").value("Op\u00e9ration impossible : la ressource est li\u00e9e \u00e0 d'autres donn\u00e9es."))
                .andExpect(jsonPath("$.instance").value("/test/data-integrity"));
    }

    @Test
    void authenticationExceptionReturns401DefaultDetail() throws Exception {
        mockMvc.perform(get("/test/auth-bad-credentials"))
                .andExpect(status().isUnauthorized())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.status").value(401))
                .andExpect(jsonPath("$.title").value("\u00c9chec de l'authentification"))
                .andExpect(jsonPath("$.detail").value("Email ou mot de passe invalide."))
                .andExpect(jsonPath("$.instance").value("/test/auth-bad-credentials"));
    }

    @Test
    void authenticationExceptionPreservesOAuth2LocalMessage() throws Exception {
        mockMvc.perform(get("/test/auth-oauth-only"))
                .andExpect(status().isUnauthorized())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.status").value(401))
                .andExpect(jsonPath("$.title").value("\u00c9chec de l'authentification"))
                .andExpect(jsonPath("$.detail").value("Authentification locale impossible pour ce compte OAuth2."))
                .andExpect(jsonPath("$.instance").value("/test/auth-oauth-only"));
    }

    @Test
    void accessDeniedExceptionReturns403ProblemDetail() throws Exception {
        mockMvc.perform(get("/test/access-denied"))
                .andExpect(status().isForbidden())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.status").value(403))
                .andExpect(jsonPath("$.title").value("Acc\u00e8s refus\u00e9"))
                .andExpect(jsonPath("$.detail").value("Vous n'avez pas les permissions n\u00e9cessaires pour effectuer cette action."))
                .andExpect(jsonPath("$.instance").value("/test/access-denied"));
    }

    @RestController
    static class TestController {

        @GetMapping("/test/not-found")
        void notFound() {
            throw ResourceNotFoundException.of("Fili\u00e8re", 42L);
        }

        @GetMapping("/test/conflict")
        void conflict() {
            throw new ConflictException("Doublon d\u00e9tect\u00e9");
        }

        @GetMapping("/test/bad-request")
        void badRequest() {
            throw new BadRequestException("Param\u00e8tre invalide");
        }

        @GetMapping("/test/illegal-arg")
        void illegalArg() {
            throw new IllegalArgumentException("Argument invalide");
        }

        @GetMapping("/test/unauthorized")
        void unauthorized() {
            throw new UnauthorizedException("Jeton expir\u00e9");
        }

        @GetMapping("/test/forbidden")
        void forbidden() {
            throw new ForbiddenException("Action interdite");
        }

        @PostMapping("/test/validation")
        void validation(@RequestBody String payload) throws Exception {
            BeanPropertyBindingResult bindingResult = new BeanPropertyBindingResult(new Object(), "loginRequest");
            bindingResult.addError(new FieldError("loginRequest", "email", "Email invalide"));
            bindingResult.addError(new FieldError("loginRequest", "email", "Second error ignored"));
            MethodParameter parameter = new MethodParameter(
                    TestController.class.getDeclaredMethod("validation", String.class), 0);
            throw new MethodArgumentNotValidException(parameter, bindingResult);
        }

        @GetMapping("/test/constraint-violation")
        void constraintViolation() {
            ConstraintViolation<?> violation = org.mockito.Mockito.mock(ConstraintViolation.class);
            Path path = org.mockito.Mockito.mock(Path.class);
            org.mockito.Mockito.when(path.toString()).thenReturn("id");
            org.mockito.Mockito.when(violation.getPropertyPath()).thenReturn(path);
            org.mockito.Mockito.when(violation.getMessage()).thenReturn("doit \u00eatre positif");
            throw new ConstraintViolationException(Set.of(violation));
        }

        @GetMapping("/test/data-integrity")
        void dataIntegrity() {
            throw new DataIntegrityViolationException("FK constraint");
        }

        @GetMapping("/test/auth-bad-credentials")
        void badCredentials() {
            throw new BadCredentialsException("Bad credentials");
        }

        @GetMapping("/test/auth-oauth-only")
        void oauthOnly() {
            throw new InternalAuthenticationServiceException(
                    "Authentification locale impossible pour ce compte OAuth2."
            );
        }

        @GetMapping("/test/access-denied")
        void accessDenied() {
            throw new AccessDeniedException("Denied");
        }
    }
}