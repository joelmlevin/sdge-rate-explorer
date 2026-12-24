/**
 * Year View V2 - every price of a calendar year in one month-by-hour grid
 */

import type { RateEntry, RateComponent } from '../../types';
import { designs } from '../../styles/designs';
import YearRateGrid from './YearRateGrid';
import ContractComparison from './ContractComparison';

interface YearViewProps {
  rates: RateEntry[];
  year: number;
  onMonthClick?: (month: number) => void;
  rateComponent?: RateComponent;
  datePickerComponent?: React.ReactNode;
}

export default function YearViewV2({ rates, year, onMonthClick, rateComponent = 'total', datePickerComponent }: YearViewProps) {
  const { colors } = designs.minimal;

  return (
    <div className="overflow-clip" style={{ backgroundColor: colors.surface }}>
      <div className="hidden sm:flex items-center gap-3 px-4 py-3 border-b" style={{ borderColor: colors.border }}>
        <h2 className="text-2xl font-bold" style={{ color: colors.text.primary }}>{year}</h2>
        {datePickerComponent}
      </div>

      <YearRateGrid rates={rates} year={year} rateComponent={rateComponent} onMonthClick={onMonthClick} />
      <ContractComparison year={year} rateComponent={rateComponent} onMonthClick={onMonthClick} />
    </div>
  );
}
