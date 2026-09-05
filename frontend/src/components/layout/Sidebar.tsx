"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, Clock, Send, LogOut, MessageSquare } from "lucide-react";
// Note: lucide-react deprecated/removed brand-logo icons (e.g. "Slack") in
// recent versions, so a generic chat icon is used to represent the Slack
// integration instead of an unofficial/fabricated logo.
import { User } from "@/types";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { api, slackConnectUrl } from "@/lib/api";
import { MailFolder } from "@/hooks/useEmails";

interface SidebarProps {
  user: User;
  activeFolder: MailFolder;
  onFolderChange: (folder: MailFolder) => void;
  scheduledCount: number;
  sentCount: number;
  onCompose: () => void;
}

export function Sidebar({
  user,
  activeFolder,
  onFolderChange,
  scheduledCount,
  sentCount,
  onCompose,
}: SidebarProps) {
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);

  async function handleLogout() {
    await api.post("/auth/logout");
    router.push("/login");
  }

  return (
    <aside className="flex h-screen w-[260px] shrink-0 flex-col border-r border-gray-200 bg-white">
      {/* Logo */}
      <div className="flex items-center gap-2 px-5 pt-5">
        <div className="flex h-7 w-7 items-center justify-center rounded-md bg-brand-500 text-sm font-bold text-white">
          R
        </div>
        <span className="text-base font-semibold tracking-tight text-gray-900">ReachInbox</span>
      </div>

      {/* Profile dropdown */}
      <div className="relative mx-3 mt-5">
        <button
          onClick={() => setMenuOpen((v) => !v)}
          className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left hover:bg-gray-50"
        >
          <Avatar name={user.name} src={user.avatarUrl} size={30} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium leading-tight text-gray-900">{user.name}</p>
            <p className="truncate text-xs leading-tight text-gray-400">{user.email}</p>
          </div>
          <ChevronDown size={14} className="text-gray-400" />
        </button>

        {menuOpen && (
          <div className="absolute left-0 right-0 top-full z-10 mt-1 overflow-hidden rounded-lg border border-gray-200 bg-white shadow-lg">
            <button
              onClick={() => (window.location.href = slackConnectUrl())}
              className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm text-gray-600 hover:bg-gray-50"
            >
              <MessageSquare size={14} />
              {user.slackConnected ? "Slack connected" : "Connect Slack"}
              {user.slackConnected && (
                <span className="ml-auto h-1.5 w-1.5 rounded-full bg-brand-500" />
              )}
            </button>
            <button
              onClick={handleLogout}
              className="flex w-full items-center gap-2 border-t border-gray-100 px-3 py-2 text-left text-sm text-red-500 hover:bg-red-50"
            >
              <LogOut size={14} />
              Logout
            </button>
          </div>
        )}
      </div>

      {/* Compose button */}
      <div className="px-3 pt-4">
        <Button className="w-full" onClick={onCompose}>
          + Compose
        </Button>
      </div>

      {/* Nav */}
      <nav className="mt-5 flex flex-col gap-0.5 px-3">
        <NavItem
          icon={<Clock size={15} />}
          label="Scheduled"
          count={scheduledCount}
          active={activeFolder === "scheduled"}
          onClick={() => onFolderChange("scheduled")}
        />
        <NavItem
          icon={<Send size={15} />}
          label="Sent"
          count={sentCount}
          active={activeFolder === "sent"}
          onClick={() => onFolderChange("sent")}
        />
      </nav>

      <div className="flex-1" />
    </aside>
  );
}

function NavItem({
  icon,
  label,
  count,
  active,
  onClick,
}: {
  icon: React.ReactNode;
  label: string;
  count: number;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
        active ? "bg-brand-50 text-brand-700" : "text-gray-600 hover:bg-gray-50"
      }`}
    >
      <span className={active ? "text-brand-600" : "text-gray-400"}>{icon}</span>
      {label}
      <span
        className={`ml-auto rounded-full px-1.5 py-0.5 text-[11px] ${
          active ? "bg-brand-100 text-brand-700" : "bg-gray-100 text-gray-500"
        }`}
      >
        {count}
      </span>
    </button>
  );
}
