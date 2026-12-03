package com.guatequeriders.api.auth.security;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import java.util.Optional;

public interface AccountTokenRepository extends JpaRepository<AccountToken, String> {
    Optional<AccountToken> findByTokenHash(String tokenHash);
    @Query("select t.userId from AccountToken t where t.tokenHash = :hash and t.purpose = :purpose")
    Optional<Long> findUserId(String hash, String purpose);
}
