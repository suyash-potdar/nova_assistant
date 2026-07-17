import { Db } from "mongodb";
import container from "../../shared/di/container";
import { SettingsService } from "./application/settings.service";

export function registerSettingsModule(db: Db): void {
  const settingsService = new SettingsService(db);
  container.register("SettingsService", settingsService);
}

export * from "./application/settings.service";
export * from "./presentation/settings.routes";
