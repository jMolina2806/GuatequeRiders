package com.guatequeriders.api.auth.security;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.util.Date;
import java.util.function.Function;

@Service
public class JwtService {

    private final SecretKey secretKey;
    private final long expirationMs;

    public JwtService(
            @Value("${jwt.secret}") String secret,
            @Value("${jwt.expiration-ms}") long expirationMs
    ) {
        this.secretKey = Keys.hmacShaKeyFor(secret.getBytes(StandardCharsets.UTF_8));
        this.expirationMs = expirationMs;
    }

    public String generateToken(Long userId, String role) {
        return generateToken(userId, role, 0);
    }

    public String generateToken(Long userId, String role, long sessionVersion) {
        return Jwts.builder()
                .subject("uid:" + userId)
                .claim("role", role)
                .claim("identityVersion", 2)
                .claim("sessionVersion", sessionVersion)
                .issuedAt(new Date())
                .expiration(new Date(System.currentTimeMillis() + expirationMs))
                .signWith(secretKey)
                .compact();
    }

    public Long extractUserId(String token) {
        Claims claims = parseClaims(token);
        if (!Integer.valueOf(2).equals(claims.get("identityVersion", Integer.class))) {
            throw new IllegalArgumentException("Legacy token");
        }
        String subject = claims.getSubject();
        if (subject == null || !subject.matches("uid:[1-9][0-9]*")) {
            throw new IllegalArgumentException("Invalid token subject");
        }
        return Long.valueOf(subject.substring(4));
    }

    public boolean isValid(String token, Long userId) {
        return isValid(token, userId, 0);
    }

    public boolean isValid(String token, Long userId, long sessionVersion) {
        try {
            Number version = parseClaims(token).get("sessionVersion", Number.class);
            return extractUserId(token).equals(userId) && !isExpired(token)
                    && (version == null ? 0 : version.longValue()) == sessionVersion;
        } catch (JwtException | IllegalArgumentException e) {
            return false;
        }
    }

    private boolean isExpired(String token) {
        return extractClaim(token, Claims::getExpiration).before(new Date());
    }

    private <T> T extractClaim(String token, Function<Claims, T> resolver) {
        return resolver.apply(parseClaims(token));
    }

    private Claims parseClaims(String token) {
        return Jwts.parser()
                .verifyWith(secretKey)
                .build()
                .parseSignedClaims(token)
                .getPayload();
    }
}
