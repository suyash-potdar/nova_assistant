import { Db } from "mongodb";
import Redis from "ioredis";
import container from "../../shared/di/container";
import { MongoAuthRepository } from "./infrastructure/mongo-auth.repository";
import { AuthService } from "./application/auth.service";

export function registerAuthModule(db: Db, redis: Redis) {
  const authRepository = new MongoAuthRepository(db);
  container.register("AuthRepository", authRepository);

  const authService = new AuthService(authRepository, redis);
  container.register("AuthService", authService);
}

export * from "./presentation/auth.routes";
export * from "./presentation/auth.middleware";
export * from "./domain/user.entity";
