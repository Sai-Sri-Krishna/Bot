package com.nec.inquiry.dto;

import java.time.LocalDateTime;

public record InquiryDto(
        Long id,
        String studentName,
        String phone,
        String email,
        String program,
        String preferredBranch,
        String quotaInterest,
        String notes,
        String status,
        LocalDateTime createdAt
) {}

