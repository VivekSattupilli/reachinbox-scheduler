import { EmailStatus } from "@/types";

const styles: Record<EmailStatus, string> = {
  PENDING: "bg-gray-100 text-gray-600",
  SCHEDULED: "bg-orange-50 text-orange-600",
  RATE_LIMITED: "bg-amber-50 text-amber-700",
  SENT: "bg-emerald-50 text-emerald-600",
  FAILED: "bg-red-50 text-red-600",
};

const labels: Record<EmailStatus, string> = {
  PENDING: "Pending",
  SCHEDULED: "Scheduled",
  RATE_LIMITED: "Rate limited",
  SENT: "Sent",
  FAILED: "Failed",
};

export function StatusBadge({ status }: { status: EmailStatus }) {
  return (
    <span
      className={`inline-block whitespace-nowrap rounded-md px-2 py-0.5 text-[11px] font-medium ${styles[status]}`}
    >
      {labels[status]}
    </span>
  );
}
