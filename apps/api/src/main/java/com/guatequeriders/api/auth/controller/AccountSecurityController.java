package com.guatequeriders.api.auth.controller;

import com.guatequeriders.api.auth.security.AccountSecurityService;
import com.guatequeriders.api.auth.security.AccountRequestDispatcher;
import com.guatequeriders.api.users.model.User;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import java.util.Map;

@RestController
@RequestMapping("/api/auth")
public class AccountSecurityController {
    private final AccountSecurityService security;
    private final AccountRequestDispatcher dispatcher;
    public AccountSecurityController(AccountSecurityService security, AccountRequestDispatcher dispatcher) {
        this.security = security;
        this.dispatcher = dispatcher;
    }
    public record EmailRequest(@NotBlank @Email @Size(max = 255) String email) {}
    public record TokenRequest(@NotBlank @Pattern(regexp = "[A-Za-z0-9_-]{43}") String token) {}
    public record ResetRequest(@NotBlank @Pattern(regexp = "[A-Za-z0-9_-]{43}") String token,
                               @NotBlank @Size(min = 10, max = 72) String password) {}

    @PostMapping("/forgot-password")
    public Map<String, String> forgot(@Valid @RequestBody EmailRequest request) {
        try {
            dispatcher.requestReset(request.email());
        } catch (org.springframework.core.task.TaskRejectedException ex) {
            // Same generic response under load; never expose account existence.
        }
        return Map.of("message", "Si existe una cuenta con ese correo, recibirás un enlace para restablecer la contraseña.");
    }
    @PostMapping("/reset-password")
    public Map<String, String> reset(@Valid @RequestBody ResetRequest request) {
        security.reset(request.token(), request.password());
        return Map.of("message", "Contraseña actualizada. Inicia sesión de nuevo.");
    }
    @PostMapping("/verify-email")
    public Map<String, String> verify(@Valid @RequestBody TokenRequest request) {
        security.verify(request.token());
        return Map.of("message", "Correo electrónico verificado.");
    }
    @PostMapping("/resend-verification")
    public Map<String, String> resend(@AuthenticationPrincipal User user) {
        security.requestVerification(user.getId());
        return Map.of("message", "Si tu correo está pendiente de verificar, recibirás un enlace. Espera al menos un minuto antes de reenviarlo.");
    }
}
