import { Home, CalendarDays, MessagesSquare, Sparkles, User, Activity, MessageCircle, ClipboardList } from 'lucide-react';
import { TABS } from '../../lib/permissions.js';

// Icon of each tab. Which tabs a role has, and their order, is in lib/permissions.js (spec Appendix A).
const TAB_LOOK = {
  home: { icon: Home },
  schedule: { icon: CalendarDays },
  consult: { icon: MessagesSquare },
  hele: { icon: Sparkles },
  profile: { icon: User },
  monitor: { icon: Activity },
  chat: { icon: MessageCircle },
  calendar: { icon: CalendarDays },
  tracker: { icon: ClipboardList },
};

export const NAV = Object.fromEntries(
  Object.entries(TABS).map(([role, paths]) => [role, paths.map((path) => ({ path, key: path, ...TAB_LOOK[path] }))]),
);
