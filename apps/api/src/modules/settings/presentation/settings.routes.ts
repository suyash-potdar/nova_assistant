import { FastifyInstance, FastifyPluginOptions } from "fastify";
import { SettingsService } from "../application/settings.service";
import { requireAuth } from "../../auth";
import { toolRegistry } from "../../../shared/tools/tool.registry";
import container from "../../../shared/di/container";

export async function settingsRoutes(
  fastify: FastifyInstance,
  _options: FastifyPluginOptions,
) {
  const settingsService = container.resolve<SettingsService>("SettingsService");

  // GET /api/settings/tools — returns all tools + which are enabled for this user
  fastify.get("/tools", { preHandler: requireAuth }, async (req, reply) => {
    const userId = req.user!.id;
    const enabledByUser = await settingsService.getEnabledTools(userId);
    const allTools = toolRegistry.getAllToolMeta();

    const result = allTools.map((t) => ({
      ...t,
      enabled: t.alwaysEnabled || enabledByUser.includes(t.name),
    }));

    return reply.send({ data: result });
  });

  // PATCH /api/settings/tools/:name — toggle a tool on/off
  fastify.patch<{ Params: { name: string }; Body: { enabled: boolean } }>(
    "/tools/:name",
    {
      preHandler: requireAuth,
      schema: {
        body: {
          type: "object",
          required: ["enabled"],
          properties: { enabled: { type: "boolean" } },
        },
      },
    },
    async (req, reply) => {
      const userId = req.user!.id;
      const { name } = req.params;
      const { enabled } = req.body;

      const tool = toolRegistry.getAllToolMeta().find((t) => t.name === name);
      if (!tool) {
        return reply.status(404).send({
          error: { code: "NOT_FOUND", message: `Tool "${name}" not found` },
        });
      }
      if (tool.alwaysEnabled) {
        return reply.status(400).send({
          error: {
            code: "CANNOT_DISABLE",
            message: `Tool "${name}" is always enabled and cannot be toggled`,
          },
        });
      }

      const updatedList = await settingsService.toggleTool(
        userId,
        name,
        enabled,
      );
      return reply.send({ data: { enabledTools: updatedList } });
    },
  );
}
