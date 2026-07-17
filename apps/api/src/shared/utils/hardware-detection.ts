import os from "os";
import { exec } from "child_process";
import { promisify } from "util";

const execAsync = promisify(exec);

export interface HardwareProfile {
  totalMemoryGB: number;
  gpuName: string | null;
  vramGB: number;
  tier: "Minimum" | "Recommended" | "Full";
  recommendedModel: string;
}

export async function detectHardware(): Promise<HardwareProfile> {
  const totalMemoryGB = Math.round(os.totalmem() / (1024 * 1024 * 1024));
  let gpuName: string | null = null;
  let vramGB = 0;

  try {
    if (process.platform === "win32") {
      const { stdout } = await execAsync(
        "wmic path win32_VideoController get Name,AdapterRAM /value",
      );
      const lines = stdout.split("\r\r\n");
      const nameLine = lines.find((l) => l.startsWith("Name="));
      const ramLine = lines.find((l) => l.startsWith("AdapterRAM="));

      if (nameLine) gpuName = nameLine.split("=")[1]?.trim();
      if (ramLine) {
        const rawBytes = parseInt(ramLine.split("=")[1]?.trim(), 10);
        if (!isNaN(rawBytes)) {
          vramGB = Math.round(rawBytes / (1024 * 1024 * 1024));
        }
      }
    } else if (process.platform === "darwin") {
      const { stdout } = await execAsync(
        "system_profiler SPDisplaysDataType | grep -E 'Chipset Model|VRAM'",
      );
      const lines = stdout.split("\n");
      const chipsetLine = lines.find((l) => l.includes("Chipset Model"));
      const vramLine = lines.find((l) => l.includes("VRAM"));

      if (chipsetLine) gpuName = chipsetLine.split(":")[1]?.trim();
      if (vramLine) {
        const match = vramLine.match(/(\d+)\s*(MB|GB)/i);
        if (match) {
          const val = parseInt(match[1], 10);
          const unit = match[2].toUpperCase();
          vramGB = unit === "GB" ? val : Math.round(val / 1024);
        }
      }
    } else {
      const { stdout } = await execAsync(
        "nvidia-smi --query-gpu=name,memory.total --format=csv,noheader,nounits",
      );
      const parts = stdout.trim().split(",");
      if (parts[0]) gpuName = parts[0].trim();
      if (parts[1]) {
        vramGB = Math.round(parseInt(parts[1].trim(), 10) / 1024);
      }
    }
  } catch (e) {
    // Fail silently, fallback to CPU RAM based metrics
  }

  let tier: "Minimum" | "Recommended" | "Full" = "Minimum";
  let recommendedModel = "qwen2.5:1.5b";

  if (vramGB >= 12 || (process.platform === "darwin" && totalMemoryGB >= 32)) {
    tier = "Full";
    recommendedModel = "qwen2.5:14b";
  } else if (vramGB >= 6 || totalMemoryGB >= 16) {
    tier = "Recommended";
    recommendedModel = "qwen2.5:7b";
  }

  return {
    totalMemoryGB,
    gpuName: gpuName || "CPU Only",
    vramGB,
    tier,
    recommendedModel,
  };
}
