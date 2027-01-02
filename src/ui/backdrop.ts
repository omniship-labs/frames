// The backdrop: one flat colour behind everything, that stays or moves on as you choose.
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { backdrops, clock, type Day, day, FIRST, next } from '../day.ts';
import { backdrop } from '../store.ts';

const dusk = matchMedia('(prefers-color-scheme: dark)');
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const root = document.documentElement;
/** Whether the page is dark, by the device's setting or by the page's own `data-theme`. */
const useNight = () =>
  useSyncExternalStore(
    (tell) => {
      const themes = new MutationObserver(tell);
      themes.observe(root, { attributeFilter: ['data-theme'] });
      dusk.addEventListener('change', tell);
      return () => {
        themes.disconnect();
        dusk.removeEventListener('change', tell);
      };
    },
    () => ({ dark: true, light: false })[root.dataset.theme!] ?? dusk.matches,
  );

// The shadow follows the clock. `?time=18:30` shows another hour.
const asked = /^(\d{1,2}):(\d\d)$/.exec(new URLSearchParams(location.search).get('time') || '');
export const hourNow = () => (asked ? +asked[1] + +asked[2] / 60 : clock());

export function useBackdrop(frame: string) {
  const [behind, setBehind] = useState(() => backdrops().find((o) => o.id === backdrop.get())?.id ?? 'cycle');
  const night = useNight();
  const lit = useRef(useState(() => day(hourNow(), night, behind === 'cycle' ? FIRST : behind))[0]); // what is on show, for the light in the 3D view
  const [paper, setPaper] = useState(lit.current);
  const now = useRef({
    cycled: FIRST,
    turned: -1e4,
    fade: null as { was: Day; at: number } | null,
    behind,
    night,
    frame,
  }).current;
  Object.assign(now, { behind, night, frame });

  const paint = () => {
    const t = now.fade ? Math.min(1, (performance.now() - now.fade.at) / 1200) : 1;
    const d = day(
      hourNow(),
      now.night,
      now.behind === 'cycle' ? now.cycled : now.behind,
      now.fade?.was,
      t * t * (3 - 2 * t),
    );
    root.style.setProperty('--backdrop', d.wall);
    root.style.setProperty('--backdrop-ink', d.ink);
    lit.current = d;
    setPaper((p) => (t < 1 && p.ink === d.ink ? p : d));
    if (t < 1) requestAnimationFrame(paint);
    else now.fade = null;
  };
  const settle = () => {
    if (!now.fade) paint();
  };
  const fade = () => {
    const going = now.fade;
    now.fade = { was: lit.current, at: performance.now() };
    if (!going) paint();
  };
  /** On to the next colour, at once or as a fade, and never so fast that it flashes. */
  const turn = (cut = false) => {
    const t = performance.now();
    if (now.behind !== 'cycle' || t - now.turned < (cut ? 400 : 1200)) return;
    now.turned = t;
    now.cycled = next(lit.current.wall, now.frame, now.night);
    if (cut) {
      now.fade = null;
      paint();
    } else fade();
  };
  useEffect(settle, [night]);
  useEffect(() => {
    // the shadow follows the clock, and the cycle moves on once a minute by itself
    setInterval(settle, 20000);
    setInterval(() => {
      if (!document.hidden && !calm.matches && performance.now() - now.turned > 55000) turn();
    }, 60000);
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) settle();
    });
  }, []);
  return {
    behind,
    night,
    lit,
    paper,
    turn,
    setBehind: (id: string) => {
      setBehind(id);
      backdrop.set(id);
      now.behind = id;
      now.cycled = FIRST;
      fade();
    },
  };
}
