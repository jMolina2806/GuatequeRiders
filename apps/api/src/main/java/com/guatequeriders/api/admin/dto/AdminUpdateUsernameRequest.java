package com.guatequeriders.api.admin.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record AdminUpdateUsernameRequest(
        @NotBlank @Size(min = 3, max = 50) String username
) {}
