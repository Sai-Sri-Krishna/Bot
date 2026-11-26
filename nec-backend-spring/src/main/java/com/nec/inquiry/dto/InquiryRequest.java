package com.nec.inquiry.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record InquiryRequest(
        @NotBlank(message = "Name is required")
        @Size(max = 150)
        String studentName,

        @NotBlank(message = "Phone number is required")
        @Size(min = 7, max = 30)
        String phone,

        @Email(message = "Invalid email format")
        @Size(max = 255)
        String email,

        @NotBlank(message = "Program is required")
        @Size(max = 50)
        String program,

        @Size(max = 100)
        String preferredBranch,

        @Size(max = 60)
        String quotaInterest,

        @Size(max = 2000)
        String notes
) {}

