/**
 * Asks for the contract year, where the prices will be. Shown until a year is known.
 *
 * SDG&E's export pricing guide ties the price schedule to the year the solar application was
 * submitted, and refers customers who are unsure of their "legacy pricing year" to their solar
 * bill. "Usually", because a customer can opt in to a later year's prices, and because someone
 * who takes over an existing system may not keep the first owner's.
 */

import { AVAILABLE_CONTRACT_YEARS, type ContractYear } from '../../config/contractYears';
import Footer from './Footer';

interface ContractYearQuestionProps {
  onChoose: (year: ContractYear) => void;
}

export default function ContractYearQuestion({ onChoose }: ContractYearQuestionProps) {
  const nextYear = Math.max(...AVAILABLE_CONTRACT_YEARS) + 1;

  return (
    <div className="flex-1 flex flex-col bg-white text-black">
      <section aria-labelledby="contract-year-question" className="px-4 py-4 max-w-4xl">
        <h2 id="contract-year-question" className="text-xl font-bold tracking-tight">Choose your contract year</h2>
        <p className="mt-1 text-base">
          This is usually the year your solar application was submitted to SDG&E, even if your system was
          turned on the next year.
        </p>
        <div className="mt-3 flex">
          {AVAILABLE_CONTRACT_YEARS.map((year) => (
            <button
              key={year}
              type="button"
              onClick={() => onChoose(year)}
              className="flex-1 sm:flex-none sm:w-24 h-11 -ml-px first:ml-0 border border-black bg-white hover:bg-gray-100 text-base cursor-pointer"
            >
              {year}
            </button>
          ))}
        </div>
        <p className="mt-3 text-base">
          Not sure, or bought a home with solar? Look for your legacy pricing year on your SDG&E solar bill.
        </p>
        <p className="mt-3 text-sm">
          If you applied before April 15, 2023, you are probably on net metering, which does not use these prices.
          {new Date().getFullYear() >= nextYear && ` Prices for ${nextYear} applications are not here yet.`}
        </p>
        <p className="mt-1 text-sm">
          This browser will remember your choice. Bookmark the page afterwards as a backup.
        </p>
      </section>
      <Footer />
    </div>
  );
}
