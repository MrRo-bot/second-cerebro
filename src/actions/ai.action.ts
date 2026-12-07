"use server";

import { headers } from "next/headers";

import {
  groqClient,
  parseLocalFile,
  parseTranscript,
  parseWebPage,
} from "@/lib/ai";
import { auth } from "@/lib/auth";
import {
  GROQ_CHAT_MODEL,
  MAX_FILE_SIZE,
  SUMMARY_CONFIG,
} from "@/lib/constants";
import {
  enforceTokenBudget,
  getPromptForProcessing,
  normalizeError,
} from "@/lib/utils";
import { fetchSafeWebPageHtml } from "@/lib/web-safe-parse";

import { addNoteAction } from "./note.action";

import { ContentType, SummaryActionType } from "@/types/ai";
import { NoteActionType } from "@/types/note";

// ---- summarizing helper ----
const summarizeContent = (
  contentType: ContentType,
  title: string,
  rawText: string,
) => {
  const config = SUMMARY_CONFIG[contentType];

  const cleanedText = enforceTokenBudget(rawText, {
    maxCompletionTokens: config.max_completion_tokens,
    promptOverheadTokens: config.promptOverheadTokens,
  });

  const prompt = getPromptForProcessing(title, cleanedText);

  return groqClient.chat.completions.create({
    messages: [{ role: "user", content: prompt }],
    model: GROQ_CHAT_MODEL,
    temperature: config.temperature,
    reasoning_effort: config.reasoning_effort,
    max_completion_tokens: config.max_completion_tokens,
  });
};

// Shared: save a summary as a note and return its id (or an error result)
const saveSummaryAsNote = async (
  title: string,
  summary: string,
  type: string,
): Promise<{ noteId: string } | { error: SummaryActionType }> => {
    const safeTitle = title.trim().slice(0, 200) || "Untitled Summary";
  const safeSummary = summary.trim().slice(0, 50_000);

  const noteFormData = new FormData();
  noteFormData.append("title", safeTitle);
  noteFormData.append("content", safeSummary);
  noteFormData.append("type", type);

  const result = await addNoteAction({} as NoteActionType, noteFormData);

  if (result.status === "success" && result.newNoteId) {
    return { noteId: result.newNoteId };
  }

  console.error("Failed to save note: ", result.message);
  return {
    error: {
      status: "error",
      message: result.message || "Summary created but failed to save note",
    },
  };
};

/*
 * AI Web Summary action:
 * SSRF-safe fetch -> parse -> summarize -> save note -> redirect
 */
export const WebSummaryAction = async (
  state: SummaryActionType,
  formData: FormData,
): Promise<SummaryActionType> => {
  const session = await auth.api.getSession({
    headers: await headers(),
    query: { disableCookieCache: true },
  });

  if (!session?.user?.id) {
    return {
      status: "error" as const,
      message: "Unauthorized",
    };
  }

  const url = formData.get("webUrl")?.toString().trim();
  if (!url) return { status: "warning", message: "URL is required" };

  let fetchedPage: { finalUrl: string; html: string };
  try {
    fetchedPage = await fetchSafeWebPageHtml(url);
  } catch (error) {
    const info = normalizeError(error);
    return {
      status: "error",
      message: info.message || "Invalid or blocked URL",
    };
  }

  const parseResult = await parseWebPage(
    fetchedPage.finalUrl,
    fetchedPage.html,
  );

  if (parseResult.status === "error" || !parseResult.response) {
    return {
      status: "error",
      message: parseResult.message || "Web page parsing failed",
    };
  }

  const { title, content, plainText, type } = parseResult.response;

  if (!title || !content || !plainText) {
    return { status: "error", message: "Web page parsing response error" };
  }

  try {
    const summaryObject = await summarizeContent(type, title, plainText);
    const summary = summaryObject.choices[0]?.message?.content?.trim();

    if (!summary) {
      return {
        status: "error",
        message: "Summary generation returned no content",
      };
    }

    const saved = await saveSummaryAsNote(title, summary, type);
    if ("error" in saved) return saved.error;
       return {
      status: "success",
      message: "Webpage summarized and saved!",
      response: {
        noteId: saved.noteId,
        title,
        summary,
        content: plainText,
      },
    };
  } catch (error) {
    console.error("SUMMARY_ERROR: ", error);
    const info = normalizeError(error);

    return {
      status: "error" as const,
      message: info.message || "Failed to generate summary or save a note",
      ...(process.env.NODE_ENV !== "production" && { debug: info }),
    };
  }
};

