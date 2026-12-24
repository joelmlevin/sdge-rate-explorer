/**
 * Footer component - Appears at the bottom of every page
 */

export default function Footer() {
  return (
    <footer className="mt-auto border-t border-black">
      <div className="px-4 py-3">
        <p className="mb-2 text-center text-xs text-gray-500">
          Rates are SDG&E's published{' '}
          <a
            href="https://www.sdge.com/solar/solar-billing-plan/export-pricing"
            target="_blank"
            rel="noopener noreferrer"
            className="text-[#0000ee] underline"
          >
            export prices
          </a>
          . If San Diego Community Power or Clean Energy Alliance supplies your electricity, your generation credit
          is based on SDG&E's generation rate. Some customers also get a small adder; check your provider's tariff.
        </p>
        <div className="flex flex-wrap items-center justify-center text-sm sm:text-base text-gray-600">
          <a
            href="https://github.com/joelmlevin/sdge-rate-explorer"
            target="_blank"
            rel="noopener noreferrer"
            className="text-[#0000ee] underline"
          >
            GitHub
          </a>
          <span className="text-gray-400" style={{ margin: '0 12px' }}>•</span>
          <a
            href="https://venmo.com/joelmlevin"
            target="_blank"
            rel="noopener noreferrer"
            className="text-[#0000ee] underline"
          >
            Support This Project
          </a>
          <span className="text-gray-400" style={{ margin: '0 12px' }}>•</span>
          <a
            href="https://github.com/joelmlevin/sdge-rate-explorer/discussions/categories/feature-requests"
            target="_blank"
            rel="noopener noreferrer"
            className="text-[#0000ee] underline"
          >
            Make a Recommendation
          </a>
        </div>
      </div>
    </footer>
  );
}
