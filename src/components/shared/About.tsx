/**
 * About section - Appears at the top of the page
 */

export default function About() {
  return (
    <div className="bg-blue-50 border-b border-blue-100 pc:bg-white pc:border-black">
      <div className="max-w-[1800px] pc:max-w-none mx-auto px-4 sm:px-6 lg:px-8 py-2 sm:py-3 pc:px-4 pc:py-3">
        <p className="text-xs sm:text-sm text-gray-700 pc:text-base pc:text-black">
          <span className="sm:hidden">Hourly </span>
          <span className="hidden sm:inline">This is a tool for visualizing and exploring </span>
          <a
            href="https://www.sdge.com/solar/solar-billing-plan/export-pricing"
            target="_blank"
            rel="noopener noreferrer"
            className="text-blue-600 hover:text-blue-800 underline pc:text-[#0000ee]"
          >
            SDG&E NBT export pricing
          </a>
          <span className="sm:hidden">. Set your contract year above.</span>
          <span className="hidden sm:inline">
            . Make sure that you select the correct contract year, using the menu in the top right.
          </span>
        </p>
      </div>
    </div>
  );
}
