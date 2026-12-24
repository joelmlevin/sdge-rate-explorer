/**
 * About section - Appears at the top of the page (in the footer on phones, to save height)
 */

import PageLink from './PageLink';

export default function About() {
  return (
    <div className="hidden sm:block bg-white border-b border-black">
      <div className="px-4 py-3">
        <p className="text-base text-black">
          This is a tool for visualizing and exploring{' '}
          <a
            href="https://www.sdge.com/solar/solar-billing-plan/export-pricing"
            target="_blank"
            rel="noopener noreferrer"
            className="text-[#0000ee] underline"
          >
            SDG&E NBT export pricing
          </a>
          .{' '}
          <PageLink page="credits">How much export credit can you use?</PageLink>
        </p>
      </div>
    </div>
  );
}
