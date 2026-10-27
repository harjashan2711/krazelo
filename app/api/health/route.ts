import { NextResponse } from "next/server";
import { hasApiKey, isMockMode, modelChain } from "@/lib/server/models";

export async function GET() {
  return NextResponse.json({
    ok: true,
    ai: { configured: hasApiKey(), mock: isMockMode(), models: modelChain("writer") },
    time: new Date().toISOString(),
  });
}
