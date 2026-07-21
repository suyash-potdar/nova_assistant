import {
  FastifyInstance,
  FastifyPluginOptions,
  FastifyReply,
  FastifyRequest,
} from "fastify";
import { KnowledgeGraphService } from "../application/knowledge-graph.service";
import { requireAuth } from "../../auth";
import container from "../../../shared/di/container";
import { EntityType } from "../domain/graph-node.entity";
import { RelationType } from "../domain/graph-edge.entity";

export async function knowledgeGraphRoutes(
  fastify: FastifyInstance,
  _options: FastifyPluginOptions,
) {
  const graphService = container.resolve<KnowledgeGraphService>(
    "KnowledgeGraphService",
  );

  // GET /api/graph
  fastify.get(
    "/",
    { preHandler: requireAuth },
    async (req: FastifyRequest, reply: FastifyReply) => {
      const userId = req.user!.id;
      const query = (req.query as any) || {};
      const centerNodeId = query.centerNodeId;
      const depth = query.depth ? parseInt(query.depth, 10) : 2;
      const limit = query.limit ? parseInt(query.limit, 10) : 100;

      const graphData = await graphService.getGraphData(
        userId,
        centerNodeId,
        depth,
        limit,
      );
      return reply.send({ data: graphData });
    },
  );

  // GET /api/graph/search?q=
  fastify.get(
    "/search",
    { preHandler: requireAuth },
    async (req: FastifyRequest, reply: FastifyReply) => {
      const userId = req.user!.id;
      const q = ((req.query as any)?.q || "").trim();
      const graphData = await graphService.searchGraph(userId, q);
      return reply.send({ data: graphData });
    },
  );

  // POST /api/graph/nodes
  fastify.post<{
    Body: {
      label: string;
      entityType: EntityType;
      sourceRefId?: string;
      metadata?: Record<string, unknown>;
    };
  }>(
    "/nodes",
    {
      preHandler: requireAuth,
      schema: {
        body: {
          type: "object",
          required: ["label", "entityType"],
          properties: {
            label: { type: "string", minLength: 1 },
            entityType: { type: "string" },
            sourceRefId: { type: "string" },
          },
        },
      },
    },
    async (req, reply: FastifyReply) => {
      const userId = req.user!.id;
      const { label, entityType, sourceRefId, metadata } = req.body;
      const node = await graphService.getOrCreateNode(
        userId,
        label,
        entityType,
        sourceRefId,
        metadata,
      );
      return reply.send({ data: node });
    },
  );

  // POST /api/graph/edges
  fastify.post<{
    Body: {
      sourceNodeId: string;
      targetNodeId: string;
      relationType: RelationType;
      weight?: number;
    };
  }>(
    "/edges",
    {
      preHandler: requireAuth,
      schema: {
        body: {
          type: "object",
          required: ["sourceNodeId", "targetNodeId", "relationType"],
          properties: {
            sourceNodeId: { type: "string" },
            targetNodeId: { type: "string" },
            relationType: { type: "string" },
          },
        },
      },
    },
    async (req, reply: FastifyReply) => {
      const userId = req.user!.id;
      const { sourceNodeId, targetNodeId, relationType, weight } = req.body;
      const edge = await graphService.linkNodes(
        userId,
        sourceNodeId,
        targetNodeId,
        relationType,
        weight,
      );
      return reply.send({ data: edge });
    },
  );

  // POST /api/graph/ingest
  fastify.post<{
    Body: {
      sourceType: EntityType;
      sourceRefId: string;
      label: string;
      content: string;
    };
  }>(
    "/ingest",
    {
      preHandler: requireAuth,
      schema: {
        body: {
          type: "object",
          required: ["sourceType", "sourceRefId", "label", "content"],
          properties: {
            sourceType: { type: "string" },
            sourceRefId: { type: "string" },
            label: { type: "string" },
            content: { type: "string" },
          },
        },
      },
    },
    async (req, reply: FastifyReply) => {
      const userId = req.user!.id;
      const { sourceType, sourceRefId, label, content } = req.body;
      const node = await graphService.ingestContentEntity(
        userId,
        sourceType,
        sourceRefId,
        label,
        content,
      );
      return reply.send({ data: node });
    },
  );

  // POST /api/graph/sync
  fastify.post(
    "/sync",
    { preHandler: requireAuth },
    async (_req: FastifyRequest, reply: FastifyReply) => {
      const result = await graphService.syncAllDatabaseEntities();
      return reply.send({ data: result });
    },
  );
}
