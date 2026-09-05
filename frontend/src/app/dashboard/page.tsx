"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api";
import { User } from "@/types";
import { Header } from "@/components/dashboard/Header";
import { Button } from "@/components/ui/Button";
import { Spinner } from "@/components/ui/Table";
import { ComposeModal } from "@/components/dashboard/ComposeModal";
import { ScheduledEmailsTable } from "@/components/dashboard/ScheduledEmailsTable";
import { SentEmailsTable } from "@/components/dashboard/SentEmailsTable";

type Tab = "scheduled" | "sent";

export default function DashboardPage() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [loadingUser, setLoadingUser] = useState(true);
  const [tab, setTab] = useState<Tab>("scheduled");
  const [composeOpen, setComposeOpen] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    api
      .get<User>("/auth/me")
      .then(({ data }) => setUser(data))
      .catch(() => router.push("/login"))
      .finally(() => setLoadingUser(false));
  }, [router]);

  if (loadingUser) {
    return (
      <main className="flex min-h-screen items-center justify-center">
        <Spinner />
      </main>
    );
  }

  if (!user) return null;

  return (
    <main className="min-h-screen bg-gray-50">
      <Header user={user} />

      <div className="mx-auto max-w-6xl px-6 py-8">
        <div className="mb-6 flex items-center justify-between">
          <div className="flex gap-1 rounded-lg bg-gray-100 p-1">
            <button
              onClick={() => setTab("scheduled")}
              className={`rounded-md px-4 py-1.5 text-sm font-medium transition-colors ${
                tab === "scheduled" ? "bg-white shadow-sm text-brand-700" : "text-gray-500"
              }`}
            >
              Scheduled Emails
            </button>
            <button
              onClick={() => setTab("sent")}
              className={`rounded-md px-4 py-1.5 text-sm font-medium transition-colors ${
                tab === "sent" ? "bg-white shadow-sm text-brand-700" : "text-gray-500"
              }`}
            >
              Sent Emails
            </button>
          </div>

          <Button onClick={() => setComposeOpen(true)}>+ Compose New Email</Button>
        </div>

        {tab === "scheduled" ? (
          <ScheduledEmailsTable refreshKey={refreshKey} />
        ) : (
          <SentEmailsTable refreshKey={refreshKey} />
        )}
      </div>

      <ComposeModal
        open={composeOpen}
        onClose={() => setComposeOpen(false)}
        onScheduled={() => setRefreshKey((k) => k + 1)}
      />
    </main>
  );
}
