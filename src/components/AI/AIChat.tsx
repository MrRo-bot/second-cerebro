"use client";

import Form from "next/form";
import {
  useActionState,
  useEffect,
  useOptimistic,
  useRef,
  useState,
  useTransition,
} from "react";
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

import StreamingMessage from "./StreamingMessage";

import { AIRagAction } from "@/actions/ai.action";

import { useSession } from "@/lib/auth-client";
import { copyToClipboard, promptSuggestions, renderToast } from "@/lib/utils";
import { StreamableValue } from "@ai-sdk/rsc";

type Message = {
  role: "user" | "assistant" | "system";
  content: string | StreamableValue<string>;
};

const AIChat = () => {
  const formRef = useRef<HTMLFormElement>(null);
  const isAtBottom = useRef(true);
  const scrollRef = useRef<HTMLDivElement>(null);

  const { data: session, isPending: isSessionPending } = useSession();

  const [scrollToTop, setScrollToTop] = useState(false);
  const [scrollToLatest, setScrollToLatest] = useState(false);
  const [isEmpty, setIsEmpty] = useState(true);
  const [isCleared, setIsCleared] = useState(false);

  // Local override so we can clear the chat on the client
  const [isPendingTransition, startTransition] = useTransition();
  const [state, formAction, isPending] = useActionState(AIRagAction, undefined);

  // sending toast for "other than success" messages

  useEffect(() => {
    if (state?.message && state?.status !== "success") {
      console.error("AI chat error: ", JSON.stringify(state));

      renderToast({
        status: state?.status,
        message: state?.message,
      });
    }
  }, [state]);

  const baseMessages: Message[] = isCleared ? [] : (state?.response ?? []);

  const [optimisticMessages, addOptimisticMessage] = useOptimistic<
    Message[],
    string | { type: "clear" }
  >(baseMessages, (current, action) => {
    if (typeof action === "object" && action.type === "clear") {
      return [];
    }
    return [
      ...current,
      { role: "user", content: action as string },
      {
        role: "assistant",
        content: "Searching your knowledge base...",
      },
    ];
  });

  // Messages that are actually rendered
  const messagesToShow = optimisticMessages;

  // adding action to form element because i needed useOptimistic
  const handleAction = async (formData: FormData) => {
    const msg = (formData.get("prompt") as string)?.trim();
    if (!msg) return;

    setIsCleared(false); // show messages again
    addOptimisticMessage(msg);
    formRef.current?.reset();
    setIsEmpty(true);

    formAction(formData);
  };

  // Clear chat handler
  const handleClearChat = () => {
    // Instant UI feedback
    setIsCleared(true);
    formRef.current?.reset();
    setIsEmpty(true);
    setScrollToLatest(false);
    setScrollToTop(false);

    // Server clear + optimistic update must happen inside a transition
    const data = new FormData();
    data.set("clear", "true");

    startTransition(() => {
      addOptimisticMessage({ type: "clear" });
      formAction(data);
    });
  };

  // Auto-scroll to end in chat section
  const handleScroll = () => {
    const container = scrollRef.current?.querySelector(
      "[data-radix-scroll-area-viewport]",
    );
    if (!container) return;

    const distanceToBottom =
      container.scrollHeight - container.scrollTop - container.clientHeight;
    const nearBottom = distanceToBottom <= 100;

    isAtBottom.current = nearBottom;
    //make scroll to top button visible or not
    setScrollToTop(container.scrollTop > 100 && nearBottom);
    setScrollToLatest(
      !nearBottom && container.scrollHeight > container.clientHeight,
    );
  };

  useEffect(() => {
    const handleAutoScroll = () => {
      if (!isAtBottom.current) return;

      const scrollContainer = scrollRef.current?.querySelector(
        "[data-radix-scroll-area-viewport]",
      );
      if (scrollContainer) {
        // scrollTo for a smoother experience or 'instant' for high-frequency updates
        scrollContainer.scrollTo({
          top: scrollContainer.scrollHeight,
          behavior: "instant",
        });
      }
    };
    window.addEventListener("ai-stream-update", handleAutoScroll);

    return () =>
      window.removeEventListener("ai-stream-update", handleAutoScroll);
  }, []);

  //handler for scrolling to top
  const handleScrollToTop = () => {
    const container = scrollRef.current?.querySelector(
      "[data-radix-scroll-area-viewport]",
    );
    if (container) {
      container.scrollTo({
        top: 0,
        behavior: "smooth",
      });
    }
  };

  //handler for scrolling to latest
  const handleScrollToLatest = () => {
    const container = scrollRef.current?.querySelector(
      "[data-radix-scroll-area-viewport]",
    );
    if (container) {
      container.scrollTo({
        top: container.scrollHeight,
        behavior: "smooth",
      });
    }
  };

  // in AIChat (or a small client component in the layout)
useEffect(() => {
  const report = (payload: unknown) =>
    navigator.sendBeacon("/api/client-log", JSON.stringify(payload));

  const onError = (e: ErrorEvent) =>
    report({
      message: e.message,
      stack: e.error?.stack?.split("\n").slice(0, 25),
      url: location.href,
    });
  const onRejection = (e: PromiseRejectionEvent) =>
    report({ rejection: String(e.reason), stack: e.reason?.stack?.split("\n").slice(0, 25) });

  window.addEventListener("error", onError);
  window.addEventListener("unhandledrejection", onRejection);
  return () => {
    window.removeEventListener("error", onError);
    window.removeEventListener("unhandledrejection", onRejection);
  };
}, []);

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
              {messagesToShow.length > 0 ? (
                messagesToShow.map((msg, i) => (
                  <div
                    key={`${msg.role}-${i}-${
                      typeof msg.content === "string"
                        ? msg.content.slice(0, 20)
                        : `stream-${i}`
                    }`}
                    className={`flex mb-6 ${
                      msg.role === "user" ? "justify-end" : "justify-start"
                    }`}
                  >
                    <div
                      className={`relative flex gap-2 p-1 max-w-[85%] ${
                        msg.role === "user" ? "flex-row-reverse" : "flex-row"
                      }`}
                    >
                      {!isSessionPending && (
                        <Avatar className="size-6 grid place-content-center border-[0.1px]! border-emerald-800!">
                          {msg.role === "assistant" ? (
                            <RobotIcon weight="bold" className="size-4" />
                          ) :
                          <>
                            <AvatarImage
                              referrerPolicy="no-referrer"
                              src={session?.user?.image ?? undefined}
                              alt={
                                session?.user?.username
                                  ?.slice(0, 2)
                                  .toUpperCase() ?? 'U'
                              }
                            />
                          
                            <AvatarFallback>
                              {session?.user?.username
                                ?.slice(0, 2)
                                .toUpperCase()}
                            </AvatarFallback>
                          
                                </>}
                        </Avatar>
                      )}

                      {isPending &&
                        msg.role === "assistant" &&
                        messagesToShow.length - 1 === i && (
                          <div className="absolute -bottom-6 left-8">
                            <Loader2 text="Thinking" />
                          </div>
                        )}

                      <div
                        className={`chat-head relative p-2.5 text-sm mt-2 ${
                          msg.role === "user"
                            ? "font-semibold text-emerald-950 dark:text-emerald-300 bg-emerald-300/30 dark:bg-emerald-950/80 outline-1 outline-emerald-600/80"
                            : "text-emerald-950 dark:text-emerald-50 outline-1 outline-emerald-400/50 dark:outline-emerald-400/10"
                        }`}
                      >
                        <StreamingMessage content={msg.content} />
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
                            onClick={(e) => {
                              const text =
                                typeof msg.content === "string"
                                  ? msg.content
                                  : (e.currentTarget.parentElement?.querySelector(
                                      ".chat-head",
                                    )?.textContent ?? "");
                              copyToClipboard(text);
                            }}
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
                ))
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
          {scrollToTop && messagesToShow.length > 0 && (
            <Button
              size="lg"
              onClick={handleScrollToTop}
              className="absolute text-xs dark:font-semibold opacity-80 hover:opacity-100 hover:bg-sidebar-accent-foreground hover:shadow backdrop-blur-xs left-1/2 -translate-x-1/2 -top-12 cursor-pointer rounded-full w-max pt-1 bg-theme-teal! text-zinc-950 dark:text-black hover:text-zinc-950/70 font-bold hover:dark:text-black/70 uppercase shadow-[0_0_10px]! shadow-theme-teal/50! hover:shadow-theme-teal! transition-all duration-150 ease"
            >
              <ArrowFatUpIcon weight="bold" className="size-3 mb-0.5" />
              Scroll to Top
            </Button>
          )}

          {scrollToLatest && messagesToShow.length > 0 && (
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
                  key={text}
                  variant="secondary"
                  className="h-7 whitespace-nowrap rounded-full cursor-pointer w-max pt-1 bg-theme-teal/20! dark:bg-theme-teal/40! text-black dark:text-white hover:text-black/90 hover:dark:text-white/70 transition-all duration-150 ease shadow-[0_0_4px]! shadow-theme-teal/50! hover:shadow-theme-teal!"
                  onClick={() => {
                    const data = new FormData();
                    data.set("prompt", text);
                    startTransition(() => {
                      handleAction(data);
                    });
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
                  disabled={isPending || isPendingTransition}
                  onChange={(e) => setIsEmpty(!e.target.value.trim())}
                  autoComplete="off"
                />
              </div>

              <Button
                type="submit"
                disabled={isPending || isEmpty || isPendingTransition}
                className="size-9 p-0 cursor-pointer rounded-lg bg-theme-teal! text-theme-darkred dark:text-black hover:text-zinc-600 hover:dark:text-black/70 font-bold uppercase shadow-[0_0_10px]! shadow-theme-teal/50! hover:shadow-theme-teal!"
              >
                {isPending || isPendingTransition ? (
                  <div className="flex items-center justify-center gap-2">
                    <CustomLoading className="scale-80" />
                  </div>
                ) : (
                  <PaperPlaneTiltIcon weight="bold" className="size-4" />
                )}
              </Button>

              {messagesToShow.length > 0 && (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      variant="ghost"
                      type="button"
                      size="icon"
                      onClick={handleClearChat}
                      disabled={isPending || isPendingTransition}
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
