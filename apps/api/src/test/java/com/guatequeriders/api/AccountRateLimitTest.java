package com.guatequeriders.api;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.guatequeriders.api.config.*;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.*;
import static org.junit.jupiter.api.Assertions.*;

class AccountRateLimitTest {
    @Test void securityEndpointsAreLimitedByIpEvenIfPrincipalChanges() throws Exception {
        for (String endpoint : new String[]{"forgot-password", "reset-password", "verify-email", "resend-verification"}) {
            var limiter = new RateLimitInterceptor(new RateLimitProperties(), new ObjectMapper().findAndRegisterModules());
            for (int i = 0; i < 6; i++) {
                var request = new MockHttpServletRequest("POST", "/api/auth/" + endpoint);
                request.setRemoteAddr("192.0.2.1");
                String principal = "user-" + i;
                request.setUserPrincipal(() -> principal);
                var response = new MockHttpServletResponse();
                assertEquals(i < 5, limiter.preHandle(request, response, new Object()));
                if (i == 5) {
                    assertEquals(429, response.getStatus());
                    assertEquals("60", response.getHeader("Retry-After"));
                }
            }
        }
    }
}
