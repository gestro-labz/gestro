-- Gestrô Migration 0007: Mission Budget & Effort Envelope (REQ-F-020)

ALTER TABLE public.missions
  ADD COLUMN IF NOT EXISTS budget_planned_cents bigint NOT NULL DEFAULT 0 CHECK (budget_planned_cents >= 0),
  ADD COLUMN IF NOT EXISTS budget_spent_cents bigint NOT NULL DEFAULT 0 CHECK (budget_spent_cents >= 0),
  ADD COLUMN IF NOT EXISTS budget_currency text NOT NULL DEFAULT 'USD' CHECK (budget_currency IN ('USD', 'BRL', 'EUR')),
  ADD COLUMN IF NOT EXISTS planned_effort_points integer NOT NULL DEFAULT 40 CHECK (planned_effort_points >= 0);
