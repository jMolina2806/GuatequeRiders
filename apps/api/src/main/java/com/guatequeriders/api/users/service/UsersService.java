package com.guatequeriders.api.users.service;

import com.guatequeriders.api.common.exception.DuplicateResourceException;
import com.guatequeriders.api.legal.LegalVersions;
import com.guatequeriders.api.notifications.service.NotificationService;
import com.guatequeriders.api.users.model.Role;
import com.guatequeriders.api.users.model.User;
import com.guatequeriders.api.users.repository.UserRepository;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import com.guatequeriders.api.common.exception.ResourceNotFoundException;
import com.guatequeriders.api.common.exception.InvalidCredentialsException;
import org.springframework.dao.DataIntegrityViolationException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import java.util.Locale;

@Service
public class UsersService {

    private static final Logger LOG = LoggerFactory.getLogger(UsersService.class);

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    private final NotificationService notificationService;
    private final com.guatequeriders.api.auth.security.AccountSecurityService accountSecurity;

    public UsersService(UserRepository userRepository, PasswordEncoder passwordEncoder, NotificationService notificationService,
                        com.guatequeriders.api.auth.security.AccountSecurityService accountSecurity) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.notificationService = notificationService;
        this.accountSecurity = accountSecurity;
    }

    @Transactional
    public User register(String username, String email, String phone, String password) {
        String normalizedUsername = username.trim();
        String normalizedEmail = email.trim().toLowerCase(Locale.ROOT);
        String normalizedPhone = normalizePhone(phone);

        if (userRepository.existsByUsername(normalizedUsername)) {
            throw new DuplicateResourceException("Username already exists: " + normalizedUsername);
        }
        if (userRepository.existsByEmailIgnoreCase(normalizedEmail)) {
            throw new DuplicateResourceException("Email already registered: " + normalizedEmail);
        }
        if (userRepository.existsByPhone(normalizedPhone)) {
            throw new DuplicateResourceException("Phone already registered: " + normalizedPhone);
        }

        LocalDateTime now = LocalDateTime.now();

        User user = new User();
        user.setUsername(normalizedUsername);
        user.setEmail(normalizedEmail);
        user.setPhone(normalizedPhone);
        user.setPassword(passwordEncoder.encode(password));
        user.setRole(Role.USER);
        user.setCreatedAt(now);
        user.setPrivacyAcknowledgedAt(now);
        user.setPrivacyPolicyVersion(LegalVersions.PRIVACY_POLICY);
        user.setMembershipActive(false);
        user.setMembershipVersion(0);

        User saved = userRepository.save(user);
        notificationService.notifyWelcome(saved);
        accountSecurity.requestVerification(saved.getId());
        return saved;
    }

    @Transactional
    public User updateOwnUsername(Long userId, String username, String password) {
        User user = findUser(userId);
        if (!passwordEncoder.matches(password, user.getPassword())) {
            throw new InvalidCredentialsException();
        }
        return rename(user, username, userId);
    }

    @Transactional
    public User updateUsernameAsAdmin(Long userId, String username, Long actorId) {
        return rename(findUser(userId), username, actorId);
    }

    private User findUser(Long id) {
        return userRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("User", id));
    }

    private User rename(User user, String requested, Long actorId) {
        String username = requested.trim();
        if (username.length() < 3 || username.length() > 50 || username.chars().anyMatch(Character::isISOControl)) {
            throw new IllegalArgumentException("Invalid username format");
        }
        if (username.equals(user.getUsername())) {
            return user;
        }
        if (userRepository.existsByUsername(username)) {
            throw new DuplicateResourceException("Username already exists");
        }
        user.setUsername(username);
        try {
            User saved = userRepository.saveAndFlush(user);
            LOG.info("Username changed: actorId={}, userId={}", actorId, user.getId());
            return saved;
        } catch (DataIntegrityViolationException ex) {
            throw new DuplicateResourceException("Username already exists");
        }
    }

    private String normalizePhone(String phone) {
        String value = phone.trim().replace(" ", "").replace("-", "");
        if (value.matches("[6789]\\d{8}")) {
            return "+34" + value;
        }
        return value.startsWith("+") ? value : "+" + value;
    }

}
