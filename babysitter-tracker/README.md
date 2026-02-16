# Babysitter Time Tracker

A cross-platform mobile app (iOS/Android) for tracking babysitter hours with real-time sync between parent (admin) and sitter.

Built with React Native + Expo, TypeScript, and Supabase (Postgres + Auth + Realtime).

## Features

- **Clock In/Out** with live running timer
- **Manual time entries** with date/time selection
- **Calendar view** (Jan–Dec 2026 only) with daily hour totals
- **Day detail** with entry list, approval controls
- **Summary** with week/month totals and estimated pay
- **CSV export** via native share sheet
- **Approval/Lock** system — admin approves entries, locking them from sitter edits
- **Realtime sync** — changes appear on both devices instantly
- **Midnight split** — shifts crossing midnight auto-split into two entries
- **Overlap prevention** — DB-level trigger prevents overlapping entries
- **Role-based access** — admin sees Settings, sitter sees Profile/Help

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Mobile Framework | React Native + Expo |
| Language | TypeScript |
| Backend/DB | Supabase (Postgres) |
| Auth | Supabase Auth (email/password) |
| Realtime | Supabase Realtime subscriptions |
| Timezone | date-fns + date-fns-tz (America/New_York) |

## Setup Instructions

### 1. Create Supabase Project

