// The Countersign mark: the product's own picture. A score on its line, inside the band where a person reviews.
// The wordmark says the same thing in type: what the agent brings is light, what a person adds is heavy and in ink.

interface MarkProps {
  size?: number;
  /** Leave empty when the name stands next to it. */
  title?: string;
}

export function Mark({ size = 22, title }: MarkProps) {
  return (
    <svg
      className="cs-mark"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      focusable="false"
    >
      <rect className="cs-mark__band" x="6.5" y="2.5" width="12" height="19" rx="2.5" />
      <path className="cs-mark__rail" d="M0.75 12h22.5" />
      <circle className="cs-mark__dot" cx="12.5" cy="12" r="4.25" />
    </svg>
  );
}

export function Wordmark() {
  return (
    <span className="cs-wordmark">
      <Mark />
      <span className="cs-wordmark__name">
        <span className="cs-wordmark__counter">Counter</span>
        <span className="cs-wordmark__sign">sign</span>
      </span>
    </span>
  );
}
