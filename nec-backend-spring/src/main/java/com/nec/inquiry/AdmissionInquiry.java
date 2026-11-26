package com.nec.inquiry;

import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Entity
@Table(name = "admission_inquiries")
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class AdmissionInquiry {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "student_name", nullable = false, length = 150)
    private String studentName;

    @Column(nullable = false, length = 30)
    private String phone;

    @Column(length = 255)
    private String email;

    @Column(nullable = false, length = 50)
    @Builder.Default
    private String program = "B.Tech";

    @Column(name = "preferred_branch", length = 100)
    private String preferredBranch;

    @Column(name = "quota_interest", nullable = false, length = 60)
    @Builder.Default
    private String quotaInterest = "Not Sure";

    @Column(columnDefinition = "TEXT")
    private String notes;

    @Column(nullable = false, length = 20)
    @Builder.Default
    private String status = "NEW";

    @Column(name = "created_at", nullable = false, updatable = false)
    @Builder.Default
    private LocalDateTime createdAt = LocalDateTime.now();

    @PrePersist
    protected void onCreate() {
        if (createdAt == null) createdAt = LocalDateTime.now();
        if (status == null || status.isBlank()) status = "NEW";
    }
}

