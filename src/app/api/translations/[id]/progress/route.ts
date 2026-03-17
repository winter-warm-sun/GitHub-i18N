import { NextRequest } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";

const TERMINAL_STATUSES = new Set(["COMPLETED", "FAILED", "CANCELLED"]);
const POLL_INTERVAL_MS = 1500;

// GET /api/translations/:id/progress - SSE 实时进度
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return new Response("Unauthorized", { status: 401 });
  }

  const { id } = await params;

  const task = await prisma.translationTask.findFirst({
    where: { id, userId: session.user.id },
  });
  if (!task) {
    return new Response("Task not found", { status: 404 });
  }

  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      const send = (data: object) => {
        try {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(data)}\n\n`));
        } catch {
          // controller already closed
        }
      };

      const poll = async () => {
        const current = await prisma.translationTask.findUnique({
          where: { id },
          include: {
            translatedFiles: {
              select: {
                id: true,
                sourcePath: true,
                targetLanguage: true,
                status: true,
              },
            },
          },
        });

        if (!current) {
          controller.close();
          return;
        }

        send({
          status: current.status,
          progress: current.progress,
          completedFiles: current.completedFiles,
          totalFiles: current.totalFiles,
          failedFiles: current.failedFiles,
          files: current.translatedFiles,
          pullRequestUrl: current.pullRequestUrl,
        });

        if (TERMINAL_STATUSES.has(current.status)) {
          controller.close();
          return;
        }

        await new Promise<void>((resolve) => setTimeout(resolve, POLL_INTERVAL_MS));
        if (!request.signal.aborted) await poll();
        else controller.close();
      };

      request.signal.addEventListener("abort", () => {
        try { controller.close(); } catch { /* ignore */ }
      });

      await poll();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    },
  });
}
