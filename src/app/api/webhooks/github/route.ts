import { NextRequest, NextResponse } from "next/server";
import { verifyWebhookSignature } from "@/lib/github/webhook";

// POST /api/webhooks/github - 接收 GitHub Webhook（预留，MVP 阶段仅验签）
export async function POST(request: NextRequest) {
  const signature = request.headers.get("x-hub-signature-256") ?? "";
  const event = request.headers.get("x-github-event") ?? "";

  const payload = await request.text();
  const secret = process.env.GITHUB_WEBHOOK_SECRET ?? "";

  if (secret && !verifyWebhookSignature(payload, signature, secret)) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  const body = JSON.parse(payload);

  // MVP 阶段：只处理 installation 事件，其他事件记录日志后忽略
  if (event === "installation") {
    const action = body.action as string;
    console.log(`GitHub App installation event: ${action}`, {
      installationId: body.installation?.id,
      account: body.installation?.account?.login,
    });
  } else {
    console.log(`Received GitHub webhook: ${event} (not handled in MVP)`);
  }

  return NextResponse.json({ received: true });
}
