import { useEffect, useRef } from "react";

export function Fireworks({ enabled }: { enabled: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const node = canvas.current!;
    const root = node.closest("main")!;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    if (!enabled || motion.matches) return;
    const ctx = node.getContext("2d");
    if (!ctx) return;
    const light = navigator.hardwareConcurrency <= 4 || innerWidth < 600;
    const colors = ["#ffe2a0", "#eaf6ff", "#a0d6ff", "#fff", "#668eff"];
    const bursts = [0.09, .89, .19, .78].slice(0, light ? 3 : 4).map((x,i) => ({
      x, y: [.28,.21,.12,.33][i], start: 540 + i * 360,
      sparks: Array.from({length: light ? 32 : 64}, (_,j) => {
        const a = 2 * Math.PI * j / (light ? 32 : 64);
        const speed = 65 + Math.random() * 135;
        return { vx: Math.cos(a)*speed, vy: Math.sin(a)*speed,
          color: colors[j % 13 === 0 ? 4 : (i + j % 2) % 4] };
      }),
    }));
    let frame = 0, last = 0, t = 0, done = false;
    function stop() {
      cancelAnimationFrame(frame);
      node.width = node.height = 1;
      done = true;
    }
    const draw = (now: number) => {
      if (last) t += now - last;
      last = now;
      if (t > 2800 || motion.matches) return stop();
      if (t < 540) { frame = requestAnimationFrame(draw); return; }
      const w = node.clientWidth, h = node.clientHeight;
      const dpr = Math.min(devicePixelRatio, light ? 1 : 1.5);
      if (node.width !== Math.round(w*dpr) || node.height !== Math.round(h*dpr)) {
        node.width = Math.round(w*dpr);
        node.height = Math.round(h*dpr);
        ctx.setTransform(dpr,0,0,dpr,0,0);
      }
      ctx.clearRect(0,0,w,h);
      ctx.lineCap = "round";
      for (const b of bursts) {
        const age = (t - b.start) / 1000;
        if (age < 0 || age > 1.18) continue;
        const narrow = w < 600;
        const x = narrow ? (b.y < .2 ? .68 : b.x < .5 ? .035 : .965) * w : w*b.x;
        const y = narrow ? (b.y < .2 ? 68 : h*(b.y - .14)) : h*b.y;
        const u = age - .32;
        ctx.lineWidth = light ? 1.55 : 1.9;
        if (u < 0) {
          const dy = h*.35*(u/.32)**2;
          ctx.globalAlpha = .86;
          ctx.strokeStyle = "#ffeac0";
          ctx.beginPath(); ctx.moveTo(x,y+dy); ctx.lineTo(x,y+dy+16); ctx.stroke();
          continue;
        }
        const glow = ctx.createRadialGradient(x,y,0,x,y,100);
        glow.addColorStop(0,"#ffebbb"); glow.addColorStop(1,"#c3edff00");
        ctx.globalAlpha = .34*(1-u);
        ctx.fillStyle = glow; ctx.fillRect(x-100,y-100,200,200);
        ctx.globalAlpha = Math.max(0,1-u/.86);
        const prev = Math.max(0,u-.047);
        const travel = (1-Math.exp(-1.55*u))/1.55;
        const trail = (1-Math.exp(-1.55*prev))/1.55;
        for (const s of b.sparks) {
          ctx.strokeStyle = s.color;
          ctx.beginPath();
          ctx.moveTo(x+s.vx*trail,y+s.vy*trail+85*prev*prev);
          ctx.lineTo(x+s.vx*travel,y+s.vy*travel+85*u*u);
          ctx.stroke();
        }
      }
      frame = requestAnimationFrame(draw);
    };
    function resume() {
      cancelAnimationFrame(frame);
      last = 0;
      if (!document.hidden && !done) frame = requestAnimationFrame(draw);
    }
    const observer = new MutationObserver(start);
    function start() {
      if (!root.querySelector("[data-arrived]")) return;
      observer.disconnect();
      document.addEventListener("visibilitychange", resume);
      motion.addEventListener("change", stop);
      resume();
    }
    observer.observe(root, {subtree:true, attributes:true, attributeFilter:["data-arrived"]});
    start();
    return () => {
      stop();
      observer.disconnect();
      document.removeEventListener("visibilitychange", resume);
      motion.removeEventListener("change", stop);
    };
  }, [enabled]);
  return <canvas className="fireworks" ref={canvas} aria-hidden="true" />;
}
