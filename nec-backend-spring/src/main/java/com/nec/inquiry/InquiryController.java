package com.nec.inquiry;

import com.nec.inquiry.dto.InquiryDto;
import com.nec.inquiry.dto.InquiryRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/inquiries")
@RequiredArgsConstructor
public class InquiryController {

    private final InquiryService inquiryService;

    /** Public — prospective students & guests can submit callback requests */
    @PostMapping
    public ResponseEntity<InquiryDto> submit(@Valid @RequestBody InquiryRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(inquiryService.create(request));
    }

    /** Admin-only — view all callback requests */
    @GetMapping
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<List<InquiryDto>> getAll() {
        return ResponseEntity.ok(inquiryService.getAll());
    }

    /** Admin-only — update inquiry status (NEW, CONTACTED, RESOLVED) */
    @PutMapping("/{id}/status")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<InquiryDto> updateStatus(@PathVariable Long id,
                                                   @RequestBody Map<String, String> body) {
        String status = body.get("status");
        return ResponseEntity.ok(inquiryService.updateStatus(id, status));
    }
}

