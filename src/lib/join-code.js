'use strict';

const { supabase } = require('./supabase');

/**
 * Generate a random 6-digit numeric code (zero-padded).
 * @returns {string} e.g. "049312"
 */
function generateCode() {
  return String(Math.floor(Math.random() * 1_000_000)).padStart(6, '0');
}

/**
 * Create a new join-code invite for a household.
 *
 * Before inserting, any existing unused invite for the same household
 * is deleted (one active code per household at a time).
 *
 * @param {string} householdId  UUID of the household
 * @returns {Promise<{code: string, expiresAt: string}>}
 */
async function createInviteCode(householdId) {
  // Delete any prior unused invite for this household (regenerate behaviour)
  await supabase
    .from('household_invites')
    .delete()
    .eq('household_id', householdId)
    .is('used_by', null);

  // Generate a unique 6-digit code with collision retry
  let code;
  let inserted = null;
  const maxAttempts = 5;

  for (let i = 0; i < maxAttempts; i++) {
    code = generateCode();
    const { data, error } = await supabase
      .from('household_invites')
      .insert({
        household_id: householdId,
        code,
        role: 'sitter',
      })
      .select('code, expires_at')
      .single();

    if (!error) {
      inserted = data;
      break;
    }

    // If it's a unique-constraint violation, retry with a new code
    if (error.code === '23505') continue;

    // Any other error is unexpected
    throw new Error(`Failed to create invite: ${error.message}`);
  }

  if (!inserted) {
    throw new Error('Could not generate a unique join code after several attempts.');
  }

  return { code: inserted.code, expiresAt: inserted.expires_at };
}

/**
 * Fetch the current active (unused, unexpired) invite for a household.
 *
 * @param {string} householdId  UUID of the household
 * @returns {Promise<{code: string, expiresAt: string} | null>}
 */
async function getActiveInvite(householdId) {
  const { data, error } = await supabase
    .from('household_invites')
    .select('code, expires_at')
    .eq('household_id', householdId)
    .is('used_by', null)
    .gt('expires_at', new Date().toISOString())
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) throw new Error(`Failed to fetch invite: ${error.message}`);
  return data ? { code: data.code, expiresAt: data.expires_at } : null;
}

/**
 * Redeem a 6-digit join code as the currently authenticated user.
 * Calls the Supabase RPC `join_household_with_code`.
 *
 * @param {string} code  6-digit join code
 * @returns {Promise<string>} household_id UUID
 */
async function redeemJoinCode(code) {
  const { data, error } = await supabase
    .rpc('join_household_with_code', { code });

  if (error) {
    // Map Postgres error codes to user-friendly messages
    const messages = {
      P0001: 'Invalid join code.',
      P0002: 'This join code has already been used.',
      P0003: 'This join code has expired.',
      P0004: 'You are already a member of this household.',
    };
    throw new Error(messages[error.code] || error.message);
  }

  return data; // household_id uuid
}

/**
 * Regenerate the join code for a household.
 * Deletes any prior unused invite and creates a fresh one.
 *
 * @param {string} householdId  UUID of the household
 * @returns {Promise<{code: string, expiresAt: string}>}
 */
async function regenerateCode(householdId) {
  return createInviteCode(householdId);
}

module.exports = {
  generateCode,
  createInviteCode,
  getActiveInvite,
  redeemJoinCode,
  regenerateCode,
};
