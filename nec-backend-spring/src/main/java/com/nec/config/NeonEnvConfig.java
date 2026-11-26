package com.nec.config;

import java.io.IOException;
import java.net.URI;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * Loads Neon connection variables (DATABASE_URL for pooled app queries and
 * DATABASE_URL_UNPOOLED for direct Flyway migrations) from environment variables
 * or .env.local before SpringApplication.run initializes DataSource/Flyway.
 */
public final class NeonEnvConfig {

    private NeonEnvConfig() {}

    public static void apply() {
        // Respect explicit JDBC override if provided
        String explicitDbUrl = System.getenv("DB_URL");
        if (explicitDbUrl != null && !explicitDbUrl.isBlank()) {
            return;
        }

        Map<String, String> envFile = loadDotEnvLocal();

        String pooledUrl = firstNonBlank(System.getenv("DATABASE_URL"), envFile.get("DATABASE_URL"));
        if (pooledUrl != null) {
            ParsedPg parsed = parsePostgresUrl(pooledUrl);
            if (parsed != null) {
                setIfAbsent("spring.datasource.url", parsed.jdbcUrl());
                if (parsed.username() != null) setIfAbsent("spring.datasource.username", parsed.username());
                if (parsed.password() != null) setIfAbsent("spring.datasource.password", parsed.password());
            }
        }

        // Neon best practice: run Flyway schema migrations on the direct (non-pooled) endpoint
        String unpooledUrl = firstNonBlank(System.getenv("DATABASE_URL_UNPOOLED"), envFile.get("DATABASE_URL_UNPOOLED"));
        if (unpooledUrl != null) {
            ParsedPg parsed = parsePostgresUrl(unpooledUrl);
            if (parsed != null) {
                setIfAbsent("spring.flyway.url", parsed.jdbcUrl());
                if (parsed.username() != null) setIfAbsent("spring.flyway.user", parsed.username());
                if (parsed.password() != null) setIfAbsent("spring.flyway.password", parsed.password());
            }
        }
    }

    private static Map<String, String> loadDotEnvLocal() {
        Map<String, String> map = new HashMap<>();
        List<Path> candidates = List.of(
                Path.of(".env.local"),
                Path.of("..", ".env.local")
        );
        for (Path path : candidates) {
            if (!Files.isRegularFile(path)) continue;
            try {
                for (String rawLine : Files.readAllLines(path, StandardCharsets.UTF_8)) {
                    String line = rawLine.trim();
                    if (line.isEmpty() || line.startsWith("#")) continue;
                    int eq = line.indexOf('=');
                    if (eq <= 0) continue;
                    String key = line.substring(0, eq).trim();
                    String val = unquote(line.substring(eq + 1).trim());
                    map.putIfAbsent(key, val);
                }
            } catch (IOException ignored) {
            }
        }
        return map;
    }

    private static ParsedPg parsePostgresUrl(String rawUrl) {
        String normalized = rawUrl.trim();
        if (normalized.startsWith("jdbc:")) {
            return new ParsedPg(normalized, null, null);
        }
        if (normalized.startsWith("postgres://")) {
            normalized = "postgresql://" + normalized.substring("postgres://".length());
        }
        if (!normalized.startsWith("postgresql://")) {
            return null;
        }
        URI uri = URI.create(normalized);
        String user = null;
        String pass = null;
        String userInfo = uri.getRawUserInfo();
        if (userInfo != null && !userInfo.isBlank()) {
            int colon = userInfo.indexOf(':');
            if (colon >= 0) {
                user = URLDecoder.decode(userInfo.substring(0, colon), StandardCharsets.UTF_8);
                pass = URLDecoder.decode(userInfo.substring(colon + 1), StandardCharsets.UTF_8);
            } else {
                user = URLDecoder.decode(userInfo, StandardCharsets.UTF_8);
            }
        }
        StringBuilder jdbc = new StringBuilder("jdbc:postgresql://").append(uri.getHost());
        if (uri.getPort() > 0) {
            jdbc.append(':').append(uri.getPort());
        }
        jdbc.append(uri.getRawPath() == null || uri.getRawPath().isBlank() ? "/neondb" : uri.getRawPath());
        if (uri.getRawQuery() != null && !uri.getRawQuery().isBlank()) {
            jdbc.append('?').append(uri.getRawQuery());
        }
        return new ParsedPg(jdbc.toString(), user, pass);
    }

    private static String unquote(String s) {
        if (s.length() >= 2 && ((s.startsWith("\"") && s.endsWith("\"")) || (s.startsWith("'") && s.endsWith("'")))) {
            return s.substring(1, s.length() - 1);
        }
        return s;
    }

    private static String firstNonBlank(String a, String b) {
        if (a != null && !a.isBlank()) return a;
        if (b != null && !b.isBlank()) return b;
        return null;
    }

    private static void setIfAbsent(String prop, String value) {
        if (System.getProperty(prop) == null && value != null) {
            System.setProperty(prop, value);
        }
    }

    private record ParsedPg(String jdbcUrl, String username, String password) {}
}

