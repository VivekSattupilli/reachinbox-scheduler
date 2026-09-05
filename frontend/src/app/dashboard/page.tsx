"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useUser } from "@/hooks/useUser";
import { useEmails, MailFolder } from "@/hooks/useEmails";
import { EmailJob } from "@/types";
import { Sidebar } from "@/components/layout/Sidebar";
import { MailList } from "@/components/mail/MailList";
import { MailDetail } from "@/components/mail/MailDetail";
import { Spinner } from "@/components/ui/Feedback";

export default function DashboardPage() {
  const router = useRouter();
  const { user, loading: loadingUser } = useUser();

  const [folder, setFolder] = useState<MailFolder>("scheduled");
  const [selected, setSelected] = useState<EmailJob | null>(null);

  const scheduled = useEmails("scheduled");
  const sent = useEmails("sent");

  const active = folder === "scheduled" ? scheduled : sent;

  function handleFolderChange(next: MailFolder) {
    setFolder(next);
    setSelected(null);
  }

  if (loadingUser || !user) {
    return (
      <main className="flex min-h-screen items-center justify-center">
        <Spinner />
      </main>
    );
  }

  return (
    <main className="flex h-screen overflow-hidden bg-white">
      <Sidebar
        user={user}
        activeFolder={folder}
        onFolderChange={handleFolderChange}
        scheduledCount={scheduled.data?.total ?? 0}
        sentCount={sent.data?.total ?? 0}
        onCompose={() => router.push("/dashboard/compose")}
      />

      <MailList
        folder={folder}
        jobs={active.data?.items ?? []}
        loading={active.loading}
        error={active.error}
        selectedId={selected?.id ?? null}
        onSelect={setSelected}
        wide={!selected}
      />

      {selected && <MailDetail job={selected} />}
    </main>
  );
}
