/**
 * Navigation component - Simple header for the app
 */

import ContractYearSelector from './ContractYearSelector';
import { useRateStore } from '../../store/useRateStore';
import type { ContractYear } from '../../config/contractYears';

export default function Navigation() {
  const { contractYear, switchContractYear, isLoading } = useRateStore();

  const handleYearChange = async (year: ContractYear) => {
    await switchContractYear(year);
  };

  return (
    <nav className="bg-white border-b border-gray-200 pc:border-black">
      <div className="max-w-[1800px] pc:max-w-none mx-auto px-4 sm:px-6 lg:px-8 pc:px-4">
        <div className="flex items-center justify-between gap-3 min-h-16 py-2">
          <div className="flex items-center">
            <h1 className="text-base leading-tight sm:text-xl pc:text-3xl pc:tracking-tight font-bold text-gray-900 pc:text-black">SDG&E NBT Export Rate Tool</h1>
          </div>
          <ContractYearSelector
            currentYear={contractYear}
            onYearChange={handleYearChange}
            isLoading={isLoading}
          />
        </div>
      </div>
    </nav>
  );
}
