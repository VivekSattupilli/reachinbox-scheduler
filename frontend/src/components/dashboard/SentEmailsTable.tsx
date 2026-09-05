"use client";

import { useEffect, useState, useCallback } from "react";
import { api } from "@/lib/api";
import { EmailJob, PaginatedEmails } from "@/types";
import { Table, EmptyState, Spinner } from "@/components/ui/Table";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { format } from "date-fns";

export function SentEmailsTable({ refreshKey }: { refreshKey: number }) {
  const [data, setData] = useState<PaginatedEmails | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(false);
    try {
      const { data } = await api.get<PaginatedEmails>("/emails/sent");
      setData(data);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load, refreshKey]);

  if (loading) return <Spinner />;
  if (error) return <EmptyState title="Couldn't load sent emails" subtitle="Try refreshing the page." />;
  if (!data || data.items.length === 0) {
    return <EmptyState title="No sent emails yet" subtitle="Sent emails will show up here." />;
  }

  return (
    <Table headers={["Email", "Subject", "Sent time", "Status"]}>
      {data.items.map((job: EmailJob) => (
        <tr key={job.id}>
          <td className="px-4 py-3">{job.recipient}</td>
          <td className="px-4 py-3">{job.subject}</td>
          <td className="px-4 py-3 text-gray-500">
            {job.sentAt ? format(new Date(job.sentAt), "MMM d, yyyy · h:mm a") : "—"}
          </td>
          <td className="px-4 py-3">
            <StatusBadge status={job.status} />
          </td>
        </tr>
      ))}
    </Table>
  );
}
