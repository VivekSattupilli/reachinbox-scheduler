"use client";

import { useEffect, useState, useCallback } from "react";
import { api } from "@/lib/api";
import { EmailJob, PaginatedEmails } from "@/types";
import { Table, EmptyState, Spinner } from "@/components/ui/Table";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { format } from "date-fns";

export function ScheduledEmailsTable({ refreshKey }: { refreshKey: number }) {
  const [data, setData] = useState<PaginatedEmails | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(false);
    try {
      const { data } = await api.get<PaginatedEmails>("/emails/scheduled");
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
  if (error) return <EmptyState title="Couldn't load scheduled emails" subtitle="Try refreshing the page." />;
  if (!data || data.items.length === 0) {
    return <EmptyState title="No scheduled emails" subtitle="Compose a new email to get started." />;
  }

  return (
    <Table headers={["Email", "Subject", "Scheduled time", "Status"]}>
      {data.items.map((job: EmailJob) => (
        <tr key={job.id}>
          <td className="px-4 py-3">{job.recipient}</td>
          <td className="px-4 py-3">{job.subject}</td>
          <td className="px-4 py-3 text-gray-500">
            {format(new Date(job.scheduledFor), "MMM d, yyyy · h:mm a")}
          </td>
          <td className="px-4 py-3">
            <StatusBadge status={job.status} />
          </td>
        </tr>
      ))}
    </Table>
  );
}
