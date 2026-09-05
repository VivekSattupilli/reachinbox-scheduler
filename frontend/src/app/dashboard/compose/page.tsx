"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { ArrowLeft, Clock } from "lucide-react";
import { format } from "date-fns";
import { api } from "@/lib/api";
import { useUser } from "@/hooks/useUser";
import { Button } from "@/components/ui/Button";
import { Spinner } from "@/components/ui/Feedback";
import { RecipientField } from "@/components/compose/RecipientField";
import { EditorToolbar } from "@/components/compose/EditorToolbar";
import { SendLaterDropdown } from "@/components/compose/SendLaterDropdown";

export default function ComposePage() {
  const router = useRouter();
  const { user, loading: loadingUser } = useUser();

  const [subject, setSubject] = useState("");
  const [emails, setEmails] = useState<string[]>([]);
  const [delaySeconds, setDelaySeconds] = useState(3);
  const [hourlyLimit, setHourlyLimit] = useState(0);
  const [sendAt, setSendAt] = useState<Date | null>(null);
  const [schedulerOpen, setSchedulerOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const editorRef = useRef<HTMLDivElement>(null);

  function runEditorCommand(command: string, value?: string) {
    editorRef.current?.focus();
    document.execCommand(command, false, value);
  }

  async function handleSubmit() {
    const body = editorRef.current?.innerHTML.trim() ?? "";

    if (!subject.trim()) return toast.error("Add a subject");
    if (emails.length === 0) return toast.error("Upload a lead list first");
    if (!body || body === "<br>") return toast.error("Write a message body");

    const startTime = sendAt ?? new Date();

    setSubmitting(true);
    try {
      await api.post("/campaigns", {
        subject,
        body,
        recipients: emails,
        startTime: startTime.toISOString(),
        delayMs: delaySeconds * 1000,
        hourlyLimitOverride: hourlyLimit > 0 ? hourlyLimit : undefined,
      });
      toast.success(`Scheduled ${emails.length} email(s)`);
      router.push("/dashboard");
    } catch {
      toast.error("Failed to schedule campaign");
    } finally {
      setSubmitting(false);
    }
  }

  if (loadingUser || !user) {
    return (
      <main className="flex min-h-screen items-center justify-center">
        <Spinner />
      </main>
    );
  }

  return (
    <main className="flex min-h-screen justify-center bg-gray-50 px-6 py-8">
      <div className="w-full max-w-3xl">
        {/* Header */}
        <div className="flex items-center justify-between rounded-t-xl border border-b-0 border-gray-200 bg-white px-5 py-3">
          <button
            onClick={() => router.push("/dashboard")}
            className="flex items-center gap-2 text-sm font-medium text-gray-700 hover:text-gray-900"
          >
            <ArrowLeft size={16} />
            Compose New Email
          </button>

          <div className="relative flex items-center gap-2">
            <button
              onClick={() => setSchedulerOpen((v) => !v)}
              className={`flex h-8 w-8 items-center justify-center rounded-md ${
                sendAt ? "bg-brand-50 text-brand-600" : "text-gray-400 hover:bg-gray-100"
              }`}
              title="Send later"
            >
              <Clock size={16} />
            </button>
            {schedulerOpen && (
              <SendLaterDropdown
                value={sendAt}
                onClose={() => setSchedulerOpen(false)}
                onConfirm={(date) => {
                  setSendAt(date);
                  setSchedulerOpen(false);
                }}
              />
            )}
            <Button onClick={handleSubmit} disabled={submitting}>
              {submitting ? "Scheduling..." : sendAt ? "Send Later" : "Send"}
            </Button>
          </div>
        </div>

        {/* Body card */}
        <div className="rounded-b-xl border border-gray-200 bg-white">
          <div className="flex items-center gap-3 border-b border-gray-100 px-5 py-3">
            <span className="text-sm text-gray-400">From</span>
            <span className="text-sm text-gray-700">{user.email}</span>
          </div>

          <div className="px-5">
            <RecipientField emails={emails} onChange={setEmails} />
          </div>

          <div className="flex items-center gap-3 border-b border-gray-100 px-5 py-3">
            <span className="text-sm text-gray-400">Subject</span>
            <input
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Subject"
              className="flex-1 border-none bg-transparent text-sm text-gray-800 placeholder:text-gray-300 focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-6 border-b border-gray-100 px-5 py-3 text-sm">
            <label className="flex items-center gap-2 text-gray-400">
              Delay between 2 emails
              <input
                type="number"
                min={1}
                value={delaySeconds}
                onChange={(e) => setDelaySeconds(Math.max(1, Number(e.target.value)))}
                className="w-14 rounded-md border border-gray-200 px-2 py-1 text-center text-gray-700 focus:border-brand-500 focus:outline-none"
              />
              <span className="text-gray-400">sec</span>
            </label>
            <label className="flex items-center gap-2 text-gray-400">
              Hourly Limit
              <input
                type="number"
                min={0}
                value={hourlyLimit}
                onChange={(e) => setHourlyLimit(Math.max(0, Number(e.target.value)))}
                className="w-14 rounded-md border border-gray-200 px-2 py-1 text-center text-gray-700 focus:border-brand-500 focus:outline-none"
              />
            </label>
            {sendAt && (
              <span className="ml-auto text-xs text-brand-600">
                Sending {format(sendAt, "MMM d, h:mm a")}
              </span>
            )}
          </div>

          <div
            ref={editorRef}
            contentEditable
            suppressContentEditableWarning
            data-placeholder="Type your reply..."
            className="min-h-[220px] px-5 py-4 text-sm text-gray-800 focus:outline-none empty:before:text-gray-300 empty:before:content-[attr(data-placeholder)]"
          />

          <EditorToolbar onCommand={runEditorCommand} />
        </div>
      </div>
    </main>
  );
}
