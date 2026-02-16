-- ============================================================
-- Babysitter Tracker - Supabase Migration
-- Run this entire file in the Supabase SQL Editor
-- ============================================================

-- 1) HELPER FUNCTIONS
-- ============================================================

CREATE OR REPLACE FUNCTION is_household_member(p_household_id uuid, p_user_id uuid)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1 FROM household_members
    WHERE household_id = p_household_id
      AND user_id = p_user_id
  );
$$;

CREATE OR REPLACE FUNCTION is_household_admin(p_household_id uuid, p_user_id uuid)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1 FROM household_members
    WHERE household_id = p_household_id
      AND user_id = p_user_id
      AND role = 'admin'
  );
$$;

-- 2) TABLES
-- ============================================================

CREATE TABLE households (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  year_start date NOT NULL DEFAULT '2026-01-01',
  year_end date NOT NULL DEFAULT '2026-12-31',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE household_members (
  household_id uuid NOT NULL REFERENCES households(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('admin', 'sitter')),
  display_name text,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (household_id, user_id)
);

CREATE TABLE settings (
  household_id uuid PRIMARY KEY REFERENCES households(id) ON DELETE CASCADE,
  hourly_rate numeric(10,2) NOT NULL DEFAULT 0,
  allow_sitter_edit_approved boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE time_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  household_id uuid NOT NULL REFERENCES households(id) ON DELETE CASCADE,
  sitter_user_id uuid NOT NULL REFERENCES auth.users(id),
  work_date date NOT NULL,
  start_utc timestamptz NOT NULL,
  end_utc timestamptz NOT NULL,
  break_minutes int NOT NULL DEFAULT 0,
  notes text,
  created_by uuid NOT NULL REFERENCES auth.users(id),
  created_by_role text NOT NULL CHECK (created_by_role IN ('admin', 'sitter')),
  approved boolean NOT NULL DEFAULT false,
  approved_by uuid REFERENCES auth.users(id),
  approved_at timestamptz,
  admin_override boolean NOT NULL DEFAULT false,
  is_active boolean NOT NULL DEFAULT false, -- true when clocked in, no end yet
  updated_at timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT end_after_start CHECK (end_utc > start_utc),
  CONSTRAINT work_date_in_2026 CHECK (work_date >= '2026-01-01' AND work_date <= '2026-12-31')
);

-- Index for fast lookups
CREATE INDEX idx_time_entries_household ON time_entries(household_id);
CREATE INDEX idx_time_entries_sitter ON time_entries(sitter_user_id);
CREATE INDEX idx_time_entries_work_date ON time_entries(work_date);
CREATE INDEX idx_time_entries_active ON time_entries(sitter_user_id, is_active) WHERE is_active = true;

-- 3) OVERLAP PREVENTION TRIGGER
-- ============================================================

CREATE OR REPLACE FUNCTION check_time_entry_overlap()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  overlap_count int;
BEGIN
  -- Skip overlap check if admin_override is true
  IF NEW.admin_override = true THEN
    RETURN NEW;
  END IF;

  SELECT COUNT(*) INTO overlap_count
  FROM time_entries
  WHERE id != COALESCE(NEW.id, '00000000-0000-0000-0000-000000000000'::uuid)
    AND household_id = NEW.household_id
    AND sitter_user_id = NEW.sitter_user_id
    AND tstzrange(start_utc, end_utc, '[)') && tstzrange(NEW.start_utc, NEW.end_utc, '[)')
    AND is_active = false; -- don't compare against active (incomplete) entries

  IF overlap_count > 0 THEN
    RAISE EXCEPTION 'Time entry overlaps with an existing entry for this sitter'
      USING ERRCODE = 'exclusion_violation';
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_check_overlap
  BEFORE INSERT OR UPDATE ON time_entries
  FOR EACH ROW
  WHEN (NEW.is_active = false)
  EXECUTE FUNCTION check_time_entry_overlap();

-- 4) AUTO-UPDATE updated_at
-- ============================================================

CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_time_entries_updated_at
  BEFORE UPDATE ON time_entries
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER trg_settings_updated_at
  BEFORE UPDATE ON settings
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at();

-- 5) ROW LEVEL SECURITY
-- ============================================================

ALTER TABLE households ENABLE ROW LEVEL SECURITY;
ALTER TABLE household_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE time_entries ENABLE ROW LEVEL SECURITY;

-- households policies
CREATE POLICY "Members can view their households"
  ON households FOR SELECT
  USING (is_household_member(id, auth.uid()));

CREATE POLICY "Authenticated users can create households"
  ON households FOR INSERT
  WITH CHECK (auth.uid() IS NOT NULL);

-- household_members policies
CREATE POLICY "Members can view household members"
  ON household_members FOR SELECT
  USING (is_household_member(household_id, auth.uid()));

CREATE POLICY "Admin can insert members"
  ON household_members FOR INSERT
  WITH CHECK (
    -- Either creating yourself as first member (admin) or you're already admin
    (user_id = auth.uid())
    OR is_household_admin(household_id, auth.uid())
  );

CREATE POLICY "Admin can update members"
  ON household_members FOR UPDATE
  USING (is_household_admin(household_id, auth.uid()));

CREATE POLICY "Admin can delete members"
  ON household_members FOR DELETE
  USING (is_household_admin(household_id, auth.uid()));

-- settings policies
CREATE POLICY "Members can view settings"
  ON settings FOR SELECT
  USING (is_household_member(household_id, auth.uid()));

CREATE POLICY "Admin can insert settings"
  ON settings FOR INSERT
  WITH CHECK (is_household_admin(household_id, auth.uid()));

CREATE POLICY "Admin can update settings"
  ON settings FOR UPDATE
  USING (is_household_admin(household_id, auth.uid()));

-- time_entries policies
CREATE POLICY "Members can view entries"
  ON time_entries FOR SELECT
  USING (is_household_member(household_id, auth.uid()));

CREATE POLICY "Admin can insert any entries"
  ON time_entries FOR INSERT
  WITH CHECK (
    is_household_admin(household_id, auth.uid())
  );

CREATE POLICY "Sitter can insert own entries"
  ON time_entries FOR INSERT
  WITH CHECK (
    sitter_user_id = auth.uid()
    AND created_by = auth.uid()
    AND created_by_role = 'sitter'
    AND is_household_member(household_id, auth.uid())
  );

CREATE POLICY "Admin can update any entries"
  ON time_entries FOR UPDATE
  USING (is_household_admin(household_id, auth.uid()));

CREATE POLICY "Sitter can update own unapproved entries"
  ON time_entries FOR UPDATE
  USING (
    sitter_user_id = auth.uid()
    AND is_household_member(household_id, auth.uid())
    AND (
      approved = false
      OR (SELECT allow_sitter_edit_approved FROM settings WHERE settings.household_id = time_entries.household_id)
    )
  );

CREATE POLICY "Admin can delete any entries"
  ON time_entries FOR DELETE
  USING (is_household_admin(household_id, auth.uid()));

CREATE POLICY "Sitter can delete own unapproved entries"
  ON time_entries FOR DELETE
  USING (
    sitter_user_id = auth.uid()
    AND is_household_member(household_id, auth.uid())
    AND (
      approved = false
      OR (SELECT allow_sitter_edit_approved FROM settings WHERE settings.household_id = time_entries.household_id)
    )
  );

-- 6) ENABLE REALTIME for time_entries
-- ============================================================
-- Run this in Supabase Dashboard > Database > Replication
-- or use:
ALTER PUBLICATION supabase_realtime ADD TABLE time_entries;

-- 7) HELPER: Get user's household and role
-- ============================================================

CREATE OR REPLACE FUNCTION get_my_household()
RETURNS TABLE(household_id uuid, role text, display_name text, household_name text)
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  SELECT
    hm.household_id,
    hm.role,
    hm.display_name,
    h.name as household_name
  FROM household_members hm
  JOIN households h ON h.id = hm.household_id
  WHERE hm.user_id = auth.uid()
  LIMIT 1;
$$;
