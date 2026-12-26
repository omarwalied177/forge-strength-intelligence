"use client";

import { useEffect, useState } from "react";

type Mode = "date" | "datetime" | "time" | "weekday";

/**
 * Renders a timestamp in the visitor's own timezone and locale.
 * The server cannot know either, so the first paint uses the raw ISO value and the
 * formatted text replaces it after mount. Without this the server renders UTC and the
 * browser renders local time, which is both wrong for the user and a hydration mismatch.
 */
export function LocalTime({ iso, mode = "date" }: { iso: string; mode?: Mode }) {
  const [text, setText] = useState<string>("");

  useEffect(() => {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return;
    const options: Intl.DateTimeFormatOptions =
      mode === "time"
        ? { hour: "2-digit", minute: "2-digit" }
        : mode === "weekday"
          ? { weekday: "short", day: "numeric", month: "short" }
          : mode === "datetime"
            ? { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }
            : { day: "numeric", month: "short", year: "numeric" };
    setText(new Intl.DateTimeFormat(undefined, options).format(d));
  }, [iso, mode]);

  return <time dateTime={iso} suppressHydrationWarning>{text || ""}</time>;
}
