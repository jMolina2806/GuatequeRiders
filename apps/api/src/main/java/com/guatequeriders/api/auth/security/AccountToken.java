package com.guatequeriders.api.auth.security;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "account_tokens")
public class AccountToken {
    @Id @Column(length = 80) public String id;
    @Column(nullable = false) public Long userId;
    @Column(nullable = false, length = 20) public String purpose;
    @Column(nullable = false, unique = true, length = 64) public String tokenHash;
    @Column(nullable = false) public LocalDateTime expiresAt;
    @Column(nullable = false) public LocalDateTime issuedAt;
    public LocalDateTime consumedAt;
    @Column(nullable = false) public LocalDateTime windowStartedAt;
    @Column(nullable = false) public int requestCount;
}
