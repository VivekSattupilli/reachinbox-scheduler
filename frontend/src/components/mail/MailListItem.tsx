"use client";

import { format } from "date-fns";
import { EmailJob } from "@/types";
import { MailFolder } from "@/hooks/useEmails";
import { Avatar } from "@/components/ui/Avatar";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { stripHtml, truncate } from "@/lib/text";

interface MailListItemProps {
  job: EmailJob;
  folder: MailFolder;
  active: boolean;
  onClick: () => void;
}

export function MailListItem({ job, folder, active, onClick }: MailListItemProps) {
  const timestamp = folder === "sent" ? job.sentAt : job.scheduledFor;
  const snippet = truncate(stripHtml(job.body), 70);

  return (
    <button
      onClick={onClick}
      className={`flex w-full items-start gap-3 border-b border-gray-100 px-4 py-3 text-left transition-colors ${
        active ? "bg-brand-50" : "hover:bg-gray-50"
      }`}
    >
      <Avatar name={job.recipient} colorSeed={job.recipient} size={32} />
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <p className="truncate text-sm font-medium text-gray-900">To: {job.recipient}</p>
          <span className="shrink-0 text-[11px] text-gray-400">
            {timestamp ? format(new Date(timestamp), "EEE h:mm a") : "—"}
          </span>
        </div>
        <div className="mt-0.5 flex items-center gap-2">
          <StatusBadge status={job.status} />
          <p className="truncate text-sm text-gray-500">{job.subject}</p>
        </div>
        <p className="mt-0.5 truncate text-xs text-gray-400">{snippet}</p>
      </div>
    </button>
  );
}
