/**
 * Footer component - Appears at the bottom of every page
 */

export default function Footer() {
  return (
    <footer className="mt-auto border-t border-gray-200 bg-white pc:border-black pc:bg-transparent">
      <div className="max-w-[1800px] pc:max-w-none mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-6 pc:py-3">
        <p className="mb-4 max-w-3xl pc:mb-2 pc:max-w-none mx-auto text-center text-xs text-gray-500">
          Rates are SDG&E's published export prices. If San Diego Community Power or Clean Energy Alliance
          supplies your electricity, they set your generation credit, so your total may differ from the one shown here.
        </p>
        <div className="flex flex-wrap items-center justify-center text-sm pc:text-base text-gray-600">
          <a
            href="https://github.com/joelmlevin/sdge-rate-explorer"
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-gray-900 transition-colors hover:underline pc:text-[#0000ee] pc:underline"
          >
            GitHub
          </a>
          <span className="text-gray-400" style={{ margin: '0 12px' }}>•</span>
          <a
            href="https://venmo.com/joelmlevin"
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-gray-900 transition-colors hover:underline pc:text-[#0000ee] pc:underline"
          >
            Support This Project
          </a>
          <span className="text-gray-400" style={{ margin: '0 12px' }}>•</span>
          <a
            href="https://github.com/joelmlevin/sdge-rate-explorer/discussions/categories/feature-requests"
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-gray-900 transition-colors hover:underline pc:text-[#0000ee] pc:underline"
          >
            Make a Recommendation
          </a>
        </div>
      </div>
    </footer>
  );
}
