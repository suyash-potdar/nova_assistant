import {
  FastifyInstance,
  FastifyPluginOptions,
  FastifyReply,
  FastifyRequest,
} from "fastify";
import { WorkspaceContextService } from "../application/workspace-context.service";
import { RepositoryIndexerService } from "../application/repository-indexer.service";
import { requireAuth } from "../../auth";
import container from "../../../shared/di/container";

export async function workspaceRoutes(
  fastify: FastifyInstance,
  _options: FastifyPluginOptions,
) {
  const contextService = container.resolve<WorkspaceContextService>(
    "WorkspaceContextService",
  );
  const indexerService = container.resolve<RepositoryIndexerService>(
    "RepositoryIndexerService",
  );

  // GET /api/workspace/activity
  fastify.get(
    "/activity",
    { preHandler: requireAuth },
    async (req: FastifyRequest, reply: FastifyReply) => {
      const userId = req.user!.id;
      const timeline = await contextService.getActivityTimeline(userId);
      return reply.send({ data: timeline });
    },
  );

  // POST /api/workspace/snapshots
  fastify.post<{
    Body: {
      projectId: string;
      projectName: string;
      activeFilePath?: string;
      openFiles?: string[];
      recentTaskIds?: string[];
      recentNoteIds?: string[];
      summary?: string;
    };
  }>(
    "/snapshots",
    {
      preHandler: requireAuth,
      schema: {
        body: {
          type: "object",
          required: ["projectId", "projectName"],
          properties: {
            projectId: { type: "string" },
            projectName: { type: "string" },
          },
        },
      },
    },
    async (req, reply: FastifyReply) => {
      const userId = req.user!.id;
      const snapshot = await contextService.recordSnapshot(userId, {
        projectId: req.body.projectId,
        projectName: req.body.projectName,
        activeFilePath: req.body.activeFilePath,
        openFiles: req.body.openFiles || [],
        recentTaskIds: req.body.recentTaskIds || [],
        recentNoteIds: req.body.recentNoteIds || [],
        summary: req.body.summary || "",
      });
      return reply.send({ data: snapshot });
    },
  );

  // GET /api/workspace/restore
  fastify.get(
    "/restore",
    { preHandler: requireAuth },
    async (req: FastifyRequest, reply: FastifyReply) => {
      const userId = req.user!.id;
      const projectId = (req.query as any)?.projectId;
      const restored = await contextService.restoreContext(userId, projectId);
      return reply.send({ data: restored });
    },
  );

  // POST /api/workspace/index-repo
  fastify.post<{
    Body: {
      repoPath: string;
      repoName?: string;
    };
  }>(
    "/index-repo",
    {
      preHandler: requireAuth,
      schema: {
        body: {
          type: "object",
          required: ["repoPath"],
          properties: {
            repoPath: { type: "string" },
            repoName: { type: "string" },
          },
        },
      },
    },
    async (req, reply: FastifyReply) => {
      const userId = req.user!.id;
      const index = await indexerService.indexRepository(
        userId,
        req.body.repoPath,
        req.body.repoName,
      );
      return reply.send({ data: index });
    },
  );
}
