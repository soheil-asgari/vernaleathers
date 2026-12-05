"use client";

import { useEffect, useRef } from "react";

interface Props {
  value: string;
  onChange: (html: string) => void;
  label?: string;
}

/**
 * Lightweight rich-text editor built on contentEditable + execCommand.
 * Output HTML is sanitized server-side before storage (defense in depth).
 *
 * The DOM is never re-rendered from React while typing: resetting innerHTML
 * on each keystroke moves the caret back to the start, which makes Persian
 * text appear to be typed backwards.
 */
export function RichTextEditor({ value, onChange, label = "توضیحات" }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const lastEmitted = useRef<string>("");

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    // Apply an external value only if it differs from what we last emitted.
    if (value !== el.innerHTML && value !== lastEmitted.current) {
      el.innerHTML = value;
      lastEmitted.current = value;
    }
  }, [value]);

  const emit = () => {
    if (!ref.current) return;
    lastEmitted.current = ref.current.innerHTML;
    onChange(lastEmitted.current);
  };

  const exec = (command: string, arg?: string) => {
    document.execCommand(command, false, arg);
    ref.current?.focus();
    emit();
  };

  const btn = "rounded border border-elevated px-2 py-1 text-xs text-foreground hover:border-gold hover:text-gold";

  return (
    <div className="space-y-2">
      <span className="text-sm text-muted">{label} (HTML ساده — در سرور پاک‌سازی می‌شود)</span>
      <div className="flex flex-wrap gap-1 rounded-t-lg border border-b-0 border-elevated bg-elevated/50 p-2" role="toolbar" aria-label="قالب‌بندی متن">
        <button type="button" className={btn} onClick={() => exec("bold")} aria-label="پررنگ"><b>B</b></button>
        <button type="button" className={btn} onClick={() => exec("italic")} aria-label="مورب"><i>I</i></button>
        <button type="button" className={btn} onClick={() => exec("underline")} aria-label="زیرخط"><u>U</u></button>
        <button type="button" className={btn} onClick={() => exec("insertUnorderedList")} aria-label="فهرست نقطه‌ای">• فهرست</button>
        <button type="button" className={btn} onClick={() => exec("insertOrderedList")} aria-label="فهرست شماره‌ای">۱. فهرست</button>
        <button type="button" className={btn} onClick={() => exec("formatBlock", "<h3>")} aria-label="عنوان">H3</button>
        <button type="button" className={btn} onClick={() => exec("formatBlock", "<p>")} aria-label="پاراگراف">پاراگراف</button>
        <button type="button" className={btn} onClick={() => exec("removeFormat")} aria-label="حذف قالب">پاک‌سازی</button>
      </div>
      <div
        ref={ref}
        contentEditable
        suppressContentEditableWarning
        dir="rtl"
        role="textbox"
        aria-multiline="true"
        aria-label={label}
        onInput={emit}
        onBlur={emit}
        className="min-h-40 rounded-b-lg border border-elevated bg-background p-3 text-sm leading-7 text-foreground focus:border-gold focus:outline-none"
      />
    </div>
  );
}
