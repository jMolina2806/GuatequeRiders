package com.guatequeriders.api;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.guatequeriders.api.auth.security.*;
import com.guatequeriders.api.users.model.*;
import com.guatequeriders.api.users.repository.UserRepository;
import com.guatequeriders.api.notifications.model.EmailNotification;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.event.ApplicationEvents;
import org.springframework.test.context.event.RecordApplicationEvents;
import org.springframework.test.web.servlet.MockMvc;
import java.time.*;
import java.util.*;
import java.util.concurrent.*;
import java.util.regex.Pattern;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(properties = {
    "spring.datasource.url=${TEST_POSTGRES_URL:jdbc:h2:mem:accountsecurity;MODE=PostgreSQL;DB_CLOSE_DELAY=-1;DATABASE_TO_LOWER=TRUE}",
    "spring.datasource.driver-class-name=${TEST_POSTGRES_DRIVER:org.h2.Driver}",
    "spring.datasource.username=${TEST_POSTGRES_USER:sa}", "spring.datasource.password=${TEST_POSTGRES_PASSWORD:}",
    "spring.jpa.hibernate.ddl-auto=create-drop", "spring.flyway.enabled=false", "app.mail.enabled=false",
    "app.mail.public-url=https://guatequeriders.example", "app.rate-limit.enabled=false"
})
@AutoConfigureMockMvc
@RecordApplicationEvents
class AccountSecurityIntegrationTest {
    @Autowired AccountSecurityService security;
    @Autowired AccountTokenRepository tokens;
    @Autowired UserRepository users;
    @Autowired PasswordEncoder passwords;
    @Autowired JwtService jwt;
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired ApplicationEvents events;

