import {
  LayoutDashboard, Globe2, Users, MessageSquare, CalendarDays,
  KanbanSquare, Rocket, BookOpen, Trophy, Bell, Settings,
  Search, UsersRound,
} from "lucide-react";

export const NAV = [
  { href: "/dashboard",     label: "Dashboard",         icon: LayoutDashboard },
  { href: "/community",     label: "Open Community",    icon: Globe2 },
  { href: "/teams",         label: "My Teams",          icon: Users },
  { href: "/messages",      label: "Messages",          icon: MessageSquare },
  { href: "/events",        label: "Events & Calendar", icon: CalendarDays },
  { href: "/tasks",         label: "Tasks & Projects",  icon: KanbanSquare },
  { href: "/showcase",      label: "Project Showcase",  icon: Rocket },
  { href: "/learn",         label: "Learning Hub",      icon: BookOpen },
  { href: "/competitions",  label: "Competitions",      icon: Trophy },
  { href: "/notifications", label: "Notifications",     icon: Bell },
  { href: "/members",       label: "Members",           icon: UsersRound },
  { href: "/settings",      label: "Settings",          icon: Settings },
];

export const MOBILE_PRIMARY = ["/dashboard", "/community", "/teams", "/messages"];
