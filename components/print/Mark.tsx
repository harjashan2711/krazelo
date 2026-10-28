/** Five density bars with one pin: the Source Strip in miniature, drawn in the page's two colours. */
export function Mark({ ink = "#ffffff", pin = "#a1ffcb" }: { ink?: string; pin?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" width="22" height="22">
      <rect x="1.5" y="12" width="3" height="8" fill={ink} opacity="0.55" />
      <rect x="6.5" y="7" width="3" height="13" fill={ink} opacity="0.8" />
      <rect x="11.5" y="3" width="3" height="17" fill={pin} />
      <rect x="16.5" y="9" width="3" height="11" fill={ink} opacity="0.8" />
      <rect x="21" y="13" width="2" height="7" fill={ink} opacity="0.5" />
    </svg>
  );
}