1. Go to [supabase.com](https://supabase.com) and create a new project
2. Note your **Project URL** and **anon public key** (Settings > API)

### 2. Run SQL Migration

1. Go to the Supabase Dashboard > SQL Editor
2. Open `supabase/MIGRATIONS.sql` from this repo
3. Run the entire file — it creates:
   - Tables: `households`, `household_members`, `settings`, `time_entries`
   - Helper functions: `is_household_member`, `is_household_admin`, `get_my_household`
   - Overlap prevention trigger
   - Auto-update `updated_at` triggers
   - Row Level Security policies on all tables
   - Realtime publication for `time_entries`

### 3. Enable Realtime

1. Go to Database > Replication in the Supabase dashboard
2. Ensure `time_entries` is listed under the `supabase_realtime` publication
3. (The migration script does this automatically, but verify)

### 4. Configure Auth

1. Go to Authentication > Settings in Supabase
2. Ensure **Email** provider is enabled
3. For development, you may want to disable email confirmation (Auth > Settings > toggle off "Enable email confirmations")

### 5. Set Up the App

```bash
cd babysitter-tracker

# Install dependencies
npm install

# Create environment file
cp .env.example .env
# Edit .env with your Supabase URL and anon key:
# EXPO_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
# EXPO_PUBLIC_SUPABASE_ANON_KEY=your-anon-key

# Start Expo dev server
npx expo start
```

### 6. Run on Device

- **iOS Simulator**: Press `i` in the Expo terminal
- **Android Emulator**: Press `a` in the Expo terminal
- **Physical device**: Scan the QR code with Expo Go app

### 7. First-Time Setup (Onboarding)

1. **Admin (Parent)**: Sign up, choose "I'm a Parent", create a household
2. Note the **Household Join Code** displayed after creation
3. **Sitter**: Sign up on their device, choose "I'm a Babysitter", enter the join code
4. Both users now share the same household and see time entries in real-time

## Project Structure

```
babysitter-tracker/
├── App.tsx                           # Entry point with auth routing
├── src/
│   ├── contexts/
│   │   └── AuthContext.tsx           # Auth state + household info
│   ├── hooks/
│   │   ├── useTimeEntries.ts        # CRUD + realtime for time entries
│   │   ├── useActiveShift.ts        # Clock in/out logic
│   │   └── useSettings.ts           # Household settings
│   ├── screens/
│   │   ├── LoginScreen.tsx           # Email/password login
│   │   ├── SignUpScreen.tsx          # Account creation
│   │   ├── OnboardingScreen.tsx      # Household create/join
│   │   ├── TodayScreen.tsx           # Clock in/out + today's entries
│   │   ├── CalendarScreen.tsx        # Month grid with day summaries
│   │   ├── DayDetailScreen.tsx       # Day entries + approval
│   │   ├── SummaryScreen.tsx         # Week/month totals + CSV export
│   │   └── SettingsScreen.tsx        # Admin settings / Sitter profile
│   ├── components/
│   │   ├── TimerCard.tsx             # Live running timer display
│   │   ├── EntryList.tsx             # Entry cards with actions
│   │   └── ManualEntryModal.tsx      # Manual entry form
│   ├── navigation/
│   │   └── AppNavigator.tsx          # Bottom tab navigation
│   ├── utils/
│   │   ├── supabase.ts              # Supabase client init
│   │   ├── timezone.ts              # Eastern timezone helpers
│   │   ├── duration.ts              # Duration calculation + formatting
│   │   ├── midnightSplit.ts         # Midnight boundary split logic
│   │   └── csv.ts                   # CSV generation
│   └── types/
│       └── database.ts              # TypeScript types for DB rows
├── supabase/
│   └── MIGRATIONS.sql               # Complete DB schema + RLS + triggers
├── package.json
├── tsconfig.json
├── app.json
└── .env.example
```

## Data Model

### households
Represents a family unit. Contains year boundaries (2026).

### household_members
Links users to households with a role (`admin` or `sitter`).

### settings
Per-household settings: hourly rate, sitter edit permissions.

### time_entries
The core data. Each row represents a work period with:
- `work_date`: Calendar date in America/New_York
- `start_utc` / `end_utc`: Timestamps stored in UTC
- `break_minutes`: Break time to deduct
- `approved`: Lock flag set by admin
- `is_active`: True during an active clock-in (before clock-out)

## Key Logic

### Midnight Split
When a sitter clocks out past midnight Eastern, the shift is automatically split:
- Entry 1: original start → 11:59:59 PM on the start date
- Entry 2: 12:00:00 AM → actual end time on the next date

### Overlap Prevention
A database trigger checks for overlapping time ranges per sitter within the same household. Admin can bypass with `admin_override = true`.

### Approval/Lock
- Admin approves entries → `approved = true`, `approved_by`, `approved_at` set
- Sitter cannot edit/delete approved entries unless `allow_sitter_edit_approved` is enabled in settings
- Admin can always edit/delete any entry

### 2026 Enforcement
- Calendar navigation is locked to Jan–Dec 2026
- Date pickers validate against 2026 boundaries
- DB constraint: `work_date BETWEEN '2026-01-01' AND '2026-12-31'`

## Test Plan

### Clock In/Out
- [ ] Sitter can clock in (green button appears, timer starts)
- [ ] Double clock-in is prevented (error shown)
- [ ] Sitter can clock out (timer stops, entry created)
- [ ] Entry appears in today's list after clock-out
- [ ] Live timer updates every second

### Manual Entry
- [ ] Can add manual entry for today
- [ ] Can add manual entry for a past 2026 date
- [ ] Cannot add entry outside 2026 (error shown)
- [ ] Break minutes deducted from duration display
- [ ] Notes saved correctly

### Overlap Prevention
- [ ] Adding overlapping manual entry shows error
- [ ] Admin with override can create overlapping entry

### Midnight Split
- [ ] Clock in at 11 PM, clock out at 1 AM → two entries created
- [ ] Entry 1 ends at 11:59:59 PM, Entry 2 starts at 12:00:00 AM
- [ ] Both entries have correct work_date values

### Approval/Lock
- [ ] Admin can approve individual entry (lock icon appears)
- [ ] Admin can unapprove (lock removed)
- [ ] Admin can "Approve All" on day detail
- [ ] Sitter cannot edit/delete approved entry (when setting is off)
- [ ] Sitter can edit approved entry when setting is on
- [ ] Admin can always edit/delete any entry

### Sitter Edit Restrictions
- [ ] Sitter can edit own unapproved entries
- [ ] Sitter cannot edit other sitter's entries
- [ ] Sitter cannot edit approved entries (default)
- [ ] Toggle in Settings enables sitter editing approved entries

### Realtime Sync
- [ ] Admin adds entry → appears on sitter's device
- [ ] Sitter clocks out → entry appears on admin's device
- [ ] Admin approves → lock icon appears on sitter's view
- [ ] Delete propagates in real-time

### CSV Export
- [ ] Export from Summary tab generates valid CSV
- [ ] CSV columns: date, start_local, end_local, break_minutes, duration_hours, notes, created_by_role, approved
- [ ] Times displayed in Eastern timezone
- [ ] Share sheet opens with CSV file
- [ ] Export all from Settings works

### 2026 Boundary Enforcement
- [ ] Calendar cannot navigate before January 2026
- [ ] Calendar cannot navigate after December 2026
- [ ] Summary week/month selectors stay within 2026
- [ ] Manual entry rejects dates outside 2026
- [ ] Clock-in prevented outside 2026 (edge case)

### Auth & Onboarding
- [ ] New user can sign up
- [ ] Existing user can sign in
- [ ] Admin can create household
- [ ] Sitter can join with household code
- [ ] Sign out works and returns to login

### Role-Based UI
- [ ] Admin sees "Settings" tab with rate, permissions, data export
- [ ] Sitter sees "Profile" tab with info and help
- [ ] Admin sees approve/unapprove buttons on entries
- [ ] Sitter does not see approve buttons

## Troubleshooting

**"Supabase URL or Anon Key not set"**
- Ensure `.env` file exists with correct values
- Restart Expo after changing env vars

**RLS policy errors (permission denied)**
- Verify the migration ran completely
- Check that `is_household_member` and `is_household_admin` functions exist
- Verify the user is in `household_members` for their household

**Realtime not working**
- Check that `time_entries` is in the `supabase_realtime` publication
- Verify Realtime is enabled in Supabase project settings

**Clock-in creates entry but timer doesn't show**
- The `is_active` flag must be `true` on the entry
- Check `useActiveShift` hook is mounted

**Overlap error on valid entries**
- The trigger compares `tstzrange` — ensure entries don't share any time span
- Admin can set `admin_override = true` to bypass
