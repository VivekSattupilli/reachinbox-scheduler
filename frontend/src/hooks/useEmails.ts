"use client";

import { useEffect, useState, useCallback } from "react";
import { api } from "@/lib/api";
import { PaginatedEmails } from "@/types";

export type MailFolder = "scheduled" | "sent";

export function useEmails(folder: MailFolder, refreshKey = 0) {
  const [data, setData] = useState<PaginatedEmails | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(false);
    try {
      const { data } = await api.get<PaginatedEmails>(`/emails/${folder}`);
      setData(data);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, [folder]);

  useEffect(() => {
    load();
  }, [load, refreshKey]);

  return { data, loading, error, reload: load };
}
