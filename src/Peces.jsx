// f = hacia dónde mira el pez en su imagen original: 1 derecha, -1 izquierda
const PECES = [
  { n: 1, f: 1, w: 260, top: '7%', dur: 52, delay: -10, bob: 7, x: '8%', capa: 'atras' },
  { n: 2, f: -1, w: 220, top: '62%', dur: 64, delay: -30, bob: 9, x: '60%', capa: 'atras' },
  { n: 3, f: -1, w: 170, top: '36%', dur: 48, delay: -5, bob: 6, x: '82%', capa: 'atras' },
  { n: 5, f: -1, w: 240, top: '22%', dur: 70, delay: -45, bob: 8, x: '35%', capa: 'atras' },
  { n: 4, f: -1, w: 200, top: '80%', dur: 58, delay: -22, bob: 7, x: '15%', capa: 'frente' },
  { n: 6, f: 1, w: 230, top: '48%', dur: 80, delay: -15, bob: 10, x: '70%', capa: 'frente' },
];

export default function Peces() {
  return ['atras', 'frente'].map((capa) => (
    <div key={capa} className={`mar ${capa}`} aria-hidden="true">
      {PECES.filter((p) => p.capa === capa).map((p) => (
        <span key={p.n} className="nado" style={{
          '--f': p.f, '--w': `${p.w}px`, '--top': p.top, '--dur': `${p.dur}s`,
          '--delay': `${p.delay}s`, '--bob': `${p.bob}s`, '--x': p.x,
        }}>
          <img src={`/peces/pez${p.n}.png`} alt="" />
        </span>
      ))}
    </div>
  ));
}
