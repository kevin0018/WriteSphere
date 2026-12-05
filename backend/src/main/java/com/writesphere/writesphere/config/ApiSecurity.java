package com.writesphere.writesphere.config;

import com.writesphere.writesphere.user.application.AccountStore;
import com.writesphere.writesphere.user.application.PasswordHash;
import com.writesphere.writesphere.user.domain.Account;
import com.writesphere.writesphere.user.infrastructure.SessionAccount;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.crypto.password.Pbkdf2PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.csrf.HttpSessionCsrfTokenRepository;
import org.springframework.security.web.webauthn.management.WebAuthnRelyingPartyOperations;
import org.springframework.transaction.PlatformTransactionManager;

@Configuration
public class ApiSecurity {
    @Bean
    SecurityFilterChain apiFilterChain(HttpSecurity http, UserDetailsService accounts,
                                       WebAuthnRelyingPartyOperations passkeyOperations, JdbcClient jdbc,
                                       PlatformTransactionManager transactions,
                                       @Value("${writesphere.api-docs.enabled}") boolean apiDocsEnabled) throws Exception {
        var csrfTokens = new HttpSessionCsrfTokenRepository();
        PasskeyLogin.configure(http, accounts, passkeyOperations, csrfTokens, jdbc, transactions);
        return http.authorizeHttpRequests(requests -> {
                    if (apiDocsEnabled) {
                        String[] docs = {"/swagger-ui.html", "/swagger-ui/**", "/v3/api-docs",
                                "/v3/api-docs.yaml", "/v3/api-docs/swagger-config"};
                        requests.requestMatchers(HttpMethod.GET, docs).permitAll()
                                .requestMatchers(HttpMethod.HEAD, docs).permitAll();
                    }
                    requests.requestMatchers(HttpMethod.GET, "/api/public/**", "/api/session", "/api/csrf").permitAll()
                        .requestMatchers(HttpMethod.POST, "/api/accounts", "/api/session/login",
                                PasskeyLogin.OPTIONS, PasskeyLogin.VERIFY).permitAll()
                        .requestMatchers("/error").permitAll()
                        .requestMatchers("/api/moderation/**").hasRole("MODERATOR")
                        .anyRequest().authenticated();
                })
                .csrf(csrf -> csrf.csrfTokenRepository(csrfTokens))
                .exceptionHandling(errors -> errors.authenticationEntryPoint(
                        (request, response, failure) -> response.setStatus(401)))
                .formLogin(login -> login.loginProcessingUrl("/api/session/login")
                        .usernameParameter("email")
                        .successHandler((request, response, authentication) -> response.setStatus(204))
                        .failureHandler((request, response, failure) -> response.setStatus(401)))
                .logout(logout -> logout.logoutUrl("/api/session/logout")
                        .logoutSuccessHandler((request, response, authentication) -> response.setStatus(204)))
                .requestCache(cache -> cache.disable())
                .build();
    }

    @Bean
    PasswordEncoder passwordEncoder() {
        return Pbkdf2PasswordEncoder.defaultsForSpringSecurity_v5_8();
    }

    @Bean
    PasswordHash passwordHash(PasswordEncoder encoder) {
        return encoder::encode;
    }

    @Bean
    UserDetailsService userDetailsService(AccountStore accounts) {
        return email -> accounts.findByEmail(Account.normalize(email))
                .map(SessionAccount::new)
                .orElseThrow(() -> new UsernameNotFoundException("Unknown account"));
    }
}
