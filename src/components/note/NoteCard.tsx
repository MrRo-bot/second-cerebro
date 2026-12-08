import Link from "next/link";
import {
  Dispatch,
  MouseEvent,
  SetStateAction,
  TransitionStartFunction,
} from "react";
import {
  CheckSquareIcon,
  FileDocIcon,
  FilePdfIcon,
  GoogleChromeLogoIcon,
  NoteIcon,
  PushPinIcon,
  YoutubeLogoIcon,
} from "@phosphor-icons/react";
import { format } from "date-fns";

import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import MarkdownRenderer from "@/components/MarkdownRenderer";
import { Button } from "@/components/ui/button";

import { renderToast } from "@/lib/utils";

import { togglePinNoteAction } from "@/actions/note.action";

import { NoteType } from "@/types/note";

const NoteCard = ({
  noteData,
  isPending,
  startTransition,
  addOptimisticNote,
  selectionList,
  setSelectionList,
}: {
  noteData: NoteType;
  isPending: boolean;
  startTransition: TransitionStartFunction;
  addOptimisticNote: (action: {
    noteId: string;
    newPinnedState: boolean;
  }) => void;
  selectionList: string[];
  setSelectionList: Dispatch<SetStateAction<string[]>>;
}) => {
  const { _id, title, content, tags, isPinned, updatedAt, type } = noteData;

  // optimistic pinning
  const handleTogglePin = async (
    e: MouseEvent,
    noteId: string,
    currentPinned: boolean,
  ) => {
    e.preventDefault();
    e.stopPropagation();
    startTransition(async () => {
      addOptimisticNote({ noteId, newPinnedState: !currentPinned });
      const result = await togglePinNoteAction(noteId, currentPinned);

      if (result.status === "error") {
        console.error("Pin failed: ", JSON.stringify(result));
        renderToast({
          status: "error",
          message: `Pin failed: ${result.message}`,
        });
      }
    });
  };

  const handleSelection = () => {
    if (!selectionList.includes(_id)) {
      setSelectionList((prev) => [...prev, _id]);
    } else {
      setSelectionList((prev) => [...prev.filter((id) => id !== _id)]);
    }
  };

  return (
    <Card
      className={`group relative h-full flex-col flex justify-between overflow-visible hover:ring-3 focus:ring-3 focus-visible:ring-3 transition rounded-md! py-3! bg-zinc-100 dark:bg-gray-950 ${selectionList.includes(_id) && "ring-3! ring-theme-cyan! dark:ring-theme-red!"}`}
    >
      <Link
        className="absolute inset-0 inline-block bg-transparent z-5"
        href={`/dashboard/${_id}`}
      />

      <Button
        type="button"
        disabled={isPending}
        onClick={(e) => handleTogglePin(e, _id, isPinned)}
        className={`group-hover:opacity-60 group-focus-visible:opacity-60 group-focus:opacity-60 group-hover:visible group-focus-visible:visible group-focus:visible [@media(hover:none)]:visible [@media(hover:none)]:opacity-70 ${
          isPinned ? "visible opacity-80" : "invisible opacity-0"
        } absolute transition cursor-pointer -left-3 -top-3 p-2 rounded-full z-100`}
      >
        <PushPinIcon weight={isPinned ? "fill" : "bold"} />
      </Button>

      <Button
        type="button"
        onClick={handleSelection}
        className={`group-hover:opacity-60 group-focus-visible:opacity-60 group-focus:opacity-60 group-hover:visible group-focus-visible:visible group-focus:visible [@media(hover:none)]:visible [@media(hover:none)]:opacity-70 ${
          selectionList.includes(_id)
            ? "visible opacity-90"
            : "invisible opacity-0"
        } absolute transition cursor-pointer -right-3 -top-3 p-2 rounded-full z-100`}
      >
        <CheckSquareIcon
          weight={selectionList.includes(_id) ? "fill" : "bold"}
        />
      </Button>

      <CardHeader>
        <h3 className="text-sm text-secondary-foreground uppercase tracking-wide font-heading font-black line-clamp-2 overflow-hidden text-ellipsis pl-4">
          {title}
        </h3>
      </CardHeader>

      <CardContent className="relative">
        {/* rendering markdown */}
        <div className="absolute w-0.5 h-22 top-0.5 left-4 bg-theme-red dark:bg-theme-purple" />
        <div className="w-11/12 line-clamp-4 text-ellipsis text-sm dark:text-zinc-400 text-zinc-800 pl-4 mb-3">
          <MarkdownRenderer content={content} />
        </div>
      </CardContent>

      <CardFooter className="border-none! py-1 px-4 flex flex-col items-start justify-center">
        {tags && (
          <div className="flex gap-1 flex-wrap">
            {tags.map((tag: string) => (
              <Badge
                key={tag}
                variant="outline"
                className="border-theme-red/50! dark:border-theme-cyan/20! uppercase dark:text-theme-cyan/80 text-theme-red text-shadow-[0_0_5px] dark:text-shadow-theme-cyan/40 text-shadow-theme-red/40 rounded-sm! pt-1"
              >
                {tag}
              </Badge>
            ))}
          </div>
        )}

        <p
          suppressHydrationWarning
          className="w-max text-theme-darkred dark:text-theme-purple text-[9px] font-semibold tracking-widest opacity-60 mt-4"
        >
          {updatedAt ? format(new Date(updatedAt), "PPp") : "-"}
        </p>
        <div
          className={`absolute grid place-content-center right-2 -bottom-3.5 p-1.5 text-lg rounded-sm backdrop-blur-xl shadow-[0_8px_32px_rgba(0,0,0,0.12),inset_0_1px_0_rgba(255,255,255,0.15)] ring-1 ring-inset
            ${
              type === "pdf"
                ? "text-red-400 bg-red-400/20 ring-red-400/10"
                : type === "word"
                  ? "text-blue-500 bg-blue-500/20 ring-blue-500/10"
                  : type === "web"
                    ? "text-yellow-600 bg-yellow-600/20 ring-yellow-600/10"
                    : type === "youtube"
                      ? "text-rose-600 bg-rose-600/20 ring-rose-600/10"
                      : "text-gray-400 bg-gray-400/20 ring-gray-400/10"
            }`}
        >
          {type === "pdf" ? (
            <FilePdfIcon />
          ) : type === "word" ? (
            <FileDocIcon />
          ) : type === "web" ? (
            <GoogleChromeLogoIcon />
          ) : type === "youtube" ? (
            <YoutubeLogoIcon />
          ) : (
            <NoteIcon />
          )}
        </div>
      </CardFooter>
    </Card>
  );
};

export default NoteCard;
