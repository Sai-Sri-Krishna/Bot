package com.nec.inquiry;

import com.nec.inquiry.dto.InquiryDto;
import com.nec.inquiry.dto.InquiryRequest;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.NoSuchElementException;
import java.util.Set;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class InquiryService {

    private static final Set<String> ALLOWED_STATUSES = Set.of("NEW", "CONTACTED", "RESOLVED");
    private final AdmissionInquiryRepository repository;

    public List<InquiryDto> getAll() {
        return repository.findAllByOrderByCreatedAtDesc()
                .stream()
                .map(this::toDto)
                .toList();
    }

    @Transactional
    public InquiryDto create(InquiryRequest req) {
        String email = req.email() != null && !req.email().isBlank() ? req.email().trim() : null;
        String branch = req.preferredBranch() != null && !req.preferredBranch().isBlank()
                ? req.preferredBranch().trim() : null;
        String quota = req.quotaInterest() != null && !req.quotaInterest().isBlank()
                ? req.quotaInterest().trim() : "Not Sure";
        String notes = req.notes() != null && !req.notes().isBlank() ? req.notes().trim() : null;

        AdmissionInquiry entity = AdmissionInquiry.builder()
                .studentName(req.studentName().trim())
                .phone(req.phone().trim())
                .email(email)
                .program(req.program().trim())
                .preferredBranch(branch)
                .quotaInterest(quota)
                .notes(notes)
                .status("NEW")
                .build();

        return toDto(repository.save(entity));
    }

    @Transactional
    public InquiryDto updateStatus(Long id, String status) {
        String normalized = status == null ? "" : status.trim().toUpperCase();
        if (!ALLOWED_STATUSES.contains(normalized)) {
            throw new IllegalArgumentException("Invalid status: " + status);
        }
        AdmissionInquiry entity = repository.findById(id)
                .orElseThrow(() -> new NoSuchElementException("Inquiry not found: " + id));
        entity.setStatus(normalized);
        return toDto(repository.save(entity));
    }

    private InquiryDto toDto(AdmissionInquiry e) {
        return new InquiryDto(
                e.getId(),
                e.getStudentName(),
                e.getPhone(),
                e.getEmail(),
                e.getProgram(),
                e.getPreferredBranch(),
                e.getQuotaInterest(),
                e.getNotes(),
                e.getStatus(),
                e.getCreatedAt()
        );
    }
}

