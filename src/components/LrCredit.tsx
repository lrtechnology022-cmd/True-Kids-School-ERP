/** "Designed & Developed by L R TECHNOLOGY" credit: colourful brand name linked to the website. */
export default function LrCredit({ className = "lrc" }: { className?: string }) {
  return (
    <p className={className}>
      Designed &amp; Developed by{" "}
      <a className="lrb" href="https://www.lrtechnology.in" target="_blank" rel="noopener noreferrer">L R TECHNOLOGY</a>
    </p>
  );
}
