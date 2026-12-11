import bcrypt from 'bcryptjs';
import type { Clock } from '../clock';
import type { UserRepository } from '../repositories/userRepository';

/**
 * Registration always creates regular users, so the first admin comes from
 * configuration. Creates the account if needed, or promotes an existing one
 * (leaving its password alone). Safe to run on every start-up.
 */
export async function ensureAdmin(
  users: UserRepository,
  clock: Clock,
  credentials: { email: string; password: string; name?: string },
): Promise<void> {
  const email = credentials.email.trim().toLowerCase();
  const existing = users.findByEmail(email);
  if (existing) {
    if (existing.role !== 'admin') users.setRole(existing.id, 'admin');
    return;
  }
  users.create({
    name: credentials.name ?? 'Administrator',
    email,
    passwordHash: await bcrypt.hash(credentials.password, 10),
    role: 'admin',
    createdAt: clock.now().toISOString(),
  });
}
