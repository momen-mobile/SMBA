"use client";

import { useEffect, useState } from "react";

/**
 * Reads `?project=<id>` from the address bar so a link from a project (or any record)
 * lands on the list already narrowed to that project, instead of the whole register.
 * The user can clear it with the chip the pages render beside their heading.
 */
export function useProjectFromQuery(): [string, (value: string) => void] {
  const [projectId, setProjectId] = useState("");

  useEffect(() => {
    if (typeof window === "undefined") return;
    const param = new URLSearchParams(window.location.search).get("project");
    if (param && /^\d+$/.test(param)) setProjectId(param);
  }, []);

  return [projectId, setProjectId];
}

/**
 * Reads an arbitrary numeric record id from the address bar, so a link from another
 * record can land on the list already narrowed to that one row. Pages pair it with a
 * chip that clears it, matching the `?project=` behaviour above.
 */
export function useIdFromQuery(param: string): [string, (value: string) => void] {
  const [value, setValue] = useState("");

  useEffect(() => {
    if (typeof window === "undefined") return;
    const fromUrl = new URLSearchParams(window.location.search).get(param);
    if (fromUrl && /^\d+$/.test(fromUrl)) setValue(fromUrl);
  }, [param]);

  return [value, setValue];
}
