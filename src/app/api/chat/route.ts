import { NextResponse } from "next/server";
import { ObjectId } from "mongodb";

import { groqClient, semanticSearchQuery } from "@/lib/ai";
import { auth } from "@/lib/auth";
import { GROQ_CHAT_MODEL } from "@/lib/constants";
import {
  buildContextWithinBudget,
  buildSystemPrompt,
  estimateTokens,
  normalizeError,
} from "@/lib/utils";

import { ChatHistoryItem } from "@/types/ai";
import { NoteType } from "@/types/note";

const RAG_TPM_LIMIT = 8000;
const RAG_COMPLETION_TOKENS = 1200;
const RAG_SYSTEM_OVERHEAD_TOKENS = 150;
const RAG_HISTORY_MESSAGES = 6;
const RAG_MAX_PROMPT_CHARS = 2000;
const MAX_HISTORY_CHARS = 1500;

const sanitizeHistory = (raw: unknown): ChatHistoryItem[] => {
  if (!Array.isArray(raw)) return [];

  return raw
    .filter(
      (m): m is ChatHistoryItem =>
        !!m &&
        (m.role === "user" || m.role === "assistant") &&
        typeof m.content === "string" &&
        m.content.trim().length > 0,
    )
    .slice(-RAG_HISTORY_MESSAGES)
    .map((m) => ({
      role: m.role,
      content: m.content.slice(0, MAX_HISTORY_CHARS),
    }));
};

export async function POST(req: Request) {
  try {
    const session = await auth.api.getSession({
      headers: req.headers,
      query: { disableCookieCache: true },
    });

    if (!session?.user?.id) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    let body: { prompt?: unknown; history?: unknown };
    try {
      body = await req.json();
    } catch {
      return NextResponse.json(
        { message: "Invalid JSON request body" },
        { status: 400 },
      );
    }

    const prompt = String(body.prompt ?? "")
      .trim()
      .slice(0, RAG_MAX_PROMPT_CHARS);

    if (!prompt) {
      return NextResponse.json(
        { message: "Prompt is required" },
        { status: 400 },
      );
    }

    if (req.signal.aborted) {
      return new NextResponse(null, { status: 499 });
    }

    const history = sanitizeHistory(body.history);

    if (!ObjectId.isValid(session.user.id)) {
      return NextResponse.json({ message: "Invalid user ID" }, { status: 400 });
    }
    const userId = new ObjectId(session.user.id);

    const lastUser = [...history].reverse().find((m) => m.role === "user");
    const embedText = lastUser
      ? `${lastUser.content}\n${prompt}`.slice(0, 2000)
      : prompt;

    const notesList = await semanticSearchQuery(
      prompt,
      userId,
      10,
      100,
      embedText,
    );

    if (req.signal.aborted) {
      return new NextResponse(null, { status: 499 });
    }

    const historyTokens = history.reduce(
      (total, msg) => total + estimateTokens(msg.content),
      0,
    );

    const contextBudget = Math.max(
      RAG_TPM_LIMIT -
        RAG_COMPLETION_TOKENS -
        RAG_SYSTEM_OVERHEAD_TOKENS -
        historyTokens -
        estimateTokens(prompt),
      0,
    );

    const context = buildContextWithinBudget(
      notesList as NoteType[],
      contextBudget,
    );

    const groqStream = await groqClient.chat.completions.create(
      {
        messages: [
          { role: "system", content: buildSystemPrompt(context) },
          ...history,
          { role: "user", content: prompt },
        ],
        model: GROQ_CHAT_MODEL,
        stream: true,
        max_completion_tokens: RAG_COMPLETION_TOKENS,
        temperature: 0.6,
        reasoning_effort: "low",
      },
      { signal: req.signal },
    );

    const encoder = new TextEncoder();

    const readable = new ReadableStream<Uint8Array>({
      async start(controller) {
        const onAbort = () => {
          try {
            controller.close();
          } catch {
            // Stream already closed
          }
        };

        req.signal.addEventListener("abort", onAbort, { once: true });

        try {
          for await (const chunk of groqStream) {
            if (req.signal.aborted) break;
            const delta = chunk.choices[0]?.delta?.content;
            if (delta) {
              controller.enqueue(encoder.encode(delta));
            }
          }
          if (!req.signal.aborted) {
            controller.close();
          }
        } catch (error) {
          if (req.signal.aborted || (error as Error)?.name === "AbortError") {
            try {
              controller.close();
            } catch {
              // Already closed
            }
            return;
          }

          console.error("CHAT_STREAM_ERROR: ", error);
          const info = normalizeError(error);
          try {
            controller.error(new Error(info.message || "Chat stream failed"));
          } catch {
            // Stream already closed
          }
        } finally {
          req.signal.removeEventListener("abort", onAbort);
        }
      },
    });

    return new NextResponse(readable, {
      status: 200,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
      },
    });
  } catch (error) {
    if (req.signal.aborted || (error as Error)?.name === "AbortError") {
      return new NextResponse(null, { status: 499 });
    }

    console.error("RAG_ROUTE_ERROR: ", error);
    const info = normalizeError(error);
    return NextResponse.json(
      {
        message: info.message || "Chat failed",
        ...(process.env.NODE_ENV !== "production" && { debug: info }),
      },
      { status: 500 },
    );
  }
}
