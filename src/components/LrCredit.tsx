/** "Designed & Developed by L R TECHNOLOGY" credit: colourful brand name linked to the website, plus a WhatsApp chat link. */
export default function LrCredit({ className = "lrc" }: { className?: string }) {
  return (
    <p className={className}>
      Designed &amp; Developed by{" "}
      <a className="lrb" href="https://www.lrtechnology.in" target="_blank" rel="noopener noreferrer">L R TECHNOLOGY</a>
      {" · "}
      <a className="lrw" href="https://wa.me/919439498790" target="_blank" rel="noopener noreferrer" aria-label="Chat with L R Technology on WhatsApp">WhatsApp</a>
    </p>
  );
}
