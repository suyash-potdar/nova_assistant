import { detectHardware } from "./hardware-detection";

async function run() {
  console.log("Detecting hardware resources...");
  const result = await detectHardware();
  console.log("---------------------------------");
  console.log(`System Memory: ${result.totalMemoryGB} GB`);
  console.log(`GPU Device:    ${result.gpuName}`);
  console.log(`VRAM Size:     ${result.vramGB} GB`);
  console.log(`Hardware Tier: ${result.tier}`);
  console.log(`Recommended:   ${result.recommendedModel}`);
  console.log("---------------------------------");
}

run();
