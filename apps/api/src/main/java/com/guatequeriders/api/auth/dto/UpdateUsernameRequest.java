package com.guatequeriders.api.auth.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record UpdateUsernameRequest(
        @NotBlank @Size(min = 3, max = 50) String username,
        @NotBlank @Size(max = 72) String password
) {}
