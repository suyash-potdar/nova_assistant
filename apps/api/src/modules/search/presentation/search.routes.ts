import { FastifyInstance, FastifyPluginOptions } from "fastify";
import { SearchService } from "../application/search.service";
import { requireAuth } from "../../auth";
import container from "../../../shared/di/container";

export async function searchRoutes(
  fastify: FastifyInstance,
  options: FastifyPluginOptions,
) {
  const searchService = container.resolve<SearchService>("SearchService");

  fastify.get<{ Querystring: { q: string } }>(
    "/",
    {
      preHandler: requireAuth,
      schema: {
        querystring: {
          type: "object",
          required: ["q"],
          properties: {
            q: { type: "string", minLength: 1 },
          },
        },
      },
    },
    async (req, reply) => {
      const userId = req.user!.id;
      const { q } = req.query;
      const results = await searchService.search(userId, q);
      return reply.send({ data: results });
    },
  );
}
