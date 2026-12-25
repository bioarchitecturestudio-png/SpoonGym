-- ============================================================================
-- SPOON GENERATOR — PRODUCTION POSTGRESQL DATABASE SCHEMA
-- Version: 1.0.0
-- Security: Defense-in-depth, strict constraints, foreign keys, audit logging
-- ============================================================================

-- Enable UUID extension if supported
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ----------------------------------------------------------------------------
-- 1. USERS & ROLES
-- Roles: 'FREE', 'PRO', 'ADMIN'
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
    id VARCHAR(64) PRIMARY KEY,
    email VARCHAR(255) UNIQUE NOT NULL,
    full_name VARCHAR(128) NOT NULL DEFAULT '',
    role VARCHAR(16) NOT NULL DEFAULT 'FREE' CHECK (role IN ('FREE', 'PRO', 'ADMIN')),
    email_verified BOOLEAN NOT NULL DEFAULT FALSE,
    auth_provider VARCHAR(32) NOT NULL DEFAULT 'local' CHECK (auth_provider IN ('local', 'google', 'guest')),
    password_hash VARCHAR(255),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);

-- ----------------------------------------------------------------------------
-- 2. USER SESSIONS
-- HTTP-only, SameSite cookie sessions with cryptographically random tokens
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS sessions (
    id VARCHAR(64) PRIMARY KEY,
    user_id VARCHAR(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash VARCHAR(128) UNIQUE NOT NULL,
    ip_address VARCHAR(45),
    user_agent TEXT,
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    last_active_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_sessions_token_hash ON sessions(token_hash);
CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_sessions_expires_at ON sessions(expires_at);

-- ----------------------------------------------------------------------------
-- 3. EMAIL VERIFICATION & AUTH CODES
-- Rate-limited, one-time verification tokens and 6-digit codes
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS verification_tokens (
    id VARCHAR(64) PRIMARY KEY,
    user_id VARCHAR(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    email VARCHAR(255) NOT NULL,
    code_hash VARCHAR(128) NOT NULL,
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
    used_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_verification_email ON verification_tokens(email);

-- ----------------------------------------------------------------------------
-- 4. SUBSCRIPTIONS (PRO MEMBERSHIP)
-- Server-side verified subscription state with webhook idempotency
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS subscriptions (
    id VARCHAR(64) PRIMARY KEY,
    user_id VARCHAR(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    provider VARCHAR(32) NOT NULL DEFAULT 'stripe',
    subscription_id VARCHAR(128) UNIQUE NOT NULL,
    customer_id VARCHAR(128) NOT NULL,
    status VARCHAR(32) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'past_due', 'canceled', 'trialing')),
    plan_tier VARCHAR(16) NOT NULL DEFAULT 'PRO' CHECK (plan_tier IN ('PRO', 'ENTERPRISE')),
    current_period_start TIMESTAMP WITH TIME ZONE NOT NULL,
    current_period_end TIMESTAMP WITH TIME ZONE NOT NULL,
    cancel_at_period_end BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_subscriptions_user_id ON subscriptions(user_id);
CREATE INDEX IF NOT EXISTS idx_subscriptions_status ON subscriptions(status);

-- ----------------------------------------------------------------------------
-- 5. DESIGNS (CANONICAL DESIGN STATE)
-- Cloud-saved parametric configurations with strict user ownership
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS designs (
    id VARCHAR(64) PRIMARY KEY,
    user_id VARCHAR(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name VARCHAR(128) NOT NULL,
    preset_id VARCHAR(64) NOT NULL,
    category VARCHAR(64) NOT NULL,
    version INTEGER NOT NULL DEFAULT 1,
    units VARCHAR(8) NOT NULL DEFAULT 'mm' CHECK (units IN ('mm', 'in')),
    parameters_json JSONB NOT NULL,
    top_geometry_json JSONB NOT NULL,
    front_geometry_json JSONB NOT NULL,
    transforms_json JSONB NOT NULL,
    dimensions_json JSONB NOT NULL,
    display_settings_json JSONB NOT NULL,
    stats_json JSONB,
    manufacturing_json JSONB,
    is_public BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_designs_user_id ON designs(user_id);
CREATE INDEX IF NOT EXISTS idx_designs_category ON designs(category);
CREATE INDEX IF NOT EXISTS idx_designs_updated_at ON designs(updated_at);

-- ----------------------------------------------------------------------------
-- 6. DESIGN HISTORY & VERSIONING (PRO FEATURE)
-- Immutable version snapshots
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS design_versions (
    id VARCHAR(64) PRIMARY KEY,
    design_id VARCHAR(64) NOT NULL REFERENCES designs(id) ON DELETE CASCADE,
    version INTEGER NOT NULL,
    change_summary VARCHAR(255),
    parameters_json JSONB NOT NULL,
    top_geometry_json JSONB NOT NULL,
    front_geometry_json JSONB NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(design_id, version)
);

CREATE INDEX IF NOT EXISTS idx_design_versions_lookup ON design_versions(design_id, version);

-- ----------------------------------------------------------------------------
-- 7. FABRICATION FACILITIES
-- Configurable production centers (Initial: SAFKER Soluciones — Coacalco)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS fabrication_facilities (
    id VARCHAR(64) PRIMARY KEY,
    name VARCHAR(128) NOT NULL,
    city VARCHAR(64) NOT NULL,
    state VARCHAR(64) NOT NULL,
    country VARCHAR(64) NOT NULL,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    capacity_profile VARCHAR(32) NOT NULL DEFAULT 'Industrial',
    max_length_mm NUMERIC NOT NULL DEFAULT 1800,
    max_width_mm NUMERIC NOT NULL DEFAULT 450,
    max_thickness_mm NUMERIC NOT NULL DEFAULT 75,
    min_length_mm NUMERIC NOT NULL DEFAULT 100,
    min_width_mm NUMERIC NOT NULL DEFAULT 20,
    capabilities_json JSONB NOT NULL,
    materials_json JSONB NOT NULL,
    service_levels_json JSONB NOT NULL,
    contact_email VARCHAR(128) NOT NULL,
    contact_phone VARCHAR(32),
    contact_person VARCHAR(128),
    public_description TEXT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ----------------------------------------------------------------------------
-- 8. MANUFACTURING QUOTES
-- Immutable commercial quotes calculated strictly on the backend
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS quotes (
    id VARCHAR(64) PRIMARY KEY,
    quote_number VARCHAR(32) UNIQUE NOT NULL,
    user_id VARCHAR(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    design_id VARCHAR(64) NOT NULL REFERENCES designs(id) ON DELETE RESTRICT,
    design_version INTEGER NOT NULL,
    facility_id VARCHAR(64) NOT NULL REFERENCES fabrication_facilities(id),
    quantity INTEGER NOT NULL CHECK (quantity >= 1),
    service_level VARCHAR(32) NOT NULL CHECK (service_level IN ('CUSTOM', 'SMALL SERIES', 'PROFESSIONAL', 'INDUSTRIAL')),
    base_cost NUMERIC(10, 2) NOT NULL,
    material_cost NUMERIC(10, 2) NOT NULL,
    fabrication_cost NUMERIC(10, 2) NOT NULL,
    finishing_cost NUMERIC(10, 2) NOT NULL,
    packaging_cost NUMERIC(10, 2) NOT NULL,
    delivery_cost NUMERIC(10, 2) NOT NULL,
    discount_percent NUMERIC(5, 2) NOT NULL DEFAULT 0,
    discount_amount NUMERIC(10, 2) NOT NULL DEFAULT 0,
    subtotal NUMERIC(10, 2) NOT NULL,
    taxes NUMERIC(10, 2) NOT NULL,
    total NUMERIC(10, 2) NOT NULL,
    currency VARCHAR(4) NOT NULL DEFAULT 'USD',
    customer_info_json JSONB NOT NULL,
    status VARCHAR(32) NOT NULL DEFAULT 'PENDING_CONFIRMATION' CHECK (status IN (
        'PENDING_CONFIRMATION', 'CONFIRMED', 'IN_REVIEW', 'TOOLPATH_VERIFIED', 'IN_PRODUCTION', 'COMPLETED', 'CANCELED'
    )),
    idempotency_key VARCHAR(128) UNIQUE,
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_quotes_user_id ON quotes(user_id);
CREATE INDEX IF NOT EXISTS idx_quotes_status ON quotes(status);
CREATE INDEX IF NOT EXISTS idx_quotes_facility_id ON quotes(facility_id);

-- ----------------------------------------------------------------------------
-- 9. MANUFACTURING ORDERS
-- Created upon quote confirmation
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS orders (
    id VARCHAR(64) PRIMARY KEY,
    order_number VARCHAR(32) UNIQUE NOT NULL,
    quote_id VARCHAR(64) NOT NULL REFERENCES quotes(id),
    user_id VARCHAR(64) NOT NULL REFERENCES users(id),
    status VARCHAR(32) NOT NULL DEFAULT 'SUBMITTED' CHECK (status IN (
        'SUBMITTED', 'CONFIRMED', 'TOOLPATH_GENERATED', 'CNC_MILLING', 'HAND_FINISHING', 'DISPATCHED', 'DELIVERED', 'CANCELED'
    )),
    total_amount NUMERIC(10, 2) NOT NULL,
    currency VARCHAR(4) NOT NULL DEFAULT 'USD',
    tracking_reference VARCHAR(64),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_orders_user_id ON orders(user_id);
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);

-- ----------------------------------------------------------------------------
-- 10. IDEMPOTENCY KEYS
-- Prevents duplicate state changes and double-spending
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS idempotency_keys (
    key VARCHAR(128) PRIMARY KEY,
    user_id VARCHAR(64) NOT NULL,
    request_path VARCHAR(255) NOT NULL,
    response_code INTEGER NOT NULL,
    response_body_json JSONB NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_idempotency_expires ON idempotency_keys(expires_at);

-- ----------------------------------------------------------------------------
-- 11. CENTRALIZED SECURITY AUDIT LOGS
-- Sensitive data (passwords, tokens, cards) is never logged
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS security_audit_logs (
    id VARCHAR(64) PRIMARY KEY,
    event_type VARCHAR(64) NOT NULL,
    user_id VARCHAR(64),
    ip_address VARCHAR(45),
    user_agent TEXT,
    severity VARCHAR(16) NOT NULL DEFAULT 'INFO' CHECK (severity IN ('INFO', 'WARNING', 'ALERT', 'CRITICAL')),
    details_json JSONB,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_audit_event_type ON security_audit_logs(event_type);
CREATE INDEX IF NOT EXISTS idx_audit_user_id ON security_audit_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_audit_created_at ON security_audit_logs(created_at);
