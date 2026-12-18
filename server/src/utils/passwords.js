import bcrypt from 'bcrypt';

const COST = 12; // spec §6.2

export const hashPassword = (password) => bcrypt.hash(password, COST);

// Compared against when the user doesn't exist, so response time doesn't reveal it (spec §6.3).
const DUMMY_HASH = bcrypt.hashSync('dummy-password-for-timing', COST);

export async function verifyPassword(password, hash) {
  return bcrypt.compare(password, hash ?? DUMMY_HASH);
}
