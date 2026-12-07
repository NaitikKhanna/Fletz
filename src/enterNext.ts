import type { KeyboardEvent } from "react";

// Put on a form container: pressing Enter in a box moves to the next box.
// On the last box it runs onLast (if given). Textareas and buttons are left alone.
export function enterNext(onLast?: () => void) {
  return (e: KeyboardEvent<HTMLElement>) => {
    if (e.key !== "Enter") return;
    const el = e.target as HTMLElement;
    if (el.tagName !== "INPUT" && el.tagName !== "SELECT") return;
    e.preventDefault();
    const fields = Array.from(
      e.currentTarget.querySelectorAll<HTMLElement>("input:not([type=hidden]):not([type=file]), select")
    );
    const i = fields.indexOf(el);
    if (i >= 0 && i < fields.length - 1) fields[i + 1].focus();
    else if (onLast) onLast();
  };
}
