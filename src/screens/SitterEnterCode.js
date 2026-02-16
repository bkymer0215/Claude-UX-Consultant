'use strict';

const chalk = require('chalk');
const inquirer = require('inquirer');
const { redeemJoinCode } = require('../lib/join-code');

/**
 * Sitter "Enter Join Code" screen.
 *
 * Flow:
 *  1. Prompt the sitter for a 6-digit join code.
 *  2. Validate format client-side.
 *  3. Call the RPC to redeem the code.
 *  4. On success, return the household_id so navigation can proceed.
 *  5. On failure, show the error and let the sitter retry.
 *
 * @returns {Promise<string>} household_id UUID on success
 */
async function showSitterEnterCodeScreen() {
  console.log('');
  console.log(chalk.bold.cyan('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━'));
  console.log(chalk.bold.cyan('       Enter Join Code'));
  console.log(chalk.bold.cyan('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━'));
  console.log('');
  console.log(chalk.white('  Enter the 6-digit code your household'));
  console.log(chalk.white('  admin shared with you.'));
  console.log('');

  while (true) {
    const { rawCode } = await inquirer.prompt([
      {
        type: 'input',
        name: 'rawCode',
        message: 'Join code:',
        validate: (input) => {
          const cleaned = input.replace(/[\s-]/g, '');
          if (!/^\d{6}$/.test(cleaned)) {
            return 'Please enter a valid 6-digit code (e.g. 493201 or 493-201).';
          }
          return true;
        },
      },
    ]);

    // Strip dashes/spaces the user may have typed
    const code = rawCode.replace(/[\s-]/g, '');

    console.log('');
    console.log(chalk.gray('  Validating code...'));

    try {
      const householdId = await redeemJoinCode(code);

      console.log('');
      console.log(chalk.bold.green('  Success! You have joined the household.'));
      console.log('');

      return householdId;
    } catch (err) {
      console.log('');
      console.log(chalk.red(`  ${err.message}`));
      console.log('');

      const { tryAgain } = await inquirer.prompt([
        {
          type: 'confirm',
          name: 'tryAgain',
          message: 'Try a different code?',
          default: true,
        },
      ]);

      if (!tryAgain) {
        return null;
      }

      console.log('');
    }
  }
}

module.exports = { showSitterEnterCodeScreen };
