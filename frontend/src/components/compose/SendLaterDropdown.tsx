"use client";

import { useState } from "react";
import { format, addDays, setHours, setMinutes } from "date-fns";
import { Button } from "@/components/ui/Button";

interface SendLaterDropdownProps {
  value: Date | null;
  onClose: () => void;
  onConfirm: (date: Date) => void;
}

function preset(hour: number, minute: number): Date {
  return setMinutes(setHours(addDays(new Date(), 1), hour), minute);
}

export function SendLaterDropdown({ value, onClose, onConfirm }: SendLaterDropdownProps) {
  const presets = [
    { label: "Tomorrow, 9:00 AM", date: preset(9, 0) },
    { label: "Tomorrow, 11:00 AM", date: preset(11, 0) },
    { label: "Tomorrow, 3:00 PM", date: preset(15, 0) },
  ];

  const [selected, setSelected] = useState<Date>(value ?? presets[0].date);
  const [customMode, setCustomMode] = useState(false);

  return (
    <div className="absolute right-0 top-full z-20 mt-2 w-64 rounded-xl border border-gray-200 bg-white p-3 shadow-lg">
      <p className="mb-2 px-1 text-xs font-medium text-gray-400">Send Later</p>
      <p className="mb-2 px-1 text-[11px] text-gray-400">Pick date &amp; time</p>

      <div className="flex flex-col gap-0.5">
        {presets.map((p) => (
          <button
            key={p.label}
            onClick={() => {
              setSelected(p.date);
              setCustomMode(false);
            }}
            className={`rounded-md px-2 py-1.5 text-left text-sm ${
              !customMode && selected.getTime() === p.date.getTime()
                ? "bg-brand-50 text-brand-700"
                : "text-gray-600 hover:bg-gray-50"
            }`}
          >
            {p.label}
          </button>
        ))}

        <button
          onClick={() => setCustomMode(true)}
          className={`rounded-md px-2 py-1.5 text-left text-sm ${
            customMode ? "bg-brand-50 text-brand-700" : "text-gray-600 hover:bg-gray-50"
          }`}
        >
          Custom...
        </button>

        {customMode && (
          <input
            type="datetime-local"
            className="mt-1 rounded-md border border-gray-200 px-2 py-1.5 text-sm focus:border-brand-500 focus:outline-none"
            value={format(selected, "yyyy-MM-dd'T'HH:mm")}
            onChange={(e) => setSelected(new Date(e.target.value))}
          />
        )}
      </div>

      <div className="mt-3 flex justify-end gap-2 border-t border-gray-100 pt-2">
        <Button variant="ghost" size="sm" onClick={onClose}>
          Cancel
        </Button>
        <Button size="sm" onClick={() => onConfirm(selected)}>
          Done
        </Button>
      </div>
    </div>
  );
}
