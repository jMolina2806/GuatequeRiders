package com.guatequeriders.api.auth.security;

import com.guatequeriders.api.users.model.User;
import com.guatequeriders.api.users.repository.UserRepository;
import com.guatequeriders.api.notifications.model.EmailNotification;
import com.guatequeriders.api.notifications.service.NotificationTemplateService;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.*;

@Service
public class AccountSecurityService {
    private final UserRepository users;
    private final AccountTokenRepository tokens;
    private final PasswordEncoder passwords;
    private final ApplicationEventPublisher events;
    private final NotificationTemplateService templates;
    private final String publicUrl;
    private final SecureRandom random = new SecureRandom();

    public AccountSecurityService(UserRepository users, AccountTokenRepository tokens,
            PasswordEncoder passwords, ApplicationEventPublisher events, NotificationTemplateService templates,
            @Value("${app.mail.public-url:http://localhost:5173}") String publicUrl,
            @Value("${app.environment:production}") String environment,
            @Value("${app.mail.enabled:false}") boolean mailEnabled) {
        this.users = users;
        this.tokens = tokens;
        this.passwords = passwords;
        this.events = events;
        this.templates = templates;
        URI uri = URI.create(publicUrl);
        if (uri.getHost() == null || uri.getRawQuery() != null || uri.getRawFragment() != null
                || uri.getUserInfo() != null || !("https".equals(uri.getScheme()) || "http".equals(uri.getScheme()))
                || (mailEnabled && "production".equals(environment) && !"https".equals(uri.getScheme()))) {
            throw new IllegalArgumentException("APP_PUBLIC_URL must be a trusted HTTPS URL in production");
        }
        this.publicUrl = publicUrl.replaceAll("/+$", "");
    }

    @Transactional
    public void requestVerification(Long userId) {
        User user = users.lockById(userId).orElseThrow();
        if (user.getEmailVerifiedAt() == null) issue(user, "VERIFY");
    }

    @Transactional
    public void requestReset(String email) {
        // Ambiguous legacy addresses are never assigned to an arbitrary account.
        List<User> matches = users.findAllByEmailIgnoreCase(email.trim());
        if (matches.size() == 1) {
            User user = users.lockById(matches.get(0).getId()).orElseThrow();
            issue(user, "RESET");
        }
    }

    private void issue(User user, String purpose) {
        LocalDateTime now = LocalDateTime.now(ZoneOffset.UTC);
        String id = user.getId() + ":" + purpose;
        AccountToken token = tokens.findById(id).orElseGet(AccountToken::new);
        if (token.issuedAt != null && token.issuedAt.plusMinutes(1).isAfter(now)) return;
        if (token.windowStartedAt == null || !token.windowStartedAt.plusHours(1).isAfter(now)) {
            token.windowStartedAt = now;
            token.requestCount = 0;
        }
        if (token.requestCount >= 5) return;
        byte[] bytes = new byte[32];
        random.nextBytes(bytes);
        String raw = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
        token.id = id;
        token.userId = user.getId();
        token.purpose = purpose;
        token.tokenHash = hash(raw);
        token.issuedAt = now;
        token.expiresAt = "RESET".equals(purpose) ? now.plusMinutes(30) : now.plusHours(24);
        token.consumedAt = null;
        token.requestCount++;
        tokens.save(token);
        boolean reset = "RESET".equals(purpose);
        String title = reset ? "Restablecer contraseña" : "Verifica tu correo electrónico";
        String message = reset ? "El enlace caduca en 30 minutos. Si no lo has solicitado, ignora este correo."
                : "Confirma tu correo. El enlace caduca en 24 horas.";
        // Fragment keeps the bearer token out of HTTP request URLs and proxy logs.
        String link = publicUrl + (reset ? "/reset-password" : "/verify-email") + "#token=" + raw;
        events.publishEvent(new EmailNotification(List.of(user.getEmail()), title,
                templates.render("Seguridad de la cuenta", title, message, List.of(), title, link)));
    }

    @Transactional
    public void verify(String raw) {
        AccountToken token = consume(raw, "VERIFY");
        users.findById(token.userId).orElseThrow().setEmailVerifiedAt(LocalDateTime.now(ZoneOffset.UTC));
    }

    @Transactional
    public void reset(String raw, String password) {
        if (password.length() < 10 || password.getBytes(StandardCharsets.UTF_8).length > 72) {
            throw new IllegalArgumentException("La contraseña debe tener al menos 10 caracteres y como máximo 72 bytes.");
        }
        AccountToken token = consume(raw, "RESET");
        User user = users.findById(token.userId).orElseThrow();
        user.setPassword(passwords.encode(password));
        user.setSessionVersion(user.getSessionVersion() + 1);
        events.publishEvent(new EmailNotification(List.of(user.getEmail()), "Contraseña actualizada",
                templates.render("Seguridad de la cuenta", "Contraseña actualizada",
                        "Se ha cambiado tu contraseña y se han cerrado las sesiones anteriores. Si no has sido tú, contacta con el club.",
                        List.of(), "Iniciar sesión", publicUrl + "/login")));
    }

    private AccountToken consume(String raw, String purpose) {
        if (raw == null || !raw.matches("[A-Za-z0-9_-]{43}")) throw invalid();
        String hash = hash(raw);
        Long userId = tokens.findUserId(hash, purpose).orElseThrow(AccountSecurityService::invalid);
        // Serialize consumption and reissue on the same user, including concurrent requests.
        users.lockById(userId).orElseThrow(AccountSecurityService::invalid);
        AccountToken token = tokens.findByTokenHash(hash).orElseThrow(AccountSecurityService::invalid);
        LocalDateTime now = LocalDateTime.now(ZoneOffset.UTC);
        if (!purpose.equals(token.purpose) || token.consumedAt != null || !token.expiresAt.isAfter(now)) throw invalid();
        token.consumedAt = now;
        return token;
    }

    private static IllegalArgumentException invalid() {
        return new IllegalArgumentException("El enlace no es válido o ha caducado. Solicita uno nuevo.");
    }

    private static String hash(String raw) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(raw.getBytes(StandardCharsets.UTF_8)));
        } catch (java.security.NoSuchAlgorithmException ex) {
            throw new IllegalStateException(ex);
        }
    }
}
