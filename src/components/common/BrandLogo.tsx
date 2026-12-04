import React, { useState } from 'react';

interface BrandLogoProps {
  className?: string;
  alt?: string;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  className = 'w-10 h-10 rounded-xl',
  alt = 'AJ MoneyPro Logo',
}) => {
  const [imgError, setImgError] = useState(false);

  if (imgError) {
    return (
      <div
        className={`${className} rounded-full overflow-hidden bg-gradient-to-br from-blue-600 via-blue-800 to-slate-950 flex items-center justify-center shadow-lg ring-1 ring-blue-400/40 shrink-0`}
        aria-label={alt}
      >
        <svg viewBox="0 0 64 64" className="w-5/6 h-5/6" aria-hidden="true">
          <path d="M22 14 L30 14 L38 36 L32 36 L29 29 L21 29 L18 36 L12 36 Z M23 24 L28 24 L26 18 Z" fill="#ffffff" stroke="#e2e8f0" strokeWidth="0.8" />
          <path d="M37 14 L44 14 L44 31 C44 36 40 39 35 39 L35 34 C37 34 37 32 37 30 Z" fill="#facc15" />
          <path d="M12 35 Q28 22 46 15 L45 12 L54 10 L51 19 L49 17 Q32 24 16 36 Z" fill="#fde047" />
          <text
            x="32"
            y="50"
            textAnchor="middle"
            fontSize="10"
            fontStyle="italic"
            fontWeight="800"
            fontFamily="system-ui, sans-serif"
          >
            <tspan fill="#ffffff">Money</tspan>
            <tspan fill="#facc15">Pro</tspan>
          </text>
        </svg>
      </div>
    );
  }

  return (
    <div
      className={`${className} rounded-full overflow-hidden bg-[#011c61] shadow-lg shadow-blue-950/30 ring-1 ring-blue-500/35 dark:ring-blue-400/30 shrink-0`}
    >
      <img
        src={`${import.meta.env.BASE_URL}assets/aistudio/1796322771988_da65883b.jpg`}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setImgError(true)}
        className="w-full h-full object-cover scale-[1.01] select-none"
      />
    </div>
  );
};
