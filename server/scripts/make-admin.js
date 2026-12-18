// npm run make-admin -- someone@example.com   (spec §6.6; works locally and from Render's shell)
import { connectDb, disconnectDb } from '../src/config/db.js';
import { User } from '../src/models/User.js';

const email = String(process.argv[2] ?? '')
  .trim()
  .toLowerCase();
if (!email || !email.includes('@')) {
  console.error('Usage: npm run make-admin -- someone@example.com');
  process.exit(1);
}

await connectDb();
try {
  const user = await User.findOne(
    { email },
    'name email role emailVerified isBlocked deletedAt',
  ).lean();
  if (!user || user.deletedAt) {
    console.error(`No account found for ${email}. Sign up on the site first, then run this again.`);
    process.exitCode = 1;
  } else if (!user.emailVerified) {
    console.error(
      `${email} hasn't confirmed their email yet. Finish sign-up first, then run this again.`,
    );
    process.exitCode = 1;
  } else if (user.isBlocked) {
    console.error(`${email} is blocked. Unblock the account before making it an admin.`);
    process.exitCode = 1;
  } else if (user.role === 'admin') {
    console.log(`${user.name} <${email}> is already an admin.`);
  } else {
    await User.updateOne({ _id: user._id }, { $set: { role: 'admin' } });
    console.log(
      `Done: ${user.name} <${email}> is now an admin. Reload the site to see the Admin link.`,
    );
  }
} finally {
  await disconnectDb();
}
