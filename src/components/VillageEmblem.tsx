import { useState } from 'react';

interface VillageEmblemProps {
  className?: string;
  logoUrl?: string;
  alt?: string;
}

export function VillageEmblem({
  className = 'w-9 h-9',
  logoUrl,
  alt = 'Lambang Desa',
}: VillageEmblemProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  if (logoUrl && failedSrc !== logoUrl) {
    return (
      <img
        src={logoUrl}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setFailedSrc(logoUrl)}
        className={`${className} object-contain`}
      />
    );
  }

  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M24 3L6 10.5V22.5C6 33.8 13.7 43.2 24 46C34.3 43.2 42 33.8 42 22.5V10.5L24 3Z"
        fill="#1B5E42"
      />
      <path
        d="M24 6.5L9.5 12.6V22.4C9.5 31.7 15.8 39.6 24 42.2C32.2 39.6 38.5 31.7 38.5 22.4V12.6L24 6.5Z"
        stroke="#ECF4F0"
        strokeWidth="1.5"
        strokeOpacity="0.6"
      />
      <path
        d="M24 13L26.1 18.7H32.1L27.2 22.2L29.1 27.9L24 24.4L18.9 27.9L20.8 22.2L15.9 18.7H21.9L24 13Z"
        fill="#F4D35E"
      />
      <path
        d="M15 32.5C18 30.2 21 30.2 24 32.5C27 30.2 30 30.2 33 32.5"
        stroke="#ECF4F0"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M17.5 36.2C19.8 34.6 21.9 34.6 24 36.2C26.1 34.6 28.2 34.6 30.5 36.2"
        stroke="#ECF4F0"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeOpacity="0.8"
      />
    </svg>
  );
}
