import Fastify from "fastify";
import cors from "@fastify/cors";
import websocket from "@fastify/websocket";
import dotenv from "dotenv";
import { connectMongo, getDb } from "./shared/infrastructure/mongodb";
import { connectRedis, getRedis } from "./shared/infrastructure/redis";
import { registerAuthModule, authRoutes, requireAuth } from "./modules/auth";
import {
  registerConversationModule,
  conversationRoutes,
} from "./modules/conversation";
import { registerAssistantModule } from "./modules/assistant";
import { registerMemoryModule, memoryRoutes } from "./modules/memory";
import { OllamaAdapter } from "./shared/infrastructure/ollama/ollama.adapter";
import container from "./shared/di/container";
import { AppError } from "./shared/errors/app-error";
import { detectHardware } from "./shared/utils/hardware-detection";

dotenv.config();

const port = process.env.PORT ? parseInt(process.env.PORT, 10) : 3001;
const mongoUri =
  process.env.MONGO_URI || "mongodb://127.0.0.1:27017/nova-assistant";
const redisUri = process.env.REDIS_URI || "redis://127.0.0.1:6379";

async function startServer() {
  let loggerConfig: any = true;
  try {
    require.resolve("pino-pretty");
    loggerConfig = {
      transport: {
        target: "pino-pretty",
        options: {
          translateTime: "HH:MM:ss Z",
          ignore: "pid,hostname",
        },
      },
    };
  } catch {
    // pino-pretty is not installed, fallback to standard JSON logging
  }

  const fastify = Fastify({
    logger: loggerConfig,
  });

  // Register WebSocket Support
  await fastify.register(websocket);

  // Global Error Handler
  fastify.setErrorHandler((error, request, reply) => {
    if (error instanceof AppError) {
      return reply.status(error.statusCode).send({
        error: {
          code: error.code,
          message: error.message,
        },
      });
    }

    if (error.validation) {
      return reply.status(400).send({
        error: {
          code: "VALIDATION_ERROR",
          message: error.message,
          details: error.validation,
        },
      });
    }

    fastify.log.error(error);
    return reply.status(500).send({
      error: {
        code: "INTERNAL_SERVER_ERROR",
        message: "An unexpected error occurred",
      },
    });
  });

  // CORS
  await fastify.register(cors, {
    origin: true, // Allow all origins locally
    credentials: true,
  });

  // Database Connection
  fastify.log.info("Connecting to MongoDB...");
  const db = await connectMongo(mongoUri, "nova-assistant");
  fastify.log.info("Connecting to Redis...");
  const redis = connectRedis(redisUri);

  // Hardware Profiling and AI Runtime Setup
  const hardwareProfile = await detectHardware();
  fastify.log.info(
    `Hardware profile detected: RAM=${hardwareProfile.totalMemoryGB}GB, Tier=${hardwareProfile.tier}. Recommended model: ${hardwareProfile.recommendedModel}`,
  );

  const ollamaAdapter = new OllamaAdapter(
    "http://127.0.0.1:11434",
    hardwareProfile.recommendedModel,
  );
  container.register("AiRuntimePort", ollamaAdapter);

  // Register Modules
  registerAuthModule(db, redis);
  registerConversationModule(db);
  await registerMemoryModule(db);
  registerAssistantModule();

  // API Routes
  await fastify.register(authRoutes, { prefix: "/api/auth" });
  await fastify.register(conversationRoutes, { prefix: "/api/conversations" });
  await fastify.register(memoryRoutes, { prefix: "/api/memories" });

  // System/Hardware routes
  fastify.get("/api/system/hardware", { preHandler: requireAuth }, async () => {
    const hardwareProfile = await detectHardware();
    return { data: hardwareProfile };
  });

  // Health Check
  fastify.get("/api/health", async () => {
    return { status: "OK", timestamp: new Date().toISOString() };
  });

  try {
    await fastify.listen({ port, host: "127.0.0.1" });
  } catch (err) {
    fastify.log.error(err);
    process.exit(1);
  }
}

startServer();
