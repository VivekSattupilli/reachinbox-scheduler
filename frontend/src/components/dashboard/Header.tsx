"use client";

import { User } from "@/types";
import { api, slackConnectUrl } from "@/lib/api";
import { Button } from "@/components/ui/Button";
import { useRouter } from "next/navigation";

export function Header({ user }: { user: User }) {
  const router = useRouter();

  async function handleLogout() {
    await api.post("/auth/logout");
    router.push("/login");
  }

  return (
    <header className="flex items-center justify-between border-b border-gray-200 bg-white px-6 py-4">
      <h1 className="text-lg font-semibold text-brand-700">ReachInbox Scheduler</h1>

      <div className="flex items-center gap-4">
        <Button
          variant={user.slackConnected ? "secondary" : "primary"}
          onClick={() => (window.location.href = slackConnectUrl())}
        >
          {user.slackConnected ? "Slack connected ✓" : "Connect Slack"}
        </Button>

        <div className="flex items-center gap-2">
          {user.avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={user.avatarUrl} alt={user.name} className="h-8 w-8 rounded-full" />
          ) : (
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-100 text-sm font-medium text-brand-700">
              {user.name.charAt(0)}
            </div>
          )}
          <div className="text-sm">
            <p className="font-medium leading-tight">{user.name}</p>
            <p className="text-gray-400 leading-tight">{user.email}</p>
          </div>
        </div>

        <Button variant="ghost" onClick={handleLogout}>
          Logout
        </Button>
      </div>
    </header>
  );
}