/*
 * AI File Summary action:
 * validate file -> parse -> strip markup -> summarize -> save note -> redirect
 */
const decodeHtmlEntities = (value: string): string =>
  value
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&quot;", '"')
    .replaceAll("&#39;", "'")
    .replaceAll("&amp;", "&");

export const FileSummaryAction = async (
  state: SummaryActionType,
  formData: FormData,
): Promise<SummaryActionType> => {
  const session = await auth.api.getSession({
    headers: await headers(),
    query: { disableCookieCache: true },
  });

  if (!session?.user?.id) {
    return {
      status: "error" as const,
      message: "Unauthorized",
    };
  }

  const file = formData.get("file");

  if (!(file instanceof File) || file.size === 0) {
    return { status: "error", message: "No file provided" };
  }

  if (file.size > MAX_FILE_SIZE) {
    return {
      status: "error",
      message: `File size (${(file.size / 1024 / 1024).toFixed(2)}MB) exceeds the ${(MAX_FILE_SIZE / 1024 / 1024).toFixed(2)}MB limit.`,
    };
  }

  try {
    const parsedFile = await parseLocalFile(file);

    if (parsedFile.status === "error" || !parsedFile.response) {
      return {
        status: "error",
        message: parsedFile.message || "Parsing failed",
      };
    }

    // Strip HTML tags and decode entities so tokens stay clean and preserve <, >, and &
    const withoutTags = parsedFile.response.content.replace(/<[^>]*>?/gm, "");
    const cleanedPlainText = decodeHtmlEntities(withoutTags).trim();

    if (!cleanedPlainText) {
      return {
        status: "error",
        message: "No extractable text found in file",
      };
    }

    const summaryObject = await summarizeContent(
      "file",
      parsedFile.response.title,
      cleanedPlainText,
    );

    const summary = summaryObject.choices[0]?.message?.content?.trim();

    if (!summary) {
      return {
        status: "error",
        message: "Summary generation returned no content",
      };
    }

    const saved = await saveSummaryAsNote(
      parsedFile.response.title,
      summary,
      parsedFile.response.type,
    );
    if ("error" in saved) return saved.error;
    return {
      status: "success",
      message: "File summarized and saved!",
      response: {
        noteId: saved.noteId,
        title: parsedFile.response.title,
        summary,
        content: cleanedPlainText,
      },
    };
  } catch (error) {
    console.error("FILE_PROCESS_ERROR: ", error);
    const info = normalizeError(error);

    return {
      status: "error" as const,
      message: info.message || "Failed to summarize a file",
      ...(process.env.NODE_ENV !== "production" && { debug: info }),
    };
  }
};

/*
 * AI Transcript Summary action: ONLY DEVELOPMENT
 * get url -> fetch transcript -> summarize -> save note -> redirect
 */
export const TranscriptSummaryAction = async (
  state: SummaryActionType,
  formData: FormData,
): Promise<SummaryActionType> => {
  //todo: only because transcript cant work for free on production environment
  if (process.env.NODE_ENV === "development") {
    const session = await auth.api.getSession({
      headers: await headers(),
      query: { disableCookieCache: true },
    });

    if (!session?.user?.id) {
      return {
        status: "error" as const,
        message: "Unauthorized",
      };
    }

    const url = formData.get("youtubeUrl")?.toString().trim();
    if (!url) return { status: "error", message: "No URL provided" };

    try {
      const transcript = await parseTranscript(url);

      if (!transcript.response) {
        throw new Error(transcript.message || "Transcript unavailable");
      }

      const { title, content, type } = transcript.response;

      const summaryObject = await summarizeContent("youtube", title, content);
      const summary = summaryObject.choices[0]?.message?.content?.trim();

      if (!summary) {
        return {
          status: "error",
          message: "Summary generation returned no content",
        };
      }

      const saved = await saveSummaryAsNote(title, summary, type);
      if ("error" in saved) return saved.error;
       return {
        status: "success",
        message: "Transcript summarized and saved!",
        response: {
          noteId: saved.noteId,
          title,
          summary,
          content,
        },
      };
    } catch (error) {
      console.error("TRANSCRIPT_PROCESS_ERROR: ", error);
      const info = normalizeError(error);

      return {
        status: "error" as const,
        message: info.message || "Failed to summarize the video",
        // ...(process.env.NODE_ENV !== "production" && { debug: info }),
      };
    }
  } else {
    return {
      status: "error" as const,
      message: "Transcript summarization is disabled in production",
    };
  }
};