import { Mic, Scissors } from 'lucide-react';
import type { AppScreen } from '../types/order';

interface HeaderProps {
  activeScreen: AppScreen;
  savedCount: number;
  onNavigate: (screen: AppScreen) => void;
  onStartNewOrder: () => void;
}

export function Header({
  activeScreen,
  savedCount,
  onNavigate,
  onStartNewOrder,
}: HeaderProps) {
  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-[#E2E0D8]">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-2 sm:gap-8">
        {/* Zone 1: Single-element Brand Wordmark */}
        <button
          type="button"
          onClick={() => onNavigate('home')}
          className="flex items-center gap-2 text-left min-h-[44px] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-700 rounded-lg"
          aria-label="SilaiVoice Home"
        >
          <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-[#141413] text-white flex items-center justify-center shrink-0">
            <Scissors className="w-4 h-4" aria-hidden="true" />
          </span>
          <span className="text-base sm:text-xl font-extrabold tracking-tight text-[#141413]">
            SilaiVoice
          </span>
        </button>

        {/* Zone 2: Clean single-line text navigation links */}
        <nav
          aria-label="Primary navigation"
          className="flex items-center gap-1 sm:gap-6"
        >
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className={`min-h-[44px] px-1.5 sm:px-2 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 border-b-2 ${
              activeScreen === 'home'
                ? 'border-[#1D4ED8] text-[#141413]'
                : 'border-transparent text-[#57564F] hover:text-[#141413]'
            }`}
          >
            Dashboard
          </button>
          <button
            type="button"
            onClick={() => onNavigate('capture')}
            className={`min-h-[44px] px-1.5 sm:px-2 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 border-b-2 ${
              activeScreen === 'capture'
                ? 'border-[#1D4ED8] text-[#141413]'
                : 'border-transparent text-[#57564F] hover:text-[#141413]'
            }`}
          >
            <span className="sm:hidden">Voice</span>
            <span className="hidden sm:inline">Voice Order</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('orders')}
            className={`min-h-[44px] px-1.5 sm:px-2 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 border-b-2 ${
              activeScreen === 'orders' || activeScreen === 'slip'
                ? 'border-[#1D4ED8] text-[#141413]'
                : 'border-transparent text-[#57564F] hover:text-[#141413]'
            }`}
          >
            <span className="sm:hidden">Orders ({savedCount})</span>
            <span className="hidden sm:inline">Saved Orders ({savedCount})</span>
          </button>
        </nav>

        {/* Zone 3: Single Primary Action */}
        <div className="hidden sm:flex items-center shrink-0">
          <button
            type="button"
            onClick={onStartNewOrder}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-sm font-bold flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-700"
          >
            <Mic className="w-4 h-4" aria-hidden="true" />
            <span>New Order</span>
          </button>
        </div>
      </div>
    </header>
  );
}
