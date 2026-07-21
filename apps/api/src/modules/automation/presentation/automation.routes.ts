import {
  FastifyInstance,
  FastifyPluginOptions,
  FastifyReply,
  FastifyRequest,
} from "fastify";
import { AutomationEngineService } from "../application/automation-engine.service";
import { FolderWatcherService } from "../application/folder-watcher.service";
import { requireAuth } from "../../auth";
import container from "../../../shared/di/container";
import { TriggerType, ActionType } from "../domain/automation-rule.entity";

export async function automationRoutes(
  fastify: FastifyInstance,
  _options: FastifyPluginOptions,
) {
  const engineService = container.resolve<AutomationEngineService>(
    "AutomationEngineService",
  );
  const watcherService = container.resolve<FolderWatcherService>(
    "FolderWatcherService",
  );

  // GET /api/automation/rules
  fastify.get(
    "/rules",
    { preHandler: requireAuth },
    async (req: FastifyRequest, reply: FastifyReply) => {
      const userId = req.user!.id;
      const rules = await engineService.listRules(userId);
      return reply.send({ data: rules });
    },
  );

  // POST /api/automation/rules
  fastify.post<{
    Body: {
      name: string;
      triggerType: TriggerType;
      actionType: ActionType;
      triggerConfig?: Record<string, unknown>;
      actionConfig?: Record<string, unknown>;
    };
  }>(
    "/rules",
    {
      preHandler: requireAuth,
      schema: {
        body: {
          type: "object",
          required: ["name", "triggerType", "actionType"],
          properties: {
            name: { type: "string", minLength: 1 },
            triggerType: { type: "string" },
            actionType: { type: "string" },
          },
        },
      },
    },
    async (req, reply: FastifyReply) => {
      const userId = req.user!.id;
      const rule = await engineService.createRule(userId, {
        name: req.body.name,
        enabled: true,
        triggerType: req.body.triggerType,
        triggerConfig: req.body.triggerConfig || {},
        actionType: req.body.actionType,
        actionConfig: req.body.actionConfig || {},
      });
      return reply.send({ data: rule });
    },
  );

  // POST /api/automation/rules/:id/toggle
  fastify.post<{
    Params: { id: string };
    Body: { enabled: boolean };
  }>(
    "/rules/:id/toggle",
    { preHandler: requireAuth },
    async (req, reply: FastifyReply) => {
      await engineService.toggleRule(req.params.id, req.body.enabled);
      return reply.send({ success: true });
    },
  );

  // DELETE /api/automation/rules/:id
  fastify.delete<{
    Params: { id: string };
  }>(
    "/rules/:id",
    { preHandler: requireAuth },
    async (req, reply: FastifyReply) => {
      await engineService.deleteRule(req.params.id);
      return reply.send({ success: true });
    },
  );

  // GET /api/automation/watchers
  fastify.get(
    "/watchers",
    { preHandler: requireAuth },
    async (req: FastifyRequest, reply: FastifyReply) => {
      const userId = req.user!.id;
      const watchers = await watcherService.getWatchedFolders(userId);
      return reply.send({ data: watchers });
    },
  );

  // POST /api/automation/watchers
  fastify.post<{
    Body: { path: string };
  }>(
    "/watchers",
    {
      preHandler: requireAuth,
      schema: {
        body: {
          type: "object",
          required: ["path"],
          properties: {
            path: { type: "string", minLength: 1 },
          },
        },
      },
    },
    async (req, reply: FastifyReply) => {
      const userId = req.user!.id;
      const folder = await watcherService.addWatchedFolder(
        userId,
        req.body.path,
      );
      return reply.send({ data: folder });
    },
  );

  // DELETE /api/automation/watchers/:id
  fastify.delete<{
    Params: { id: string };
  }>(
    "/watchers/:id",
    { preHandler: requireAuth },
    async (req, reply: FastifyReply) => {
      await watcherService.removeWatchedFolder(req.params.id);
      return reply.send({ success: true });
    },
  );

  // GET /api/automation/logs
  fastify.get(
    "/logs",
    { preHandler: requireAuth },
    async (req: FastifyRequest, reply: FastifyReply) => {
      const userId = req.user!.id;
      const logs = await engineService.getExecutionLogs(userId);
      return reply.send({ data: logs });
    },
  );
}
