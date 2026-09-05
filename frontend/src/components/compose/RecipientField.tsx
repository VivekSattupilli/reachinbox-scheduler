"use client";

import { useRef, useState } from "react";
import toast from "react-hot-toast";
import { Upload, X } from "lucide-react";
import { api } from "@/lib/api";

interface RecipientFieldProps {
  emails: string[];
  onChange: (emails: string[]) => void;
}

const VISIBLE_CHIPS = 3;

export function RecipientField({ emails, onChange }: RecipientFieldProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [parsing, setParsing] = useState(false);

  async function handleFileSelected(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setParsing(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const { data } = await api.post("/campaigns/parse-leads", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      onChange(data.emails);
      toast.success(`Detected ${data.count} email address(es)`);
    } catch {
      toast.error("Failed to parse file");
    } finally {
      setParsing(false);
      e.target.value = "";
    }
  }

  function removeEmail(email: string) {
    onChange(emails.filter((e) => e !== email));
  }

  const visible = emails.slice(0, VISIBLE_CHIPS);
  const overflow = emails.length - visible.length;

  return (
    <div className="flex items-center justify-between gap-3 border-b border-gray-100 py-3">
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
        <span className="mr-1 text-sm text-gray-400">To</span>
        {emails.length === 0 && (
          <span className="text-sm text-gray-300">Upload a lead list to add recipients</span>
        )}
        {visible.map((email) => (
          <span
            key={email}
            className="flex items-center gap-1 rounded-md bg-gray-100 px-2 py-1 text-xs text-gray-700"
          >
            {email}
            <button onClick={() => removeEmail(email)} className="text-gray-400 hover:text-gray-600">
              <X size={12} />
            </button>
          </span>
        ))}
        {overflow > 0 && (
          <span className="rounded-md bg-gray-100 px-2 py-1 text-xs font-medium text-gray-500">
            +{overflow}
          </span>
        )}
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept=".csv,.txt"
        className="hidden"
        onChange={handleFileSelected}
      />
      <button
        onClick={() => fileInputRef.current?.click()}
        disabled={parsing}
        className="flex shrink-0 items-center gap-1.5 text-xs font-medium text-brand-600 hover:text-brand-700 disabled:opacity-50"
      >
        <Upload size={13} />
        {parsing ? "Parsing..." : "Upload List"}
      </button>
    </div>
  );
}
