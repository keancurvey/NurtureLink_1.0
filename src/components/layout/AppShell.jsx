import { useEffect, useRef } from 'react';
import { Outlet } from 'react-router-dom';
import PushLayer from '../alerts/PushLayer.jsx';
import PushReminder from '../alerts/PushReminder.jsx';
import SosStatus from '../alerts/SosStatus.jsx';
import ProviderSession from '../../features/auth/ProviderSession.jsx';
import { isProviderRole } from '../../lib/permissions.js';
import { useStoreValue } from '../../store/hooks.js';
import { unreadCount } from '../../lib/notifications.js';
import { useGearOffset } from '../presenter/useGearOffset.js';
import { useLayout } from './useLayout.js';
import ConnectionBanner from './ConnectionBanner.jsx';
import TopBar from './TopBar.jsx';
import BottomTabs from './BottomTabs.jsx';
import SideNav from './SideNav.jsx';
import { NAV } from './navItems.js';

/**
 * One layout rule for all three roles (COM-06, extended in Prompt 13): bottom tabs under 1024 px, a side navigation
 * from 1024 px, and the page content using the full width from 640 px.
 */
export default function AppShell({ role }) {
  const items = NAV[role];
  const tabsRef = useRef(null);
  const unread = useStoreValue((state) => unreadCount(state.db.notifications, state.session?.profile_id));

  // The shell tells the gear what is anchored to the bottom (the tab bar, which is hidden from 1024 px and then reports
  // 0) and which layout is showing, so the gear sits above the tabs under 1024 px and at the foot of the side navigation
  // from 1024 px, for every role.
  const layout = useLayout();
  useGearOffset(tabsRef);
  // The tab bar's height, for a chat's message box that sits just above it (--tabbar-h).
  useEffect(() => {
    const element = tabsRef.current;
    if (!element) return undefined;
    const root = document.documentElement;
    const report = () => root.style.setProperty('--tabbar-h', `${element.offsetHeight}px`);
    report();
    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(report) : null;
    observer?.observe(element);
    return () => {
      observer?.disconnect();
      root.style.removeProperty('--tabbar-h');
    };
  }, []);
  // html[data-shell] says a signed-in screen is showing and which layout it has (phone, tablet or laptop).
  useEffect(() => {
    document.documentElement.dataset.shell = layout;
  }, [layout]);
  useEffect(
    () => () => {
      delete document.documentElement.dataset.shell;
    },
    [],
  );

  return (
    <div className="shell">
      <SideNav role={role} items={items} />
      <div className="shell__column">
        <TopBar unreadCount={unread} />
        <ConnectionBanner />
        <PushLayer />
        <main className="shell__main">
          <SosStatus />
          <PushReminder dismissible />
          <Outlet />
        </main>
        <BottomTabs ref={tabsRef} role={role} items={items} />
        {isProviderRole(role) ? <ProviderSession role={role} /> : null}
      </div>
    </div>
  );
}
