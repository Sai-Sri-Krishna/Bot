package com.nec.session;

import com.nec.faq.FaqRepository;
import com.nec.inquiry.AdmissionInquiryRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDateTime;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.NoSuchElementException;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/sessions")
@RequiredArgsConstructor
public class SessionController {

    private final ChatSessionRepository sessionRepository;
    private final ChatMessageRepository messageRepository;
    private final FaqRepository faqRepository;
    private final AdmissionInquiryRepository inquiryRepository;

    public record SessionSummaryDto(
            Long id,
            Boolean isGuest,
            String userEmail,
            String startedAt,
            int messageCount
    ) {}

    public record SessionMessageDto(
            Long id,
            String sender,
            String text,
            String source,
            Long matchedFaqId,
            String createdAt
    ) {}

    public record UnmatchedQueryDto(
            String question,
            String lastSource,
            int count,
            String lastAskedAt
    ) {}

    public record AnalyticsDto(
            long totalSessions,
            long totalMessages,
            long totalFaqs,
            long totalInquiries,
            long localAnswers,
            long geminiAnswers,
            long fallbackAnswers,
            List<UnmatchedQueryDto> unmatchedQueries
    ) {}

    @GetMapping
    @PreAuthorize("hasRole('ADMIN')")
    @Transactional(readOnly = true)
    public ResponseEntity<List<SessionSummaryDto>> getSessions() {
        List<SessionSummaryDto> sessions = sessionRepository.findAllWithUser()
                .stream()
                .map(s -> new SessionSummaryDto(
                        s.getId(),
                        s.getIsGuest(),
                        s.getUser() != null ? s.getUser().getEmail() : "guest",
                        s.getStartedAt().toString(),
                        s.getMessages().size()
                ))
                .collect(Collectors.toList());
        return ResponseEntity.ok(sessions);
    }

    @GetMapping("/{id}/messages")
    @PreAuthorize("hasRole('ADMIN')")
    @Transactional(readOnly = true)
    public ResponseEntity<List<SessionMessageDto>> getSessionMessages(@PathVariable Long id) {
        if (!sessionRepository.existsById(id)) {
            throw new NoSuchElementException("Session not found: " + id);
        }
        List<SessionMessageDto> messages = messageRepository.findBySessionIdOrderByCreatedAtAsc(id)
                .stream()
                .map(m -> new SessionMessageDto(
                        m.getId(),
                        m.getSender(),
                        m.getText(),
                        m.getSource(),
                        m.getMatchedFaq() != null ? m.getMatchedFaq().getId() : null,
                        m.getCreatedAt().toString()
                ))
                .collect(Collectors.toList());
        return ResponseEntity.ok(messages);
    }

    @GetMapping("/analytics")
    @PreAuthorize("hasRole('ADMIN')")
    @Transactional(readOnly = true)
    public ResponseEntity<AnalyticsDto> getAnalytics() {
        List<ChatMessage> allMessages = messageRepository.findAllByOrderBySessionIdAscCreatedAtAsc();
        long localCount = 0;
        long geminiCount = 0;
        long fallbackCount = 0;

        Map<String, UnmatchedAggregate> unmatchedMap = new LinkedHashMap<>();
        ChatMessage lastUserMsg = null;
        Long currentSessionId = null;

        for (ChatMessage msg : allMessages) {
            Long sessId = msg.getSession().getId();
            if (!sessId.equals(currentSessionId)) {
                currentSessionId = sessId;
                lastUserMsg = null;
            }

            if ("USER".equalsIgnoreCase(msg.getSender())) {
                lastUserMsg = msg;
            } else if ("ASSISTANT".equalsIgnoreCase(msg.getSender())) {
                String src = msg.getSource() != null ? msg.getSource().toUpperCase() : "";
                switch (src) {
                    case "LOCAL" -> localCount++;
                    case "GEMINI" -> {
                        geminiCount++;
                        recordUnmatched(unmatchedMap, lastUserMsg, "GEMINI");
                    }
                    case "FALLBACK" -> {
                        fallbackCount++;
                        recordUnmatched(unmatchedMap, lastUserMsg, "FALLBACK");
                    }
                    default -> {}
                }
            }
        }

        List<UnmatchedQueryDto> unmatched = unmatchedMap.values().stream()
                .sorted(Comparator.comparingInt(UnmatchedAggregate::count).reversed()
                        .thenComparing(UnmatchedAggregate::lastAskedAt, Comparator.reverseOrder()))
                .limit(50)
                .map(a -> new UnmatchedQueryDto(a.question(), a.lastSource(), a.count(), a.lastAskedAt().toString()))
                .toList();

        return ResponseEntity.ok(new AnalyticsDto(
                sessionRepository.count(),
                allMessages.size(),
                faqRepository.count(),
                inquiryRepository.count(),
                localCount,
                geminiCount,
                fallbackCount,
                unmatched
        ));
    }

    private void recordUnmatched(Map<String, UnmatchedAggregate> map, ChatMessage userMsg, String source) {
        if (userMsg == null || userMsg.getText() == null || userMsg.getText().isBlank()) return;
        String text = userMsg.getText().trim();
        String key = text.toLowerCase();
        UnmatchedAggregate existing = map.get(key);
        if (existing == null) {
            map.put(key, new UnmatchedAggregate(text, source, 1, userMsg.getCreatedAt()));
        } else {
            LocalDateTime latest = userMsg.getCreatedAt().isAfter(existing.lastAskedAt())
                    ? userMsg.getCreatedAt() : existing.lastAskedAt();
            map.put(key, new UnmatchedAggregate(existing.question(), source, existing.count() + 1, latest));
        }
    }

    private record UnmatchedAggregate(String question, String lastSource, int count, LocalDateTime lastAskedAt) {}
}
