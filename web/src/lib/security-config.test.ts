import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const vercel = JSON.parse(
  readFileSync(resolve(process.cwd(), "vercel.json"), "utf8"),
) as {
  headers?: Array<{ source: string; headers: Array<{ key: string; value: string }> }>;
};

function header(name: string): string | undefined {
  return vercel.headers
    ?.flatMap((entry) => entry.headers)
    .find((item) => item.key.toLowerCase() === name.toLowerCase())?.value;
}

describe("production security headers", () => {
  it("sets a Content-Security-Policy with no object plugins and self-only defaults", () => {
    const csp = header("Content-Security-Policy");
    expect(csp).toBeDefined();
    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("base-uri 'self'");
    expect(csp).toContain("frame-ancestors 'none'");
  });

  it("keeps nosniff, no-referrer and frame-deny headers", () => {
    expect(header("X-Content-Type-Options")).toBe("nosniff");
    expect(header("X-Frame-Options")).toBe("DENY");
    expect(header("Referrer-Policy")).toBeDefined();
    expect(header("Permissions-Policy")).toContain("camera=()");
  });
});
