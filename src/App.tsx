import { useEffect } from 'react';
import { Announcer } from './components/Announcer';
import { ControlPanel } from './components/controls/ControlPanel';
import { Footer } from './components/layout/Footer';
import { Header } from './components/layout/Header';
import { NavBar } from './components/layout/NavBar';
import { OutputArea } from './components/output/OutputArea';
import { content } from './content';
import { AppStateProvider, useAppState } from './hooks/useAppState';

const HOME_TITLE = 'EnumForge: Service Enumeration Cheat Sheet & Command Builder';

/** The tab title names the selected service (bookmarks, history, shared tabs). */
function useDocumentTitle() {
  const { selected } = useAppState();
  useEffect(() => {
    const s = content.services.find((x) => x.id === selected[0]);
    document.title = s ? `${s.name} enumeration · EnumForge` : HOME_TITLE;
  }, [selected]);
}

function isTyping(t: EventTarget | null): boolean {
  const el = t as HTMLElement | null;
  return !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable);
}

/** / = search, g = output, e = controls. */
function useShortcuts() {
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || isTyping(e.target)) return;
      if (e.key === '/') {
        e.preventDefault();
        document.getElementById('search')?.focus();
      } else if (e.key === 'g') {
        const o = document.getElementById('output');
        o?.scrollIntoView({ block: 'start' });
        o?.focus();
      } else if (e.key === 'e') {
        document.getElementById('controls')?.scrollIntoView({ block: 'start' });
        document.getElementById('search')?.focus();
      }
    };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, []);
}

function Page() {
  useShortcuts();
  useDocumentTitle();
  return (
    <div className="page">
      <Header />
      <NavBar current="/" />
      <main className="content">
        <ControlPanel />
        <OutputArea />
      </main>
      <Footer />
      <Announcer />
    </div>
  );
}

export function App() {
  return (
    <AppStateProvider>
      <Page />
    </AppStateProvider>
  );
}
