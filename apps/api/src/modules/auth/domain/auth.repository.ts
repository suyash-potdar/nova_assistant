import { User } from "./user.entity";

export interface AuthRepository {
  findByUsername(username: string): Promise<User | null>;
  findById(id: string): Promise<User | null>;
  create(user: Omit<User, "id" | "createdAt" | "updatedAt">): Promise<User>;
}
export const AUTH_REPOSITORY_TOKEN = "AuthRepository";
