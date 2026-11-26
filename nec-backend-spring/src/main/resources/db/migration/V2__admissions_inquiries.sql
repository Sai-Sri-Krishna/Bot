-- =============================================================
-- NEC AI Voice Assistant — Admissions Callback Inquiries
-- Version: V2
-- =============================================================

CREATE TABLE IF NOT EXISTS admission_inquiries (
    id               BIGSERIAL PRIMARY KEY,
    student_name     VARCHAR(150) NOT NULL,
    phone            VARCHAR(30)  NOT NULL,
    email            VARCHAR(255),
    program          VARCHAR(50)  NOT NULL DEFAULT 'B.Tech',
    preferred_branch VARCHAR(100),
    quota_interest   VARCHAR(60)  NOT NULL DEFAULT 'Not Sure',
    notes            TEXT,
    status           VARCHAR(20)  NOT NULL DEFAULT 'NEW',
    created_at       TIMESTAMP    NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_admission_inquiries_status ON admission_inquiries(status);
CREATE INDEX IF NOT EXISTS idx_admission_inquiries_created ON admission_inquiries(created_at DESC);

