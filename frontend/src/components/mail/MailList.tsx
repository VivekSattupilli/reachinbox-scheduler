"use client";

import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { EmailJob } from "@/types";
import { MailFolder } from "@/hooks/useEmails";
import { MailListItem } from "./MailListItem";
import { Spinner, EmptyState } from "@/components/ui/Feedback";

interface MailListProps {
  folder: MailFolder;
  jobs: EmailJob[];
  loading: boolean;
  error: boolean;
  selectedId: string | null;
  onSelect: (job: EmailJob) => void;
  wide: boolean;
}

export function MailList({
  folder,
  jobs,
  loading,
  error,
  selectedId,
  onSelect,
  wide,
}: MailListProps) {
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    if (!query.trim()) return jobs;
    const q = query.toLowerCase();
    return jobs.filter(
      (j) => j.recipient.toLowerCase().includes(q) || j.subject.toLowerCase().includes(q)
    );
  }, [jobs, query]);

  return (
    <section className={`flex h-screen flex-col border-r border-gray-200 ${wide ? "flex-1" : "w-[400px] shrink-0"}`}>
      <div className="flex items-center gap-2 border-b border-gray-100 px-4 py-3">
        <Search size={15} className="text-gray-400" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search"
          className="w-full border-none bg-transparent text-sm text-gray-700 placeholder:text-gray-400 focus:outline-none"
        />
      </div>

      <div className="flex-1 overflow-y-auto">
        {loading ? (
          <Spinner />
        ) : error ? (
          <EmptyState title="Couldn't load emails" subtitle="Try refreshing the page." />
        ) : filtered.length === 0 ? (
          <EmptyState
            title={folder === "scheduled" ? "No scheduled emails" : "No sent emails yet"}
            subtitle={
              folder === "scheduled"
                ? "Compose a new email to get started."
                : "Sent emails will show up here."
            }
          />
        ) : (
          filtered.map((job) => (
            <MailListItem
              key={job.id}
              job={job}
              folder={folder}
              active={job.id === selectedId}
              onClick={() => onSelect(job)}
            />
          ))
        )}
      </div>
    </section>
  );
}
