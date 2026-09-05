"use client";

import { useState } from "react";
import toast from "react-hot-toast";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { api } from "@/lib/api";

interface ComposeModalProps {
  open: boolean;
  onClose: () => void;
  onScheduled: () => void;
}

export function ComposeModal({ open, onClose, onScheduled }: ComposeModalProps) {
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [startTime, setStartTime] = useState("");
  const [delaySeconds, setDelaySeconds] = useState(2);
  const [hourlyLimit, setHourlyLimit] = useState(200);
  const [emails, setEmails] = useState<string[]>([]);
  const [fileName, setFileName] = useState("");
  const [parsing, setParsing] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setFileName(file.name);
    setParsing(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const { data } = await api.post("/campaigns/parse-leads", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      setEmails(data.emails);
      toast.success(`Detected ${data.count} email address(es)`);
    } catch {
      toast.error("Failed to parse file");
    } finally {
      setParsing(false);
    }
  }

  function reset() {
    setSubject("");
    setBody("");
    setStartTime("");
    setDelaySeconds(2);
    setHourlyLimit(200);
    setEmails([]);
    setFileName("");
  }

  async function handleSchedule() {
    if (!subject || !body || emails.length === 0 || !startTime) {
      toast.error("Fill in subject, body, upload leads, and set a start time");
      return;
    }

    setSubmitting(true);
    try {
      await api.post("/campaigns", {
        subject,
        body,
        recipients: emails,
        startTime: new Date(startTime).toISOString(),
        delayMs: delaySeconds * 1000,
        hourlyLimitOverride: hourlyLimit,
      });
      toast.success(`Scheduled ${emails.length} email(s)`);
      reset();
      onScheduled();
      onClose();
    } catch {
      toast.error("Failed to schedule campaign");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Compose New Email">
      <div className="flex flex-col gap-4">
        <div>
          <label className="mb-1 block text-sm font-medium text-gray-700">Subject</label>
          <input
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="Quick question about..."
          />
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium text-gray-700">Body</label>
          <textarea
            className="h-32 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none"
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Hi {{name}}, ..."
          />
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium text-gray-700">
            Upload leads (CSV or TXT)
          </label>
          <input type="file" accept=".csv,.txt" onChange={handleFileUpload} className="text-sm" />
          {parsing && <p className="mt-1 text-xs text-gray-400">Parsing...</p>}
          {!parsing && emails.length > 0 && (
            <p className="mt-1 text-xs text-green-600">
              {emails.length} email address(es) detected in {fileName}
            </p>
          )}
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">Start time</label>
            <input
              type="datetime-local"
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none"
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">
              Delay between emails (sec)
            </label>
            <input
              type="number"
              min={1}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none"
              value={delaySeconds}
              onChange={(e) => setDelaySeconds(Number(e.target.value))}
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">Hourly limit</label>
            <input
              type="number"
              min={1}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none"
              value={hourlyLimit}
              onChange={(e) => setHourlyLimit(Number(e.target.value))}
            />
          </div>
        </div>

        <div className="mt-2 flex justify-end gap-3">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={handleSchedule} disabled={submitting}>
            {submitting ? "Scheduling..." : "Schedule"}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
