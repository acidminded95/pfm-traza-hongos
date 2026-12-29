/** Logo «Punto medio»: el sombrero y su micelio cierran un círculo; cada nodo es un lote y el ámbar, el que se rastrea.
 *  Por debajo de 32 px se usa un dibujo con menos hilos y más gruesos, el mismo de app/icon.svg. */
export function Logo() {
  return (
    <>
      <svg viewBox="0 0 64 64" className="art hidden w-9 flex-none sm:block" aria-hidden="true">
        <path className="a" d="M5.6 26.5A27 27 0 0 1 58.4 26.5C58.8 29.2 56.9 30.4 54.5 29.8C47 27.6 39.5 26.6 32 26.6C24.5 26.6 17 27.6 9.5 29.8C7.1 30.4 5.2 29.2 5.6 26.5Z" />
        <path className="sa" strokeWidth="6.4" d="M32 26V35.5" />
        <path className="sa" strokeWidth="2.8" d="M32 37C24 37.5 16 34.6 7.38 36.34A25 25 0 0 0 56.36 37.62C52 36 49 36.6 46 37.2Q39 37.6 32 37M32 37Q27.5 41 19 43Q14.5 43.6 11.27 45.98M20.26 54.07Q21.8 49 19 43Q24 48 30 48.5Q35.5 45.4 41 45.8Q46.5 48.8 51.15 48.07M32 37Q32.6 43 30 48.5Q30 53 32.87 56.98Q36.6 52 41 45.8Q45.4 42.5 46 37.2" />
        <path className="sa" strokeWidth="5.2" d="M7.38 36.34h.01M11.27 45.98h.01M20.26 54.07h.01M32.87 56.98h.01M51.15 48.07h.01M56.36 37.62h.01M19 43h.01M30 48.5h.01M46 37.2h.01" />
        <circle cx="41" cy="45.8" r="4" fill="var(--luz)" />
      </svg>
      <svg viewBox="0 0 64 64" className="art w-7 flex-none sm:hidden" aria-hidden="true">
        <path className="a" d="M3.6 26A29 29 0 0 1 60.4 26C60.9 29 58.8 30.2 56 29.6C48 27.8 40 27 32 27C24 27 16 27.8 8 29.6C5.2 30.2 3.1 29 3.6 26Z" />
        <path className="sa" strokeWidth="10" d="M32 26V36" />
        <path className="sa" strokeWidth="5.4" d="M32 40C24 40 18 38.4 11.5 38C7.4 37.8 6.4 39 7.3 42A26 26 0 0 0 56.7 42C57.6 39 56.6 37.8 52.5 38C46 38.4 40 40 32 40Q26 49 15.3 53.8M32 40Q36 50 45.8 55.95" />
        <path className="sa" strokeWidth="10" d="M15.3 53.8h.01" />
        <circle cx="45.8" cy="55.95" r="6.6" fill="var(--luz)" />
      </svg>
    </>
  );
}
