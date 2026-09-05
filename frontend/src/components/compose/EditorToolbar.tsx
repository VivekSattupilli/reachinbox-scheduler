"use client";

import {
  Undo2,
  Redo2,
  Bold,
  Italic,
  Underline,
  Strikethrough,
  List,
  ListOrdered,
  Link2,
  Quote,
  MoreHorizontal,
} from "lucide-react";

interface EditorToolbarProps {
  onCommand: (command: string, value?: string) => void;
}

const ICON_SIZE = 15;

export function EditorToolbar({ onCommand }: EditorToolbarProps) {
  const buttonClass =
    "flex h-7 w-7 items-center justify-center rounded-md text-gray-500 hover:bg-gray-100 hover:text-gray-700";

  return (
    <div className="flex items-center gap-0.5 border-t border-gray-100 px-2 py-1.5">
      <button type="button" className={buttonClass} onMouseDown={(e) => e.preventDefault()} onClick={() => onCommand("undo")} title="Undo">
        <Undo2 size={ICON_SIZE} />
      </button>
      <button type="button" className={buttonClass} onMouseDown={(e) => e.preventDefault()} onClick={() => onCommand("redo")} title="Redo">
        <Redo2 size={ICON_SIZE} />
      </button>

      <span className="mx-1 h-4 w-px bg-gray-200" />

      <button type="button" className={buttonClass} onMouseDown={(e) => e.preventDefault()} onClick={() => onCommand("bold")} title="Bold">
        <Bold size={ICON_SIZE} />
      </button>
      <button type="button" className={buttonClass} onMouseDown={(e) => e.preventDefault()} onClick={() => onCommand("italic")} title="Italic">
        <Italic size={ICON_SIZE} />
      </button>
      <button type="button" className={buttonClass} onMouseDown={(e) => e.preventDefault()} onClick={() => onCommand("underline")} title="Underline">
        <Underline size={ICON_SIZE} />
      </button>
      <button type="button" className={buttonClass} onMouseDown={(e) => e.preventDefault()} onClick={() => onCommand("strikeThrough")} title="Strikethrough">
        <Strikethrough size={ICON_SIZE} />
      </button>

      <span className="mx-1 h-4 w-px bg-gray-200" />

      <button type="button" className={buttonClass} onMouseDown={(e) => e.preventDefault()} onClick={() => onCommand("insertOrderedList")} title="Numbered list">
        <ListOrdered size={ICON_SIZE} />
      </button>
      <button type="button" className={buttonClass} onMouseDown={(e) => e.preventDefault()} onClick={() => onCommand("insertUnorderedList")} title="Bulleted list">
        <List size={ICON_SIZE} />
      </button>
      <button type="button" className={buttonClass} onMouseDown={(e) => e.preventDefault()} onClick={() => onCommand("formatBlock", "blockquote")} title="Quote">
        <Quote size={ICON_SIZE} />
      </button>
      <button
        type="button"
        className={buttonClass}
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => {
          const url = window.prompt("Link URL");
          if (url) onCommand("createLink", url);
        }}
        title="Insert link"
      >
        <Link2 size={ICON_SIZE} />
      </button>

      <span className="mx-1 h-4 w-px bg-gray-200" />

      <button type="button" className={buttonClass} title="More options">
        <MoreHorizontal size={ICON_SIZE} />
      </button>
    </div>
  );
}
