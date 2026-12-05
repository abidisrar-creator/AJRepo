import React, { useState } from 'react';

interface BrandLogoProps {
  className?: string;
  alt?: string;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  className = 'w-10 h-10',
  alt = 'AJ MoneyPro Logo',
}) => {
  const [fallbackToRawAsset, setFallbackToRawAsset] = useState(false);

  const normalizedSizeClass = className.replace(/\brounded-[^\s]+\b/g, '').trim() || 'w-10 h-10';
  const baseUrl = import.meta.env.BASE_URL || '/';
  const primarySrc = `${baseUrl}brand-logo.png`;
  const rawAssetSrc = `${baseUrl}assets/aistudio/AJMoney-logo_a59b0023.png`;

  return (
    <div
      className={`${normalizedSizeClass} rounded-full overflow-hidden bg-[#011c61] shadow-lg shadow-blue-950/30 ring-1 ring-blue-500/35 dark:ring-blue-400/30 shrink-0`}
    >
      <img
        src={fallbackToRawAsset ? rawAssetSrc : primarySrc}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => {
          if (!fallbackToRawAsset) setFallbackToRawAsset(true);
        }}
        className={`w-full h-full object-cover select-none ${
          fallbackToRawAsset ? 'scale-[1.07]' : 'scale-[1.01]'
        }`}
      />
    </div>
  );
};
