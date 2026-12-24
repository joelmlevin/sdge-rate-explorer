/**
 * A link to another page of the app. It is a real address, so opening it in a new tab
 * works; a plain click switches pages without loading the rates again.
 */

import type { ReactNode } from 'react';
import { useRateStore } from '../../store/useRateStore';
import { pageHref, type Page } from '../../utils/urlState';

export default function PageLink({ page, className = '', children }: { page: Page; className?: string; children: ReactNode }) {
  const openPage = useRateStore((state) => state.openPage);

  return (
    <a
      href={pageHref(page)}
      // The rest of the address may have changed since this was drawn
      onMouseDown={(e) => { e.currentTarget.href = pageHref(page); }}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        openPage(page);
      }}
      className={`text-[#0000ee] underline ${className}`}
    >
      {children}
    </a>
  );
}
