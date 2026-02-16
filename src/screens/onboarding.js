'use strict';

const chalk = require('chalk');
const inquirer = require('inquirer');
const { supabase } = require('../lib/supabase');
const { createInviteCode } = require('../lib/join-code');
const { showAdminShareCodeScreen } = require('./AdminShareCode');
const { showSitterEnterCodeScreen } = require('./SitterEnterCode');

// ──────────────────────────────────────────────
// Onboarding entry point
// ──────────────────────────────────────────────

/**
 * Main onboarding flow. Determines the user's role and
 * routes them through the appropriate path.
 *
 * Admin path:
 *   sign up / log in → create household → generate join code → main app
 *
 * Sitter path:
 *   sign up / log in → enter join code → main app
 */
async function startOnboarding() {
  console.log('');
  console.log(chalk.bold.cyan('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━'));
  console.log(chalk.bold.cyan('         Welcome'));
  console.log(chalk.bold.cyan('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━'));
  console.log('');

  // Step 1: Auth — sign up or log in
  const user = await authFlow();
  if (!user) return null;

  // Step 2: Check if user already belongs to a household
  const existingHousehold = await getUserHousehold(user.id);
  if (existingHousehold) {
    console.log(chalk.green(`  You're already in household "${existingHousehold.name || existingHousehold.id}".`));
    return { householdId: existingHousehold.id, role: existingHousehold.role };
  }

  // Step 3: Role selection
  const { role } = await inquirer.prompt([
    {
      type: 'list',
      name: 'role',
      message: 'How are you using this app?',
      choices: [
        { name: 'I am a parent / household admin', value: 'admin' },
        { name: 'I am a babysitter (I have a join code)', value: 'sitter' },
      ],
    },
  ]);

  if (role === 'admin') {
    return adminOnboarding(user);
  } else {
    return sitterOnboarding(user);
  }
}

// ──────────────────────────────────────────────
// Auth flow
// ──────────────────────────────────────────────

async function authFlow() {
  const { authAction } = await inquirer.prompt([
    {
      type: 'list',
      name: 'authAction',
      message: 'Do you have an account?',
      choices: [
        { name: 'Sign up (new account)', value: 'signup' },
        { name: 'Log in (existing account)', value: 'login' },
      ],
    },
  ]);

  const { email } = await inquirer.prompt([
    { type: 'input', name: 'email', message: 'Email:' },
  ]);

  const { password } = await inquirer.prompt([
    { type: 'password', name: 'password', message: 'Password:', mask: '*' },
  ]);

  if (authAction === 'signup') {
    const { data, error } = await supabase.auth.signUp({ email, password });
    if (error) {
      console.log(chalk.red(`  Sign-up failed: ${error.message}`));
      return null;
    }
    console.log(chalk.green('  Account created.'));
    return data.user;
  } else {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      console.log(chalk.red(`  Login failed: ${error.message}`));
      return null;
    }
    console.log(chalk.green('  Logged in.'));
    return data.user;
  }
}

// ──────────────────────────────────────────────
// Admin onboarding
// ──────────────────────────────────────────────

async function adminOnboarding(user) {
  console.log('');
  console.log(chalk.bold('  Set up your household'));
  console.log('');

  const { householdName } = await inquirer.prompt([
    { type: 'input', name: 'householdName', message: 'Household name:' },
  ]);

  // Create household
  const { data: household, error: hhError } = await supabase
    .from('households')
    .insert({ name: householdName })
    .select('id')
    .single();

  if (hhError) {
    console.log(chalk.red(`  Failed to create household: ${hhError.message}`));
    return null;
  }

  // Add the admin as a household member
  const { error: memberError } = await supabase
    .from('household_members')
    .insert({
      household_id: household.id,
      user_id: user.id,
      role: 'admin',
    });

  if (memberError) {
    console.log(chalk.red(`  Failed to add you as admin: ${memberError.message}`));
    return null;
  }

  console.log(chalk.green(`  Household "${householdName}" created.`));

  // Generate a join code
  const invite = await createInviteCode(household.id);
  console.log('');
  console.log(chalk.bold.green(`  Your join code: ${invite.code}`));
  console.log(chalk.gray(`  Share this with your sitter.`));

  // Show the Share Code screen so admin can copy / regenerate
  await showAdminShareCodeScreen(household.id);

  return { householdId: household.id, role: 'admin' };
}

// ──────────────────────────────────────────────
// Sitter onboarding
// ──────────────────────────────────────────────

async function sitterOnboarding(_user) {
  const householdId = await showSitterEnterCodeScreen();

  if (!householdId) {
    console.log(chalk.yellow('  Onboarding cancelled.'));
    return null;
  }

  return { householdId, role: 'sitter' };
}

// ──────────────────────────────────────────────
// Helpers
// ──────────────────────────────────────────────

async function getUserHousehold(userId) {
  const { data, error } = await supabase
    .from('household_members')
    .select('household_id, role, households(id, name)')
    .eq('user_id', userId)
    .limit(1)
    .maybeSingle();

  if (error || !data) return null;

  return {
    id: data.household_id,
    role: data.role,
    name: data.households?.name ?? null,
  };
}

module.exports = { startOnboarding };
