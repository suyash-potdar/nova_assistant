import { FastifyReply, FastifyRequest } from "fastify";
import { AuthService } from "../application/auth.service";
import container from "../../../shared/di/container";
import { AuthError } from "../../../shared/errors/app-error";

declare module "fastify" {
  interface FastifyRequest {
    user?: {
      id: string;
      username: string;
      createdAt: Date;
      updatedAt: Date;
    };
  }
}

export async function requireAuth(req: FastifyRequest, reply: FastifyReply) {
  let token: string | undefined;
  const authHeader = req.headers.authorization;

  if (authHeader && authHeader.startsWith("Bearer ")) {
    token = authHeader.substring(7);
  } else if (
    req.query &&
    typeof req.query === "object" &&
    "token" in req.query
  ) {
    token = (req.query as any).token;
  }

  if (!token) {
    throw new AuthError("No authorization token provided");
  }
  const authService = container.resolve<AuthService>("AuthService");
  const user = await authService.validateSession(token);
  if (!user) {
    throw new AuthError("Invalid or expired session");
  }
  req.user = user;
}
