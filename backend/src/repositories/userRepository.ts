import type { Database } from '../db/database';

export type Role = 'user' | 'admin';

export interface User {
  id: number;
  name: string;
  email: string;
  role: Role;
  createdAt: string;
}

export interface UserWithPassword extends User {
  passwordHash: string;
}

interface UserRow {
  id: number;
  name: string;
  email: string;
  password_hash: string;
  role: Role;
  created_at: string;
}

const toUser = (row: UserRow): UserWithPassword => ({
  id: row.id,
  name: row.name,
  email: row.email,
  role: row.role,
  createdAt: row.created_at,
  passwordHash: row.password_hash,
});

/** Data access for the `users` table. Knows SQL, knows nothing about HTTP or rules. */
export class UserRepository {
  constructor(private readonly db: Database) {}

  findByEmail(email: string): UserWithPassword | undefined {
    const row = this.db.prepare('SELECT * FROM users WHERE email = ?').get(email) as UserRow | undefined;
    return row && toUser(row);
  }

  findById(id: number): UserWithPassword | undefined {
    const row = this.db.prepare('SELECT * FROM users WHERE id = ?').get(id) as UserRow | undefined;
    return row && toUser(row);
  }

  create(input: { name: string; email: string; passwordHash: string; role: Role; createdAt: string }): UserWithPassword {
    const result = this.db
      .prepare('INSERT INTO users (name, email, password_hash, role, created_at) VALUES (?, ?, ?, ?, ?)')
      .run(input.name, input.email, input.passwordHash, input.role, input.createdAt);
    return this.findById(Number(result.lastInsertRowid))!;
  }

  setRole(id: number, role: Role): void {
    this.db.prepare('UPDATE users SET role = ? WHERE id = ?').run(role, id);
  }
}
