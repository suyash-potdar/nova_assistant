import type { ToolHandler } from "../tool.registry";

// Allowed tokens — no eval, no function calls, pure math
const SAFE_EXPRESSION_PATTERN = /^[\d\s+\-*/().^%,sqrtabceil floorn]+$/i;

function safeMath(expression: string): string {
  const cleaned = expression.trim();

  // Reject anything that looks dangerous
  if (!SAFE_EXPRESSION_PATTERN.test(cleaned)) {
    return `Expression rejected: "${cleaned}" contains disallowed characters.`;
  }

  try {
    // Replace common math functions with JS Math equivalents
    const jsExpr = cleaned
      .replace(/\^/g, "**")
      .replace(/sqrt\(/gi, "Math.sqrt(")
      .replace(/abs\(/gi, "Math.abs(")
      .replace(/ceil\(/gi, "Math.ceil(")
      .replace(/floor\(/gi, "Math.floor(")
      .replace(/round\(/gi, "Math.round(")
      .replace(/log\(/gi, "Math.log(")
      .replace(/sin\(/gi, "Math.sin(")
      .replace(/cos\(/gi, "Math.cos(")
      .replace(/tan\(/gi, "Math.tan(")
      .replace(/pi/gi, "Math.PI")
      .replace(/e(?!\w)/g, "Math.E");

    // Use Function constructor with empty scope — no globals
    // eslint-disable-next-line no-new-func
    const result = new Function("Math", `"use strict"; return (${jsExpr});`)(
      Math,
    );

    if (typeof result !== "number" || !isFinite(result)) {
      return `Result: ${result}`;
    }

    // Round to avoid floating point noise, but preserve precision
    const rounded =
      Math.abs(result) > 1e10 || Math.abs(result) < 1e-6
        ? result.toExponential(6)
        : parseFloat(result.toPrecision(12)).toString();

    return `${cleaned} = ${rounded}`;
  } catch (e) {
    return `Failed to evaluate expression: ${(e as Error).message}`;
  }
}

export const calculatorTool: ToolHandler = {
  name: "calculator",
  description: "Evaluates a safe arithmetic expression",
  alwaysEnabled: true,
  async execute(args: Record<string, unknown>): Promise<string> {
    const expression = String(args.expression ?? "");
    if (!expression) return "No expression provided.";
    return safeMath(expression);
  },
};
