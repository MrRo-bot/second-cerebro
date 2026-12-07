"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { PenIcon } from "@phosphor-icons/react";
import { marked } from "marked";
import { formatRelative } from "date-fns";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Field, FieldGroup } from "@/components/ui/field";
import DeleteNote from "@/components/note/DeleteNote";
import TagsInput from "@/components/note/TagsInput";

import { normalizeError, renderToast } from "@/lib/utils";

import { updateNoteAction } from "@/actions/note.action";

import dynamic from "next/dynamic";
import Loader2 from "../Loader2";

const Tiptap = dynamic(() => import("@/components/tiptap/Tiptap"), {
  ssr: false,
  loading: () => <Loader2 text="Loading Editor..." />,
});

type Props = {
  noteId: string;
  noteTitle: string;
  noteContent: string;
  noteTags?: string[];
  noteUpdatedAt?: string;
};

const UpdateNote = ({
  noteId,
  noteTitle,
  noteContent,
  noteTags,
  noteUpdatedAt,
}: Props) => {
  const [title, setTitle] = useState(noteTitle);
  const [markdownContent, setMarkdownContent] = useState(noteContent);
  const [htmlContent, setHtmlContent] = useState(""); //* For Tiptap
  const [isConverting, setIsConverting] = useState(Boolean(noteContent));
  const [manualTags, setManualTags] = useState(noteTags || []);
  const [isSaving, setIsSaving] = useState(false);

  const router = useRouter();

  // Converting Markdown → HTML when opens / initialMarkdown changes
  useEffect(() => {
    let active = true;
    (async () => {
      if (!noteContent) {
        if (active) {
          setHtmlContent("");
          setIsConverting(false);
        }
        return;
      }

      setIsConverting(true);

      try {
        const html = await marked(noteContent, { breaks: true, gfm: true });
        if (active) setHtmlContent(html);
      } catch (error) {
        if (!active) return;
        const info = normalizeError(error);
        renderToast({
          status: "error" as const,
          message: info.message
            ? "Markdown conversion failed: " + info.message
            : "Markdown conversion failed",
          ...(process.env.NODE_ENV !== "production" && { debug: info }),
        });
        setHtmlContent(noteContent);
      } finally {
        if (active) setIsConverting(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [noteContent]);

  const hasChanges =
    title !== noteTitle ||
    markdownContent !== noteContent ||
    JSON.stringify([...(manualTags ?? [])].sort()) !==
      JSON.stringify([...(noteTags ?? [])].sort()); //deep comparison of array

  const handleUpdate = async () => {
    setIsSaving(true);

    const updatePayload: {
      title?: string;
      content?: string;
      manualTags?: string[];
    } = {};

    if (title !== noteTitle) updatePayload.title = title;
    if (markdownContent !== noteContent)
      updatePayload.content = markdownContent;
    if (
      JSON.stringify([...(manualTags ?? [])].sort()) !==
      JSON.stringify([...(noteTags ?? [])].sort())
    )
      updatePayload.manualTags = manualTags;

    try {
      const state = await updateNoteAction(noteId, updatePayload);

      if (state) {
        renderToast({
          status: state.status,
          message: state.message,
        });
        if (state?.status === "success") router.replace("/dashboard");
      }
    } finally {
      setIsSaving(false);
    }
  };

  useGSAP(() => {
    //title fade in animation
    gsap.to(".title", {
      opacity: 1,
      duration: 0.8,
      ease: "power3.out",
      delay: 0.4,
    });
    //content fade in animation
    gsap.to(".content", {
      opacity: 1,
      duration: 0.8,
      ease: "power3.out",
      delay: 0.6,
    });
    //edited datestamp slide in left animation
    gsap.to(".editedAt", {
      opacity: 1,
      x: 0,
      duration: 0.8,
      ease: "power3.out",
      delay: 0.8,
    });
    //button slide in right animation
    gsap.to(".button", {
      opacity: 1,
      x: 0,
      duration: 0.8,
      ease: "power3.out",
      delay: 1,
    });
  }, []);

  return (
    <FieldGroup className="gap-2.5">
      <Field className="title opacity-0 gap-0">
        <Label htmlFor="title" className="text-lg font-semibold">
          Title
        </Label>
        <Input
          id="title"
          name="title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Add note title"
          required
          className="text-base! rounded-lg"
        />
      </Field>

      <Field>
        <input type="hidden" name="id" value={noteId} />
        <TagsInput
          tags={manualTags}
          onChange={setManualTags}
          placeholder="Add a tag and press Enter or comma"
        />
      </Field>

      <div className="flex justify-between items-center gap-4">
        <div className="editedAt opacity-0 -translate-x-10 text-sm text-slate-500">
          {noteUpdatedAt && (
            <p suppressHydrationWarning>
              Edited: {formatRelative(new Date(noteUpdatedAt), new Date())}
            </p>
          )}
        </div>

        <div className="button opacity-0 translate-x-10 flex gap-2 items-center">
          <DeleteNote id={noteId} />
          <Button
            className="cursor-pointer rounded-lg pt-0.5"
            type="submit"
            disabled={!hasChanges || isSaving}
            onClick={handleUpdate}
          >
            {isSaving ? (
              <>
                <span className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                Saving...
              </>
            ) : (
              <>
                <PenIcon weight="bold" className="size-4" />
                Save Changes
              </>
            )}
          </Button>
        </div>
      </div>

      <Field className="content opacity-0">
        <Label className="text-lg sr-only">Content</Label>
        {isConverting ? (
          <div className="min-h-80 border rounded-lg flex items-center justify-center bg-muted/50">
            Loading editor...
          </div>
        ) : (
          <Tiptap
            id="content"
            name="content"
            placeholder="What's on your mind?"
            initialContent={htmlContent} // ← Pass HTML to Tiptap
            onContentChange={setMarkdownContent} // ← Receives Markdown back
          />
        )}
      </Field>
    </FieldGroup>
  );
};
export default UpdateNote;
