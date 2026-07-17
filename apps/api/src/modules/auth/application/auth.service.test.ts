import { describe, it, expect, vi, beforeEach } from 'vitest';
import { AuthService } from './auth.service';
import { AuthRepository } from '../domain/auth.repository';
import Redis from 'ioredis';
import argon2 from 'argon2';

vi.mock('argon2', () => ({
  default: {
    hash: vi.fn().mockResolvedValue('hashed_password'),
    verify: vi.fn().mockImplementation(async (hash: string, pass: string) => pass === 'password123')
  }
}));

describe('AuthService', () => {
  let authRepository: AuthRepository;
  let redis: Redis;
  let authService: AuthService;

  beforeEach(() => {
    authRepository = {
      findByUsername: vi.fn(),
      findById: vi.fn(),
      create: vi.fn(),
    } as unknown as AuthRepository;

    redis = {
      set: vi.fn(),
      get: vi.fn(),
      del: vi.fn(),
    } as unknown as Redis;

    authService = new AuthService(authRepository, redis);
  });

  it('should register a new user successfully', async () => {
    const mockUser = { id: '1', username: 'testuser', passwordHash: 'hashed_password', createdAt: new Date(), updatedAt: new Date() };
    vi.mocked(authRepository.findByUsername).mockResolvedValue(null);
    vi.mocked(authRepository.create).mockResolvedValue(mockUser);

    const result = await authService.register('testuser', 'password123');
    expect(result).toEqual(mockUser);
    expect(authRepository.create).toHaveBeenCalledWith({ username: 'testuser', passwordHash: 'hashed_password' });
  });

  it('should fail registration if username is too short', async () => {
    await expect(authService.register('te', 'password123')).rejects.toThrow('Username must be at least 3 characters long');
  });

  it('should fail registration if password is too short', async () => {
    await expect(authService.register('testuser', 'pass')).rejects.toThrow('Password must be at least 8 characters long');
  });

  it('should login successfully with correct credentials', async () => {
    const mockUser = { id: '1', username: 'testuser', passwordHash: 'hashed_password', createdAt: new Date(), updatedAt: new Date() };
    vi.mocked(authRepository.findByUsername).mockResolvedValue(mockUser);
    vi.mocked(redis.set).mockResolvedValue('OK');

    const result = await authService.login('testuser', 'password123');
    expect(result.token).toBeDefined();
    expect(result.user.username).toBe('testuser');
    expect(redis.set).toHaveBeenCalled();
  });

  it('should reject login with wrong password', async () => {
    const mockUser = { id: '1', username: 'testuser', passwordHash: 'hashed_password', createdAt: new Date(), updatedAt: new Date() };
    vi.mocked(authRepository.findByUsername).mockResolvedValue(mockUser);

    await expect(authService.login('testuser', 'wrongpass')).rejects.toThrow('Invalid username or password');
  });
});
