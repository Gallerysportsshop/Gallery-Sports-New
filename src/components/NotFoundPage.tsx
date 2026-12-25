import { ArrowLeft, Compass, ShoppingBag } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';

interface NotFoundPageProps {
  onGoToShop: () => void;
  onGoHome: () => void;
}

export function NotFoundPage({ onGoToShop, onGoHome }: NotFoundPageProps) {
  const prefersReducedMotion = Boolean(useReducedMotion());

  return (
    <main
      data-testid="not-found-page"
      className="w-full min-h-[76vh] bg-[#F5F4F0] text-[#0A0A0A] pt-28 pb-24 px-5 sm:px-8 flex items-center justify-center"
    >
      <motion.div
        initial={prefersReducedMotion ? false : { opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.42, ease: [0.16, 1, 0.3, 1] }}
        className="max-w-[540px] w-full rounded-3xl bg-[#01233E] text-white p-8 sm:p-11 text-center shadow-[0_20px_50px_rgba(1,35,62,0.18)] border border-white/10"
      >
        <div className="w-14 h-14 mx-auto rounded-2xl bg-[#FFFE54] text-[#01233E] flex items-center justify-center">
          <Compass className="w-7 h-7" />
        </div>

        <p className="mt-6 text-[13px] font-semibold uppercase tracking-[0.14em] text-[#FFFE54]">
          Error 404
        </p>
        <h1 className="mt-2 text-[34px] sm:text-[42px] font-medium leading-[1.08] tracking-[-0.03em] text-white">
          Page not found
        </h1>
        <p className="mt-3 text-[15px] leading-[1.6] text-white/75 max-w-[400px] mx-auto">
          The page or product link you opened does not exist or may have moved. Head back to the shop to keep browsing.
        </p>

        <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3">
          <button
            type="button"
            data-testid="not-found-shop-btn"
            onClick={onGoToShop}
            className="w-full sm:w-auto h-12 px-7 rounded-full bg-[#FFFE54] hover:bg-[#FFFF7A] text-[#01233E] text-[14.5px] font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <ShoppingBag className="w-4 h-4" />
            <span>Back to Shop</span>
          </button>

          <button
            type="button"
            data-testid="not-found-home-btn"
            onClick={onGoHome}
            className="w-full sm:w-auto h-12 px-6 rounded-full bg-white/10 hover:bg-white/20 text-white text-[14.5px] font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Return Home</span>
          </button>
        </div>
      </motion.div>
    </main>
  );
}
