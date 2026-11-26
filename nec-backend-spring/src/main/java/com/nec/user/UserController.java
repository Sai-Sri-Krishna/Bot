package com.nec.user;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.util.List;
import java.util.NoSuchElementException;

@RestController
@RequestMapping("/api/users")
@PreAuthorize("hasRole('ADMIN')")
@RequiredArgsConstructor
public class UserController {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    public record UserSummaryDto(Long id, String name, String email, String role, LocalDateTime createdAt) {}

    public record CreateAdminRequest(
            @NotBlank @Size(max = 255) String name,
            @NotBlank @Email @Size(max = 255) String email,
            @NotBlank @Size(min = 4, max = 100) String password
    ) {}

    public record UpdatePasswordRequest(
            @NotBlank @Size(min = 4, max = 100) String password
    ) {}

    @GetMapping
    public ResponseEntity<List<UserSummaryDto>> getAll() {
        List<UserSummaryDto> users = userRepository.findAll().stream()
                .map(u -> new UserSummaryDto(u.getId(), u.getName(), u.getEmail(), u.getRole(), u.getCreatedAt()))
                .toList();
        return ResponseEntity.ok(users);
    }

    @PostMapping
    public ResponseEntity<UserSummaryDto> createAdmin(@Valid @RequestBody CreateAdminRequest req) {
        String email = req.email().trim().toLowerCase();
        if (userRepository.existsByEmail(email)) {
            throw new IllegalArgumentException("User already exists: " + email);
        }
        User user = User.builder()
                .name(req.name().trim())
                .email(email)
                .passwordHash(passwordEncoder.encode(req.password()))
                .role("ADMIN")
                .build();
        User saved = userRepository.save(user);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(new UserSummaryDto(saved.getId(), saved.getName(), saved.getEmail(), saved.getRole(), saved.getCreatedAt()));
    }

    @PutMapping("/{id}/password")
    public ResponseEntity<Void> updatePassword(@PathVariable Long id,
                                               @Valid @RequestBody UpdatePasswordRequest req) {
        User user = userRepository.findById(id)
                .orElseThrow(() -> new NoSuchElementException("User not found: " + id));
        user.setPasswordHash(passwordEncoder.encode(req.password()));
        userRepository.save(user);
        return ResponseEntity.noContent().build();
    }
}

