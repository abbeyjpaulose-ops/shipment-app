import dotenv from 'dotenv';
import mongoose from 'mongoose';
import bcrypt from 'bcrypt';
import readline from 'readline';
import User from './models/User.js';
import Profile from './models/Profile.js';

dotenv.config();

const MONGO_URI = process.env.MONGO_URI;
if (!MONGO_URI) {
  console.error('Set MONGO_URI in .env');
  process.exit(1);
}

const MIN_LENGTH = 8;

const usage = () => {
  console.error(`Usage: node reset-password.js <username-or-email> [<username-or-email> ...]

Asks for each account's new password (typing is hidden) and updates every
User and Profile record with that username or email.`);
};

const normalizeLoginId = (value) => String(value || '').toLowerCase().trim();

// Prompt without echoing what is typed.
const askHidden = (question) =>
  new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    let muted = false;
    rl._writeToOutput = (text) => {
      if (!muted) rl.output.write(text);
    };
    rl.question(question, (answer) => {
      rl.close();
      process.stdout.write('\n');
      resolve(answer);
    });
    muted = true;
  });

const askNewPassword = async (loginId) => {
  for (;;) {
    const first = await askHidden(`New password for ${loginId}: `);
    if (first.length < MIN_LENGTH) {
      console.log(`  Too short: use at least ${MIN_LENGTH} characters.`);
      continue;
    }
    const second = await askHidden('Type it again: ');
    if (first !== second) {
      console.log('  The two entries did not match. Try again.');
      continue;
    }
    return first;
  }
};

async function main() {
  const loginIds = process.argv.slice(2).map(normalizeLoginId).filter(Boolean);
  if (!loginIds.length) {
    usage();
    process.exit(1);
  }

  await mongoose.connect(MONGO_URI);

  for (const loginId of loginIds) {
    const filter = { $or: [{ username: loginId }, { email: loginId }] };
    const [userCount, profileCount] = await Promise.all([
      User.countDocuments(filter),
      Profile.countDocuments(filter)
    ]);
    if (!userCount && !profileCount) {
      console.log(`No account found for "${loginId}", skipping.`);
      continue;
    }

    const password = await askNewPassword(loginId);
    const passwordHash = await bcrypt.hash(password, 10);
    const [userResult, profileResult] = await Promise.all([
      User.updateMany(filter, { $set: { passwordHash } }),
      Profile.updateMany(filter, { $set: { passwordHash } })
    ]);
    console.log(
      `Updated ${loginId}: ${userResult.modifiedCount} User record(s), ${profileResult.modifiedCount} Profile record(s).`
    );
  }
}

main()
  .catch((err) => {
    console.error('Error:', err.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });
