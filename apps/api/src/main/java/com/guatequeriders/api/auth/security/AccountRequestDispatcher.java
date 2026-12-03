package com.guatequeriders.api.auth.security;

import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;

@Service
public class AccountRequestDispatcher {
    private final AccountSecurityService security;
    public AccountRequestDispatcher(AccountSecurityService security) { this.security = security; }

    // The HTTP response never waits for account lookup, token generation or SMTP.
    @Async("mailTaskExecutor")
    public void requestReset(String email) { security.requestReset(email); }
}
