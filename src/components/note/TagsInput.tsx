"use client";

import { useState, KeyboardEvent, useRef } from "react";
import { XIcon } from "@phosphor-icons/react";

import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";

import { capitalizeTag } from "@/lib/utils";

import { TagsManagerProps } from "@/types/note";

export const TagsInput = ({
  tags,
  onChange,
  placeholder = "Add a tag...",
}: TagsManagerProps) => {
  const tagsRef = useRef(null);
  const [inputValue, setInputValue] = useState("");

  const addTag = (tag: string) => {
    const trimmed = tag.trim().toLowerCase().slice(0, 30);

    if (!trimmed || tags.includes(trimmed) || tags.length >= 5) {
      setInputValue("");
      return;
    }
    onChange([...tags, trimmed]);
    setInputValue("");
  };

  const removeTag = (tagToRemove: string) => {
    onChange(tags.filter((tag) => tag !== tagToRemove));
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      addTag(inputValue);
    }
  };

  return (
    <div className="space-y-3">
      <Label className="text-sm font-semibold mb-1">
        Tags <strong>(upto 5)</strong>
      </Label>

      <Input
        className="mb-1"
        value={inputValue}
        onChange={(e) => setInputValue(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        onBlur={() => addTag(inputValue)}
        disabled={tags.length >= 5}
      />

      <div ref={tagsRef} className="flex flex-wrap gap-2 mb-2">
        {tags.map((tag) => (
          <Badge
            className="h-auto! p-1! pt-1.25! gap-1 bg-primary/10 text-primary rounded-full text-xs"
            key={tag}
          >
            {capitalizeTag(tag)}
            <Button
              type="button"
              onClick={() => removeTag(tag)}
              className="cursor-pointer rounded-full transition-colors size-4! hover:bg-zinc-500!"
            >
              <XIcon weight="bold" className="size-auto" />
            </Button>
          </Badge>
        ))}
      </div>
    </div>
  );
};
export default TagsInput;
