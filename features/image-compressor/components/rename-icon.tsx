export function RenameIcon({ size = 18 }: { size?: number }) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M10.8 6H4.5A2.5 2.5 0 0 0 2 8.5v7A2.5 2.5 0 0 0 4.5 18h6.3M17 6h2.5A2.5 2.5 0 0 1 22 8.5v7a2.5 2.5 0 0 1-2.5 2.5H17" />
      <path d="M12.4 3h3.2M14 3v18m-1.6 0h3.2" />
      <path d="M6 10.2c2.1-1 3.5-.2 3.5 1.4v2.8m0-2.4H7.4c-2.8 0-2.2 3.6.7 2.4l1.4-.8" />
    </svg>
  );
}
