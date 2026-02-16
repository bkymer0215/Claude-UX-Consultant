'use strict';

const chalk = require('chalk');
const inquirer = require('inquirer');
const { createInviteCode, getActiveInvite, regenerateCode } = require('../lib/join-code');

/**
 * Admin "Share Join Code" screen.
 *
 * Flow:
 *  1. Fetch the active invite for the household (if any).
 *  2. If none exists, auto-generate one.
 *  3. Display the 6-digit code and expiration date.
 *  4. Offer a "Regenerate" option that invalidates the prior code.
 *
 * @param {string} householdId  UUID of the admin's household
 * @returns {Promise<{code: string, expiresAt: string}>}
 */
async function showAdminShareCodeScreen(householdId) {
  console.log('');
  console.log(chalk.bold.cyan('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━'));
  console.log(chalk.bold.cyan('       Share Join Code'));
  console.log(chalk.bold.cyan('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━'));
  console.log('');

  // Fetch or create the active invite
  let invite = await getActiveInvite(householdId);

  if (!invite) {
    console.log(chalk.yellow('No active join code found. Generating one...'));
    invite = await createInviteCode(householdId);
  }

  displayCode(invite);

  // Interactive loop: let admin regenerate or exit
  let done = false;
  while (!done) {
    const { action } = await inquirer.prompt([
      {
        type: 'list',
        name: 'action',
        message: 'What would you like to do?',
        choices: [
          { name: 'Regenerate code (invalidates current code)', value: 'regenerate' },
          { name: 'Done — go back', value: 'done' },
        ],
      },
    ]);

    if (action === 'regenerate') {
      console.log('');
      console.log(chalk.yellow('Regenerating join code...'));
      invite = await regenerateCode(householdId);
      console.log(chalk.green('New code generated successfully.'));
      console.log('');
      displayCode(invite);
    } else {
      done = true;
    }
  }

  return invite;
}

/**
 * Pretty-print the join code and expiration.
 */
function displayCode(invite) {
  const expiresDate = new Date(invite.expiresAt).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  console.log(chalk.white('  Give this code to your sitter so they can join'));
  console.log(chalk.white('  your household in the app.'));
  console.log('');
  console.log(chalk.bold.white('  Join Code:'));
  console.log('');
  console.log(chalk.bold.green(`      ${formatCode(invite.code)}`));
  console.log('');
  console.log(chalk.gray(`  Expires: ${expiresDate}`));
  console.log('');
}

/**
 * Format a 6-digit code with a dash in the middle for readability.
 * "493201" → "493-201"
 */
function formatCode(code) {
  return `${code.slice(0, 3)}-${code.slice(3)}`;
}

module.exports = { showAdminShareCodeScreen };
