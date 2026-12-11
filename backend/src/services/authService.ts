import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import type { Clock } from '../clock';
import { ConflictError, UnauthorizedError, ValidationError } from '../errors';
import type { Role, User, UserRepository, UserWithPassword } from '../repositories/userRepository';
import { requireEmail, requireString, type Body } from '../validation';

const MIN_PASSWORD_LENGTH = 8;
const BCRYPT_ROUNDS = 10;

export interface AuthResult {
  token: string;
  user: User;
}

/** Identity extracted from a verified token and attached to authenticated requests. */
export interface AuthUser {
  id: number;
  role: Role;
}

export interface AuthOptions {
  jwtSecret: string;
  jwtExpiresIn?: string;
}

/** Registration, login and token issuing/verification. */
export class AuthService {
  constructor(
    private readonly users: UserRepository,
    private readonly clock: Clock,
    private readonly options: AuthOptions,
  ) {}

  async register(body: Body): Promise<AuthResult> {
    const name = requireString(body, 'name', 'Name', 100);
    const email = requireEmail(body);
    const password = body.password;
    if (typeof password !== 'string' || password.length < MIN_PASSWORD_LENGTH) {
      throw new ValidationError(`Password must be at least ${MIN_PASSWORD_LENGTH} characters`);
    }
    if (this.users.findByEmail(email)) {
      throw new ConflictError('This email is already registered');
    }

    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
    // Role is never taken from the request: everyone signs up as a regular user.
    const user = this.users.create({ name, email, passwordHash, role: 'user', createdAt: this.clock.now().toISOString() });
    return this.issue(user);
  }

  async login(body: Body): Promise<AuthResult> {
    const email = requireEmail(body);
    const password = body.password;
    if (typeof password !== 'string' || password === '') {
      throw new ValidationError('Password is required');
    }

    const user = this.users.findByEmail(email);
    // Same message for unknown email and wrong password, so accounts can't be enumerated.
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      throw new UnauthorizedError('Invalid email or password');
    }
    return this.issue(user);
  }

  /** Verifies a bearer token and returns who it belongs to. */
  verify(token: string): AuthUser {
    try {
      const payload = jwt.verify(token, this.options.jwtSecret) as jwt.JwtPayload;
      const id = Number(payload.sub);
      const user = this.users.findById(id);
      // Re-read the user so deleted accounts and role changes take effect immediately.
      if (!user) throw new UnauthorizedError('Invalid or expired token');
      return { id: user.id, role: user.role };
    } catch {
      throw new UnauthorizedError('Invalid or expired token');
    }
  }

  private issue(user: UserWithPassword): AuthResult {
    const token = jwt.sign({ role: user.role }, this.options.jwtSecret, {
      subject: String(user.id),
      expiresIn: (this.options.jwtExpiresIn ?? '7d') as jwt.SignOptions['expiresIn'],
    });
    return { token, user: toPublicUser(user) };
  }
}

/** Strips the password hash before a user leaves the service layer. */
export function toPublicUser({ passwordHash: _hash, ...user }: UserWithPassword): User {
  return user;
}
