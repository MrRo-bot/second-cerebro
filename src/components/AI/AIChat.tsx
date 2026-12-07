"use client";

import Form from "next/form";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowFatDownIcon,
  ArrowFatUpIcon,
  CopyIcon,
  PaperPlaneTiltIcon,
  RobotIcon,
  SparkleIcon,
  TrashIcon,
} from "@phosphor-icons/react";

import { Badge } from "@/components/ui/badge";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Card, CardContent } from "@/components/ui/card";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import EmptyPlaceholder from "@/components/EmptyPlaceholder";
import CustomLoading from "@/components/CustomLoading";
import Loader2 from "@/components/Loader2";
import MarkdownRenderer from "@/components/MarkdownRenderer";

import { useSession } from "@/lib/auth-client";
import {
  copyToClipboard,
  formatTimestamp,
  promptSuggestions,
  renderToast,
} from "@/lib/utils";
import { UIChatMessage } from "@/types/ai";

// Free-tier friendly: only the last few messages are sent as context
const HISTORY_MESSAGES_TO_SEND = 4;

const VIEWPORT_SELECTOR = "[data-radix-scroll-area-viewport]";

const AIChat = () => {
  const formRef = useRef<HTMLFormElement>(null);
  const isAtBottom = useRef(true);
  const scrollRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  const { data: session, isPending: isSessionPending } = useSession();

  const [messages, setMessages] = useState<UIChatMessage[]>([]);
  const [isStreaming, setIsStreaming] = useState(false);
  const [isEmpty, setIsEmpty] = useState(true);
  const [scrollToTop, setScrollToTop] = useState(false);
  const [scrollToLatest, setScrollToLatest] = useState(false);

  const getViewport = useCallback(
    () => scrollRef.current?.querySelector(VIEWPORT_SELECTOR),
    [],
  );

  // Cancel any in-flight request when the component unmounts
  useEffect(() => () => abortRef.current?.abort(), []);

  // Auto-scroll while messages stream in, unless the user scrolled up
  useEffect(() => {
    if (!isAtBottom.current) return;
    const viewport = getViewport();
    viewport?.scrollTo({ top: viewport.scrollHeight, behavior: "instant" });
  }, [messages, getViewport]);

  const sendPrompt = useCallback(
    async (rawPrompt: string) => {
      const prompt = String(rawPrompt ?? "").trim();
      if (!prompt || isStreaming) return;

      // History = last few finished messages (placeholders are empty, so skipped)
      const history = messages
        .filter((m) => m.content.trim().length > 0)
        .slice(-HISTORY_MESSAGES_TO_SEND)
        .map(({ role, content }) => ({ role, content }));

      const now = Date.now();
      const userMsg: UIChatMessage = {
        id: crypto.randomUUID(),
        role: "user",
        content: prompt,
        createdAt: now,
      };
      const assistantMsg: UIChatMessage = {
        id: crypto.randomUUID(),
        role: "assistant",
        content: "", // empty = "searching" state
        createdAt: now,
      };
      isAtBottom.current = true;
      setMessages((prev) => [...prev, userMsg, assistantMsg]);
      setIsStreaming(true);

      const controller = new AbortController();
      abortRef.current = controller;

      try {
        const response = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ prompt, history }),
          signal: controller.signal,
        });

        if (controller.signal.aborted) return;

        if (!response.ok) {
          let errMsg = "Chat failed";
          try {
            const errData = await response.json();
            if (errData?.message) errMsg = errData.message;
          } catch {
            // Non-JSON error body
          }
          throw new Error(errMsg);
        }

        if (!response.body) {
          throw new Error("Response stream is unavailable");
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let full = "";

        while (true) {
          const { done, value } = await reader.read();
          if (controller.signal.aborted) {
            await reader.cancel().catch(() => {});
            break;
          }
          if (done) break;

          full += decoder.decode(value, { stream: true });

          // Only replace the last (assistant) message
          setMessages((prev) => {
            if (controller.signal.aborted) return prev;
            return prev.map((m) =>
              m.id === assistantMsg.id ? { ...m, content: full } : m,
            );
          });
        }

        if (!controller.signal.aborted) {
          full += decoder.decode();
          if (!full.trim()) {
            throw new Error("The assistant returned an empty response");
          }
        }
      } catch (error) {
        if (
          controller.signal.aborted ||
          (error as Error)?.name === "AbortError"
        )
          return;

        console.error("AI chat error: ", error);
        renderToast({
          status: "error",
          message: (error as Error)?.message || "Chat failed",
        });

        // Drop the assistant bubble if nothing was received
        setMessages((prev) =>
          prev.filter((m) => !(m.id === assistantMsg.id && !m.content)),
        );
      } finally {
        if (abortRef.current === controller) {
          abortRef.current = null;
          setIsStreaming(false);
        }
      }
    },
    [messages, isStreaming],
  );

  const handleAction = async (formData: FormData) => {
    const msg = formData.get("prompt")?.toString().trim();
    if (!msg) return;

    formRef.current?.reset();
    setIsEmpty(true);
    await sendPrompt(msg);
  };

  const handleClearChat = () => {
    abortRef.current?.abort();
    abortRef.current = null;

    setMessages([]);
    setIsStreaming(false);
    setIsEmpty(true);
    setScrollToTop(false);
    setScrollToLatest(false);
    isAtBottom.current = true;
    formRef.current?.reset();
  };

  const handleScroll = () => {
    const container = getViewport();
    if (!container) return;

    const distanceToBottom =
      container.scrollHeight - container.scrollTop - container.clientHeight;
    const nearBottom = distanceToBottom <= 100;

    isAtBottom.current = nearBottom;
    setScrollToTop(container.scrollTop > 100 && nearBottom);
    setScrollToLatest(
      !nearBottom && container.scrollHeight > container.clientHeight,
    );
  };

  const handleScrollToTop = () =>
    getViewport()?.scrollTo({ top: 0, behavior: "smooth" });

  const handleScrollToLatest = () => {
    const container = getViewport();
    container?.scrollTo({ top: container.scrollHeight, behavior: "smooth" });
  };

  const initials = session?.user?.username?.slice(0, 2).toUpperCase() || 'U';

  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button
          variant="outline"
          size="icon"
          className="fixed bottom-6 right-6 rounded-full z-50 size-12 cursor-pointer backdrop-blur-md dark:shadow-[0_2px_2px_rgba(155,155,155,0.2),0_0_4px_rgba(155,155,155,0.1)] shadow-[0_2px_2px_rgba(155,155,155,0.9),0_0_4px_rgba(155,155,155,0.8)]"
        >
          <div className="absolute inset-0 rounded-full z-47 blur-xs saturate-120 brightness-115" />
          <div className="absolute inset-0 rounded-full z-48 bg-white/5" />
          <div className="absolute inset-0 rounded-full z-49 shadow-[inset_1px_1px_0_rgba(255,255,255,0.15),inset_0_0_5px_rgba(255,255,255,0.25)]" />
          <SparkleIcon weight="duotone" className="size-6" />
        </Button>
      </SheetTrigger>

      <SheetContent className="p-0 flex flex-col min-w-[50vw] z-250">
        <SheetHeader className="p-4 border-b">
          <SheetTitle className="text-lg flex items-center gap-6 text-emerald-900 dark:text-emerald-50">
            AI Knowledge Assistant
          </SheetTitle>
          <SheetDescription className="sr-only">
            limited use chat bot
          </SheetDescription>
        </SheetHeader>

        <Card className="h-full p-0 ring-0 bg-clip-padding bg-zinc-50/4 backdrop-blur-[48px] border border-solid border-white/12 shadow-[rgba(0,0,0,0.02)_0px_3px_2px]">
          <CardContent className="flex-1 overflow-hidden p-0 m-2">
            <ScrollArea
              onScrollCapture={handleScroll}
              ref={scrollRef}
              className="h-full"
            >
              {messages.length > 0 ? (
                messages.map((msg, i) => {
                  const isLast = i === messages.length - 1;
                  const isSearching =
                    isStreaming &&
                    isLast &&
                    msg.role === "assistant" &&
                    !msg.content;
                  const isThinking =
                    isStreaming && isLast && msg.role === "assistant";

                  return (
                    <div
                      key={msg.id}
                      className={`flex mb-6 ${
                        msg.role === "user" ? "justify-end" : "justify-start"
                      }`}
                    >
                      <div
                        className={`relative flex gap-2 p-1 max-w-[85%] ${
                          msg.role === "user" ? "flex-row-reverse" : "flex-row"
                        }`}
                      >
                        {/* Avatar */}
                        {!isSessionPending && (
                          <Avatar className="size-6 grid place-content-center border-[0.1px]! border-emerald-800!">
                            {msg.role === "assistant" ? (
                              <RobotIcon weight="bold" className="size-4" />
                            ) : (
                              <>
                                <AvatarImage
                                  referrerPolicy="no-referrer"
                                  src={session?.user?.image ?? undefined}
                                  alt={initials ?? "U"}
                                />
                                <AvatarFallback>{initials}</AvatarFallback>
                              </>
                            )}
                          </Avatar>
                        )}

                        {isThinking && (
                          <div className="absolute -bottom-6 left-8">
                            <Loader2 text="Thinking" />
                          </div>
                        )}

                        <div className="flex flex-col min-w-0">
                          <div
                            className={`relative overflow-x-auto p-2.5 text-sm mt-2 ${
                              msg.role === "user"
                                ? "font-semibold text-emerald-950 dark:text-emerald-300 bg-emerald-300/30 dark:bg-emerald-950/80 outline-1 outline-emerald-600/80"
                                : "text-emerald-950 dark:text-emerald-50 outline-1 outline-emerald-400/50 dark:outline-emerald-400/10"
                            }`}
                          >
                            {isSearching ? (
                              <span>Searching your knowledge base...</span>
                            ) : (
                              <MarkdownRenderer content={msg.content} />
                            )}
                          </div>

                          <div
                            className={`flex items-center gap-2 mt-1 px-1 text-[11px] whitespace-nowrap text-emerald-800/70 dark:text-emerald-300/60 ${
                              msg.role === "user"
                                ? "justify-end"
                                : "justify-start"
                            }`}
                          >
                            <time
                              dateTime={new Date(msg.createdAt).toISOString()}
                            >
                              {formatTimestamp(msg.createdAt)}
                            </time>
                          </div>
                        </div>

                        <Tooltip>
                          <TooltipTrigger
                            className="cursor-pointer px-1.75 py-1.5"
                            asChild
                          >
                            <Button
                              className="rounded-full cursor-pointer text-emerald-600 hover:text-emerald-950! dark:text-emerald-400 dark:hover:text-emerald-100! transition-all duration-150 ease"
                              variant="ghost"
                              size="icon"
                              disabled={!msg.content}
                              onClick={() => copyToClipboard(msg.content)}
                            >
                              <CopyIcon className="size-4" weight="bold" />
                            </Button>
                          </TooltipTrigger>
                          <TooltipContent className="z-300 flex items-center justify-center rounded-lg">
                            <p className="font-bold font-heading tracking-wider">
                              {msg.role === "user"
                                ? "Copy Prompt"
                                : "Copy Response"}
                            </p>
                          </TooltipContent>
                        </Tooltip>
                      </div>
                    </div>
                  );
                })
              ) : (
                <EmptyPlaceholder
                  type="ai"
                  title={`Hi 👋 ${session?.user?.name ?? ""}`}
                  description="Where should we start?"
                />
              )}
            </ScrollArea>
          </CardContent>
        </Card>

        <SheetFooter className="relative p-2 border-t flex flex-col justify-center items-center bg-clip-padding bg-zinc-50/4 backdrop-blur-[48px] border border-solid border-white/12 shadow-[rgba(0,0,0,0.02)_0px_3px_2px]">
          {scrollToTop && messages.length > 0 && (
            <Button
              size="lg"
              onClick={handleScrollToTop}
              className="absolute text-xs dark:font-semibold opacity-80 hover:opacity-100 hover:bg-sidebar-accent-foreground hover:shadow backdrop-blur-xs left-1/2 -translate-x-1/2 -top-12 cursor-pointer rounded-full w-max pt-1 bg-theme-teal! text-zinc-950 dark:text-black hover:text-zinc-950/70 font-bold hover:dark:text-black/70 uppercase shadow-[0_0_10px]! shadow-theme-teal/50! hover:shadow-theme-teal! transition-all duration-150 ease"
            >
              <ArrowFatUpIcon weight="bold" className="size-3 mb-0.5" />
              Scroll to Top
            </Button>
          )}

          {scrollToLatest && messages.length > 0 && (
            <Button
              size="lg"
              onClick={handleScrollToLatest}
              className="absolute text-xs dark:font-semibold opacity-80 hover:opacity-100 hover:bg-sidebar-accent-foreground hover:shadow backdrop-blur-xs left-1/2 -translate-x-1/2 -top-12 cursor-pointer rounded-full w-max pt-1 bg-theme-teal! text-zinc-950 dark:text-black hover:text-zinc-950/70 font-bold hover:dark:text-black/70 uppercase shadow-[0_0_10px]! shadow-theme-teal/50! hover:shadow-theme-teal! transition-all duration-150 ease"
            >
              <ArrowFatDownIcon weight="bold" className="size-3 mb-0.5" />
              Scroll to Latest
            </Button>
          )}

          <Form
            ref={formRef}
            action={handleAction}
            className="flex w-full gap-2 flex-col bg-transparent!"
          >
            {/* Prompt suggestions */}
            <div className="flex gap-2 w-full overflow-x-auto no-scrollbar p-1">
              {promptSuggestions.map((text) => (
                <Badge
                  role="button"
                  tabIndex={isStreaming ? -1 : 0}
                  aria-disabled={isStreaming}
                  key={text}
                  variant="secondary"
                  className="h-7 whitespace-nowrap rounded-full cursor-pointer w-max pt-1 bg-theme-teal/20! dark:bg-theme-teal/40! text-black dark:text-white hover:text-black/90 hover:dark:text-white/70 transition-all duration-150 ease shadow-[0_0_4px]! shadow-theme-teal/50! hover:shadow-theme-teal!"
                  onClick={() => sendPrompt(text)}
                  onKeyDown={(e)=>{
                    if(e.key === "Enter" || e.key === ' '){
                      e.preventDefault();
                      sendPrompt(text)
                    }
                  }}
                >
                  {text}
                </Badge>
              ))}
            </div>

            <div className="flex gap-2">
              <div className="border-x-3 w-full border-theme-teal shadow-[10px_10px_20px_rgba(0,0,0,.24)] rounded-lg p-0.5">
                <Input
                  name="prompt"
                  id="prompt"
                  placeholder="Search within your Knowledge Base..."
                  className="h-9 text-sm focus-visible:ring-1 rounded-lg"
                  disabled={isStreaming}
                  onChange={(e) => setIsEmpty(!e.target.value.trim())}
                  autoComplete="off"
                />
              </div>

              <Button
                type="submit"
                disabled={isStreaming || isEmpty}
                className="size-9 p-0 cursor-pointer rounded-lg bg-theme-teal! text-theme-darkred dark:text-black hover:text-zinc-600 hover:dark:text-black/70 font-bold uppercase shadow-[0_0_10px]! shadow-theme-teal/50! hover:shadow-theme-teal!"
              >
                {isStreaming ? (
                  <div className="flex items-center justify-center gap-2">
                    <CustomLoading className="scale-80" />
                  </div>
                ) : (
                  <PaperPlaneTiltIcon weight="bold" className="size-4" />
                )}
              </Button>

              {messages.length > 0 && (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      variant="ghost"
                      type="button"
                      size="icon"
                      onClick={handleClearChat}
                      className="size-8 rounded-full text-emerald-700 hover:text-red-600 dark:text-emerald-400 dark:hover:text-red-400 transition-colors cursor-pointer"
                    >
                      <TrashIcon weight="bold" className="size-4" />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent className="z-300 flex items-center justify-center rounded-lg">
                    <p className="font-bold font-heading tracking-wider">
                      Clear Chat
                    </p>
                  </TooltipContent>
                </Tooltip>
              )}
            </div>
          </Form>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
};

export default AIChat;
