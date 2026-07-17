import crypto from "crypto";
import argon2 from "argon2";
import Redis from "ioredis";
import { AuthRepository } from "../domain/auth.repository";
import { User } from "../domain/user.entity";
import {
  AuthError,
  ConflictError,
  ValidationError,
} from "../../../shared/errors/app-error";

export class AuthService {
  private sessionPrefix = "session:";
  private sessionTtl = 7 * 24 * 60 * 60; // 7 days in seconds

  constructor(
    private authRepository: AuthRepository,
    private redis: Redis,
  ) {}

  async register(username: string, password: string): Promise<User> {
    if (!username || username.trim().length < 3) {
      throw new ValidationError("Username must be at least 3 characters long");
    }
    if (!password || password.length < 8) {
      throw new ValidationError("Password must be at least 8 characters long");
    }

    const existing = await this.authRepository.findByUsername(username);
    if (existing) {
      throw new ConflictError("Username already exists");
    }

    const passwordHash = await argon2.hash(password);
    return this.authRepository.create({ username, passwordHash });
  }

  async login(
    username: string,
    password: string,
  ): Promise<{ token: string; user: Omit<User, "passwordHash"> }> {
    const user = await this.authRepository.findByUsername(username);
    if (!user) {
      throw new AuthError("Invalid username or password");
    }

    const valid = await argon2.verify(user.passwordHash, password);
    if (!valid) {
      throw new AuthError("Invalid username or password");
    }

    const token = crypto.randomBytes(32).toString("hex");
    await this.redis.set(
      `${this.sessionPrefix}${token}`,
      user.id,
      "EX",
      this.sessionTtl,
    );

    const { passwordHash, ...userWithoutPassword } = user;
    return { token, user: userWithoutPassword };
  }

  async logout(token: string): Promise<void> {
    await this.redis.del(`${this.sessionPrefix}${token}`);
  }

  async validateSession(
    token: string,
  ): Promise<Omit<User, "passwordHash"> | null> {
    const userId = await this.redis.get(`${this.sessionPrefix}${token}`);
    if (!userId) return null;

    const user = await this.authRepository.findById(userId);
    if (!user) return null;

    const { passwordHash, ...userWithoutPassword } = user;
    return userWithoutPassword;
  }
}
export const AUTH_SERVICE_TOKEN = "AuthService";
