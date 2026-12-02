import { useEffect, useState, type CSSProperties } from 'react';

interface StudioImageProps {
  src?: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
  style?: CSSProperties;
}

export function StudioImage({
  src,
  alt,
  className = '',
  fallbackLabel,
  style,
}: StudioImageProps) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || failed) {
    return (
      <div
        className={`relative overflow-hidden bg-gradient-to-br from-surface-container-high via-surface-container to-surface-container-lowest flex items-center justify-center ${className}`}
        aria-label={alt}
        style={style}
      >
        <div
          className="absolute inset-0 opacity-30"
          style={{
            backgroundImage:
              'radial-gradient(circle at 30% 30%, rgba(171,199,255,0.28), transparent 55%), radial-gradient(circle at 75% 75%, rgba(205,189,255,0.22), transparent 55%)',
          }}
        />
        <div className="relative flex flex-col items-center gap-1.5 text-on-surface-variant px-3 text-center">
          <span className="material-symbols-outlined text-primary/70 text-[24px]">
            movie_filter
          </span>
          {fallbackLabel && (
            <span className="font-label-code-sm text-[10px] tracking-wide uppercase text-on-surface-variant/80">
              {fallbackLabel}
            </span>
          )}
        </div>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
      style={style}
      loading="lazy"
    />
  );
}
