import {
  FastifyInstance,
  FastifyPluginOptions,
  FastifyReply,
  FastifyRequest,
} from "fastify";
import { AuthService } from "../application/auth.service";
import container from "../../../shared/di/container";
import { AuthError } from "../../../shared/errors/app-error";

export async function authRoutes(
  fastify: FastifyInstance,
  options: FastifyPluginOptions,
) {
  const authService = container.resolve<AuthService>("AuthService");

  // Register route
  fastify.post(
    "/register",
    {
      schema: {
        body: {
          type: "object",
          required: ["username", "password"],
          properties: {
            username: { type: "string", minLength: 3 },
            password: { type: "string", minLength: 8 },
          },
        },
      },
    },
    async (req: FastifyRequest, reply: FastifyReply) => {
      const { username, password } = req.body as any;
      const user = await authService.register(username, password);
      const { passwordHash, ...userWithoutPassword } = user;
      return reply.status(201).send({ data: userWithoutPassword });
    },
  );

  // Login route
  fastify.post(
    "/login",
    {
      schema: {
        body: {
          type: "object",
          required: ["username", "password"],
          properties: {
            username: { type: "string" },
            password: { type: "string" },
          },
        },
      },
    },
    async (req: FastifyRequest, reply: FastifyReply) => {
      const { username, password } = req.body as any;
      const { token, user } = await authService.login(username, password);
      return reply.send({ data: { token, user } });
    },
  );

  // Logout route
  fastify.post("/logout", async (req: FastifyRequest, reply: FastifyReply) => {
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith("Bearer ")) {
      const token = authHeader.substring(7);
      await authService.logout(token);
    }
    return reply.send({ data: { success: true } });
  });

  // Me route
  fastify.get("/me", async (req: FastifyRequest, reply: FastifyReply) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      throw new AuthError("No authorization token provided");
    }
    const token = authHeader.substring(7);
    const user = await authService.validateSession(token);
    if (!user) {
      throw new AuthError("Invalid or expired session");
    }
    return reply.send({ data: { user } });
  });
}
