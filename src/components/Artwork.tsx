import React, { useEffect, useState } from 'react';
import { Disc3 } from 'lucide-react';

interface ArtworkProps {
  src: string | null;
  alt: string;
  accentColor?: string;
  cropCover?: boolean;
  className?: string;
  rounded?: 'none' | 'sm' | 'md' | 'lg' | 'xl' | 'full';
}

const ROUNDED_MAP = {
  none: 'rounded-none',
  sm: 'rounded-sm',
  md: 'rounded-md',
  lg: 'rounded-lg',
  xl: 'rounded-xl',
  full: 'rounded-full',
};

export const Artwork: React.FC<ArtworkProps> = React.memo(({
  src,
  alt,
  accentColor = '#3b82f6',
  cropCover = false,
  className = 'w-12 h-12',
  rounded = 'lg',
}) => {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || failed) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`relative overflow-hidden flex items-center justify-center shrink-0 select-none ${ROUNDED_MAP[rounded]} ${className}`}
        style={{
          background: `radial-gradient(circle at 28% 25%, ${accentColor}cc 0%, #18181b 75%)`,
        }}
      >
        <Disc3 className="w-2/5 h-2/5 text-white/70" strokeWidth={1.5} />
      </div>
    );
  }

  return (
    <div
      className={`relative overflow-hidden shrink-0 bg-zinc-200 dark:bg-zinc-900 ${ROUNDED_MAP[rounded]} ${className}`}
    >
      <img
        src={src}
        alt={alt}
        loading="lazy"
        decoding="async"
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`w-full h-full object-cover transition-transform duration-300 ${
          cropCover ? 'scale-[1.09]' : ''
        }`}
      />
    </div>
  );
});

Artwork.displayName = 'Artwork';