    User user(Role role) {
        String name = "account-" + UUID.randomUUID();
        User user = new User(null, name, name + "@example.test", passwords.encode("old-password-123"), role, LocalDateTime.now());
        user.setMemberNumber("M-" + UUID.randomUUID().toString().substring(0, 10));
        user.setMembershipActive(true);
        return users.save(user);
    }
    String lastToken() {
        String html = events.stream(EmailNotification.class).filter(e -> e.htmlBody().contains("#token="))
                .reduce((a, b) -> b).orElseThrow().htmlBody();
        var matcher = Pattern.compile("#token=([A-Za-z0-9_-]{43})").matcher(html);
        assertTrue(matcher.find());
        return matcher.group(1);
    }
    String auth(User user) { return jwt.generateToken(user.getId(), user.getRole().name(), user.getSessionVersion()); }
    void postToken(String path, String token, int status) throws Exception {
        mvc.perform(post("/api/auth/" + path).contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(Map.of("token", token))))
                .andExpect(status().is(status));
    }

    @Test void verificationStoresOnlyHashAndIsSingleUseAndPurposeBound() throws Exception {
        User user = user(Role.USER);
        security.requestVerification(user.getId());
        String raw = lastToken();
        AccountToken stored = tokens.findById(user.getId() + ":VERIFY").orElseThrow();
        assertEquals(64, stored.tokenHash.length());
        assertNotEquals(raw, stored.tokenHash);
        assertEquals(Duration.ofHours(24), Duration.between(stored.issuedAt, stored.expiresAt));
        assertThrows(IllegalArgumentException.class, () -> security.reset(raw, "new-password-123"));
        postToken("verify-email", raw, 200);
        postToken("verify-email", raw, 400);
        User updated = users.findById(user.getId()).orElseThrow();
        assertNotNull(updated.getEmailVerifiedAt());
        assertEquals(user.getMemberNumber(), updated.getMemberNumber());
        assertEquals(user.getRole(), updated.getRole());
        assertTrue(updated.isMembershipActive());
    }

    @Test void resendInvalidatesOldLinkAndLimitsRequestsIncludingAfterConsumption() {
        User user = user(Role.USER);
        security.requestVerification(user.getId());
        String old = lastToken();
        security.requestVerification(user.getId());
        assertEquals(1, tokens.findById(user.getId() + ":VERIFY").orElseThrow().requestCount);
        AccountToken stored = tokens.findById(user.getId() + ":VERIFY").orElseThrow();
        stored.issuedAt = stored.issuedAt.minusMinutes(2);
        tokens.save(stored);
        security.requestVerification(user.getId());
        String fresh = lastToken();
        assertNotEquals(old, fresh);
        assertThrows(IllegalArgumentException.class, () -> security.verify(old));
        stored = tokens.findById(user.getId() + ":VERIFY").orElseThrow();
        stored.expiresAt = LocalDateTime.now(ZoneOffset.UTC).minusSeconds(1);
        stored.issuedAt = stored.issuedAt.minusMinutes(2);
        stored.requestCount = 5;
        tokens.save(stored);
        assertThrows(IllegalArgumentException.class, () -> security.verify(fresh));
        security.requestVerification(user.getId());
        assertEquals(5, tokens.findById(user.getId() + ":VERIFY").orElseThrow().requestCount);
    }

    @Test void resetInvalidatesAllPreviousSessionsAndDoesNotVerifyEmailOrChangeMembership() throws Exception {
        User user = user(Role.ADMIN);
        String oldSession = auth(user);
        mvc.perform(get("/api/auth/me").header("Authorization", "Bearer " + oldSession))
                .andExpect(status().isOk()).andExpect(jsonPath("$.emailVerified").value(false));
        security.requestReset(user.getEmail().toUpperCase(Locale.ROOT));
        String raw = lastToken();
        AccountToken stored = tokens.findById(user.getId() + ":RESET").orElseThrow();
        assertEquals(Duration.ofMinutes(30), Duration.between(stored.issuedAt, stored.expiresAt));
        mvc.perform(post("/api/auth/reset-password").contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(Map.of("token", raw, "password", "new-password-123"))))
                .andExpect(status().isOk());
        assertThrows(IllegalArgumentException.class, () -> security.reset(raw, "another-password"));
        User updated = users.findById(user.getId()).orElseThrow();
        assertTrue(passwords.matches("new-password-123", updated.getPassword()));
        assertNull(updated.getEmailVerifiedAt());
        assertEquals(Role.ADMIN, updated.getRole());
        assertEquals(user.getMemberNumber(), updated.getMemberNumber());
        mvc.perform(get("/api/auth/me").header("Authorization", "Bearer " + oldSession)).andExpect(status().isUnauthorized());
        mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(Map.of("username", user.getUsername(), "password", "new-password-123"))))
                .andExpect(status().isOk()).andExpect(jsonPath("$.user.role").value("ADMIN"));
        mvc.perform(get("/api/auth/me").header("Authorization", "Bearer " + auth(updated))).andExpect(status().isOk());
    }

    @Test void expiredResetAndInvalidPasswordDoNotConsumeUsableToken() {
        User user = user(Role.USER);
        security.requestReset(user.getEmail());
        String raw = lastToken();
        assertThrows(IllegalArgumentException.class, () -> security.reset(raw, "short"));
        assertThrows(IllegalArgumentException.class, () -> security.reset(raw, "ñ".repeat(40)));
        assertNull(tokens.findById(user.getId() + ":RESET").orElseThrow().consumedAt);
        AccountToken stored = tokens.findById(user.getId() + ":RESET").orElseThrow();
        stored.expiresAt = LocalDateTime.now(ZoneOffset.UTC).minusSeconds(1);
        tokens.save(stored);
        assertThrows(IllegalArgumentException.class, () -> security.reset(raw, "valid-password-123"));
        assertEquals(0, users.findById(user.getId()).orElseThrow().getSessionVersion());
    }

    @Test void concurrentConsumptionHasExactlyOneWinner() throws Exception {
        User user = user(Role.USER);
        security.requestVerification(user.getId());
        String raw = lastToken();
        ExecutorService executor = Executors.newFixedThreadPool(2);
        CountDownLatch start = new CountDownLatch(1);
        Callable<Boolean> attempt = () -> {
            start.await();
            try { security.verify(raw); return true; }
            catch (IllegalArgumentException ex) { return false; }
        };
        try {
            Future<Boolean> first = executor.submit(attempt);
            Future<Boolean> second = executor.submit(attempt);
            start.countDown();
            assertNotEquals(first.get(10, TimeUnit.SECONDS), second.get(10, TimeUnit.SECONDS));
        } finally { executor.shutdownNow(); }
    }

    @Test void recoveryResponsesDoNotRevealAccountAndResendRequiresAuthentication() throws Exception {
        User user = user(Role.USER);
        String known = mvc.perform(post("/api/auth/forgot-password").contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(Map.of("email", user.getEmail())))).andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        String unknown = mvc.perform(post("/api/auth/forgot-password").contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"unknown@example.test\"}")).andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        assertEquals(known, unknown);
        mvc.perform(post("/api/auth/resend-verification")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/auth/verify-email")).andExpect(status().isUnauthorized());
    }

    @Test void registrationEmitsWelcomeAndVerificationWithoutVerifyingUser() throws Exception {
        String unique = UUID.randomUUID().toString().substring(0, 8);
        mvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(Map.of("username", "new-" + unique, "email", unique + "@example.test",
                        "phone", "+34611223344", "password", "new-password-123", "privacyAccepted", true))))
                .andExpect(status().isCreated()).andExpect(jsonPath("$.user.emailVerified").value(false));
        assertTrue(events.stream(EmailNotification.class).anyMatch(e -> e.subject().contains("Bienvenido")));
        assertFalse(lastToken().isBlank());
    }
}
