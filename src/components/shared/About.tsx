/**
 * About section - Appears at the top of the page
 */

export default function About() {
  return (
    <div className="bg-white border-b border-black">
      <div className="px-4 py-2 sm:py-3">
        <p className="text-[13px] tracking-tight sm:text-base sm:tracking-normal text-black">
          <span className="sm:hidden">Hourly </span>
          <span className="hidden sm:inline">This is a tool for visualizing and exploring </span>
          <a
            href="https://www.sdge.com/solar/solar-billing-plan/export-pricing"
            target="_blank"
            rel="noopener noreferrer"
            className="text-[#0000ee] underline"
          >
            SDG&E NBT export pricing
          </a>
          <span className="sm:hidden">. Set contract year above.</span>
          <span className="hidden sm:inline">
            . Make sure that you select the correct contract year, using the menu in the top right.
          </span>
        </p>
      </div>
    </div>
  );
}
