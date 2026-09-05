"use client";

import { format } from "date-fns";
import { EmailJob } from "@/types";
import { Avatar } from "@/components/ui/Avatar";
import { StatusBadge } from "@/components/ui/StatusBadge";

export function MailDetail({ job }: { job: EmailJob }) {
  const timestamp = job.sentAt ?? job.scheduledFor;

  return (
    <section className="flex h-screen flex-1 flex-col overflow-y-auto bg-white">
      <div className="flex items-center justify-between border-b border-gray-100 px-8 py-4">
        <p className="text-sm text-gray-400">
          To: <span className="text-gray-700">{job.recipient}</span>
        </p>
        <StatusBadge status={job.status} />
      </div>

      <div className="px-8 py-6">
        <div className="flex items-start gap-3">
          <Avatar name={job.senderEmail} colorSeed={job.senderEmail} size={38} />
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-gray-900">{job.senderEmail}</p>
              <span className="shrink-0 text-xs text-gray-400">
                {timestamp ? format(new Date(timestamp), "MMM d, h:mm a") : "—"}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-gray-400">to {job.recipient}</p>
          </div>
        </div>

        <h2 className="mt-5 text-base font-semibold text-gray-900">{job.subject}</h2>

        {/* Note: no typography plugin installed, so line-height/spacing is
            handled with plain utility classes instead of `prose`. */}
        <div
          className="mt-4 max-w-2xl text-sm leading-relaxed text-gray-700 [&_a]:text-brand-600 [&_a]:underline [&_p]:mb-3"
          dangerouslySetInnerHTML={{ __html: job.body }}
        />

        {job.status === "FAILED" && job.errorMessage && (
          <div className="mt-6 rounded-lg border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-600">
            Failed to send: {job.errorMessage}
          </div>
        )}

        {job.status === "RATE_LIMITED" && (
          <div className="mt-6 rounded-lg border border-amber-100 bg-amber-50 px-4 py-3 text-sm text-amber-700">
            This sender hit its hourly limit — automatically rescheduled to{" "}
            {format(new Date(job.scheduledFor), "MMM d, h:mm a")}.
          </div>
        )}
      </div>
    </section>
  );
}
