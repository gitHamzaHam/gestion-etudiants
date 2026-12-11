package com.ecole.common.exception;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.boot.autoconfigure.AutoConfigurations;
import org.springframework.boot.test.context.FilteredClassLoader;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;
import org.springframework.boot.test.context.runner.WebApplicationContextRunner;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.security.core.AuthenticationException;

class CommonExceptionsAutoConfigurationTest {

    private final AutoConfigurations autoConfigurations = AutoConfigurations.of(
            GlobalExceptionHandler.class,
            DataIntegrityExceptionHandler.class,
            SecurityExceptionHandler.class
    );

    @Test
    void loadsAllHandlersInServletWebApplicationWithFullClasspath() {
        new WebApplicationContextRunner()
                .withConfiguration(autoConfigurations)
                .run(context -> {
                    assertThat(context).hasNotFailed();
                    assertThat(context).hasSingleBean(GlobalExceptionHandler.class);
                    assertThat(context).hasSingleBean(DataIntegrityExceptionHandler.class);
                    assertThat(context).hasSingleBean(SecurityExceptionHandler.class);
                });
    }

    @Test
    void skipsSecurityHandlerWhenSpringSecurityNotOnClasspath() {
        new WebApplicationContextRunner()
                .withConfiguration(autoConfigurations)
                .withClassLoader(new FilteredClassLoader(AuthenticationException.class))
                .run(context -> {
                    assertThat(context).hasNotFailed();
                    assertThat(context).hasSingleBean(GlobalExceptionHandler.class);
                    assertThat(context).hasSingleBean(DataIntegrityExceptionHandler.class);
                    assertThat(context).doesNotHaveBean(SecurityExceptionHandler.class);
                });
    }

    @Test
    void skipsDataIntegrityHandlerWhenSpringTxNotOnClasspath() {
        new WebApplicationContextRunner()
                .withConfiguration(autoConfigurations)
                .withClassLoader(new FilteredClassLoader(DataIntegrityViolationException.class))
                .run(context -> {
                    assertThat(context).hasNotFailed();
                    assertThat(context).hasSingleBean(GlobalExceptionHandler.class);
                    assertThat(context).doesNotHaveBean(DataIntegrityExceptionHandler.class);
                    assertThat(context).hasSingleBean(SecurityExceptionHandler.class);
                });
    }

    @Test
    void skipsAllHandlersInNonWebApplication() {
        new ApplicationContextRunner()
                .withConfiguration(autoConfigurations)
                .run(context -> {
                    assertThat(context).hasNotFailed();
                    assertThat(context).doesNotHaveBean(GlobalExceptionHandler.class);
                    assertThat(context).doesNotHaveBean(DataIntegrityExceptionHandler.class);
                    assertThat(context).doesNotHaveBean(SecurityExceptionHandler.class);
                });
    }
}