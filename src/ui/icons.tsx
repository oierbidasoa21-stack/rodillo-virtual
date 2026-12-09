/**
 * Small monochrome icons (T23), drawn here so no icon library is needed. They take the
 * text colour (currentColor) and are decorative: the button or label next to them says
 * what they are.
 */
interface IconProps {
  size?: number;
}

const svg = (size: number, children: React.ReactNode) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={1.8}
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    focusable="false"
  >
    {children}
  </svg>
);

export const HeartIcon = ({ size = 18 }: IconProps) =>
  svg(size, <path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" />);

export const SpeedIcon = ({ size = 18 }: IconProps) =>
  svg(
    size,
    <>
      <path d="M4 16a8 8 0 1 1 16 0" />
      <path d="M12 16l4-5" />
    </>,
  );

export const TrainerIcon = ({ size = 18 }: IconProps) =>
  svg(
    size,
    <>
      <circle cx="7" cy="15" r="4" />
      <path d="M7 15l4-7h5l2 7" />
      <path d="M15 19h6" />
      <path d="M18 15v4" />
    </>,
  );

export const SensorsIcon = ({ size = 20 }: IconProps) =>
  svg(size, <path d="M7 7l10 10-5 4V3l5 4L7 17" />);

export const SettingsIcon = ({ size = 20 }: IconProps) =>
  svg(
    size,
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1" />
    </>,
  );

export const ArrowIcon = ({ size = 18 }: IconProps) =>
  svg(size, <path d="M5 12h14M13 6l6 6-6 6" />);

/** The app's mark: a wheel on a roller. */
export const LogoMark = ({ size = 28 }: IconProps) => (
  <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" focusable="false">
    <circle cx="16" cy="13" r="10" fill="none" stroke="var(--accent)" strokeWidth="3" />
    <circle cx="16" cy="13" r="2.5" fill="var(--accent)" />
    <rect x="9" y="25" width="14" height="4" rx="2" fill="currentColor" opacity="0.7" />
  </svg>
);
