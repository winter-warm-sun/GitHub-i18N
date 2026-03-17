import { NextResponse } from "next/server";
import { SUPPORTED_MODELS } from "@/lib/openrouter/client";

// GET /api/constants/models
export async function GET() {
  return NextResponse.json({ models: SUPPORTED_MODELS });
}
