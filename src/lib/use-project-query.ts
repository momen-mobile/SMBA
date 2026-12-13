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
