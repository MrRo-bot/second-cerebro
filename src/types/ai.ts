import { StatusType } from "@/types/types";

export type AIRagActionType =
  | {
      status: StatusType;
      message: string;
      response: ChatHistoryItem[];
    }
  | undefined;

export type ChatHistoryItem = {
  role: "user" | "assistant" | "system";
  content: string;
};

// Stored in React state for rendering
export type UIChatMessage = ChatHistoryItem & {
  id: string;
  createdAt: number; // Store as Unix timestamp (Date.now()) so it stays serializable
};

export type ParseWebPageType = {
  status: StatusType;
  message: string;
  response?: {
    type: "web";
    title: string | null | undefined;
    content: string;
    plainText: string;
  };
};

export type ParseFileType = {
  status: StatusType;
  message: string;
  response?: {
    type: "pdf" | "word";
    title: string;
    content: string;
  };
};

export type ParseTranscriptType = {
  status: StatusType;
  message: string;
  response?: {
    type: "youtube";
    title: string;
    content: string;
  };
};

export type SummaryActionType =
  | {
      status: StatusType;
      message: string;
      response?: {
        noteId?: string;
        title: string | null | undefined;
        summary: string;
        content: string;
        size?: string;
      };
    }
  | undefined;

export type ContentType = "file" | "web" | "youtube";

export type SummaryConfigType = Record<
  ContentType,
  {
    temperature: number;
    reasoning_effort: "low" | "medium" | "high";
    max_completion_tokens: number;
    promptOverheadTokens: number;
  }
>;
