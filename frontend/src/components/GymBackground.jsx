import { useEffect, useState } from 'react';

const BG_IMAGES = ['/bg/gym-1.webp', '/bg/gym-2.webp', '/bg/gym-3.webp', '/bg/gym-4.webp'];

export default function GymBackground() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const onChange = (e) => setReducedMotion(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    if (reducedMotion) return;
    const id = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % BG_IMAGES.length);
    }, 8000);
    return () => clearInterval(id);
  }, [reducedMotion]);

  const imagesToRender = reducedMotion ? [BG_IMAGES[0]] : BG_IMAGES;

  return (
    <div
      aria-hidden="true"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 0,
        overflow: 'hidden',
        background: 'var(--ink-900)',
      }}
    >
      {imagesToRender.map((src, idx) => {
        const isActive = idx === activeIndex;
        return (
          <img
            key={src}
            src={src}
            alt=""
            loading={idx === 0 ? 'eager' : 'lazy'}
            style={{
              position: 'absolute',
              inset: 0,
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              filter: 'grayscale(100%) contrast(1.1) brightness(0.45)',
              opacity: isActive ? 1 : 0,
              transform: !reducedMotion && isActive ? 'scale(1.08)' : 'scale(1)',
              transition: reducedMotion
                ? 'none'
                : 'opacity 1.5s ease-in-out, transform 20s linear',
            }}
          />
        );
      })}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background:
            'linear-gradient(180deg, rgba(11,13,10,0.58) 0%, rgba(11,13,10,0.82) 100%)',
        }}
      />
    </div>
  );
}
