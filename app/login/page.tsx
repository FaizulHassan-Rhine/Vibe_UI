"use client";

import { FormEvent, PointerEvent, useEffect, useRef, useState } from "react";
import styles from "./login.module.css";

const COLORS = [
  { id: "amber", glow: "#ffc14d", rgb: "255, 186, 72", btn: "#ffb020", ink: "#1a1204" },
  { id: "mint", glow: "#5dffb0", rgb: "90, 255, 176", btn: "#2ee59a", ink: "#042014" },
  { id: "cyan", glow: "#5ad7ff", rgb: "80, 200, 255", btn: "#3ec4ff", ink: "#04141c" },
  { id: "rose", glow: "#ff5aa8", rgb: "255, 80, 160", btn: "#ff4d8d", ink: "#1c0410" },
] as const;

type Pt = [number, number];

const BASE: Pt = [156, 508];
const ELBOW: Pt = [86, 312];
const HEAD: Pt = [214, 188];
const SHADE_TILT = 34;

function shadePoint(lx: number, ly: number, tilt = SHADE_TILT): Pt {
  const rad = (tilt * Math.PI) / 180;
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  return [HEAD[0] + lx * c - ly * s, HEAD[1] + lx * s + ly * c];
}

function offsetLine(a: Pt, b: Pt, d: number): [Pt, Pt] {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len = Math.hypot(dx, dy);
  const nx = (-dy / len) * d;
  const ny = (dx / len) * d;
  return [
    [a[0] + nx, a[1] + ny],
    [b[0] + nx, b[1] + ny],
  ];
}

function springPath(a: Pt, b: Pt, coils: number, amp: number) {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len = Math.hypot(dx, dy);
  const nx = -dy / len;
  const ny = dx / len;
  let d = `M${a[0]} ${a[1]}`;
  const steps = coils * 2;
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const s = i === steps ? 0 : i % 2 ? amp : -amp;
    d += ` L${a[0] + dx * t + nx * s} ${a[1] + dy * t + ny * s}`;
  }
  return d;
}

function lerp(a: Pt, b: Pt, t: number): Pt {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
}

function Arm({ a, b }: { a: Pt; b: Pt }) {
  const gap = 13;
  const [l1, l2] = offsetLine(a, b, -gap);
  const [r1, r2] = offsetLine(a, b, gap);
  const s1 = lerp(a, b, 0.14);
  const s2 = lerp(a, b, 0.86);
  const [h1, h2] = offsetLine(a, b, -gap + 1.6);
  return (
    <g strokeLinecap="round">
      <line x1={l1[0]} y1={l1[1]} x2={l2[0]} y2={l2[1]} stroke="#12141a" strokeWidth="5.5" />
      <line x1={r1[0]} y1={r1[1]} x2={r2[0]} y2={r2[1]} stroke="#12141a" strokeWidth="5.5" />
      <line x1={h1[0]} y1={h1[1]} x2={h2[0]} y2={h2[1]} stroke="#4a5060" strokeWidth="1.1" opacity="0.85" />
      <path d={springPath(s1, s2, 16, 5.2)} fill="none" stroke="#2a2e38" strokeWidth="2.4" strokeLinejoin="round" />
      <path d={springPath(s1, s2, 16, 5.2)} fill="none" stroke="#8b919e" strokeWidth="0.7" strokeLinejoin="round" />
    </g>
  );
}

function Joint({ at, r = 15 }: { at: Pt; r?: number }) {
  return (
    <g>
      <circle cx={at[0]} cy={at[1]} r={r} fill="url(#lampJoint)" stroke="#000" strokeWidth="1" />
      <circle cx={at[0]} cy={at[1]} r={r * 0.36} fill="#30343e" stroke="#0a0b0e" strokeWidth="1" />
      <circle cx={at[0] - r * 0.12} cy={at[1] - r * 0.12} r={r * 0.12} fill="#7a808e" />
    </g>
  );
}

export default function LoginPage() {
  const [on, setOn] = useState(false);
  const [color, setColor] = useState(0);
  const [pull, setPull] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [tab, setTab] = useState<"in" | "up">("in");
  const [sent, setSent] = useState(false);
  const [beam, setBeam] = useState<{ poly: string; from: Pt; to: Pt } | null>(null);
  const startY = useRef(0);
  const pulled = useRef(0);
  const draggingRef = useRef(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef<HTMLElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const mouthTopRef = useRef<SVGCircleElement>(null);
  const mouthBotRef = useRef<SVGCircleElement>(null);
  const beamPts = useRef<Pt[]>([]);
  const tone = COLORS[color];

  useEffect(() => {
    const scene = sceneRef.current;
    const card = cardRef.current;
    const top = mouthTopRef.current;
    const bot = mouthBotRef.current;
    if (!scene || !card || !top || !bot) return;
    const measure = () => {
      const s = scene.getBoundingClientRect();
      const center = (el: Element): Pt => {
        const r = el.getBoundingClientRect();
        return [r.left + r.width / 2 - s.left, r.top + r.height / 2 - s.top];
      };
      const m1 = center(top);
      const m2 = center(bot);
      const c = card.getBoundingClientRect();
      const cl = c.left - s.left;
      const ct = c.top - s.top;
      const cr = cl + c.width;
      const cb = ct + c.height;
      const pts: Pt[] = [m1, [cr + 36, ct - 18], [cr + 36, cb + 18], m2];
      beamPts.current = pts;
      setBeam({
        poly: pts.map((p) => p.join(",")).join(" "),
        from: [(m1[0] + m2[0]) / 2, (m1[1] + m2[1]) / 2],
        to: [cl + c.width * 0.42, ct + c.height / 2],
      });
    };
    measure();
    const later = window.setTimeout(measure, 700);
    const ro = new ResizeObserver(measure);
    ro.observe(scene);
    ro.observe(card);
    return () => {
      window.clearTimeout(later);
      ro.disconnect();
    };
  }, [on]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const dots = Array.from({ length: 140 }, () => ({
      x: Math.random(),
      y: Math.random(),
      r: Math.random() * 1.2 + 0.25,
      v: Math.random() * 0.00016 + 0.00004,
      drift: Math.random() * Math.PI * 2,
    }));
    let raf = 0;
    let dpr = 1;
    const fit = () => {
      dpr = Math.min(devicePixelRatio || 1, 2);
      canvas.width = canvas.clientWidth * dpr;
      canvas.height = canvas.clientHeight * dpr;
    };
    fit();
    addEventListener("resize", fit);
    const draw = (t: number) => {
      const w = canvas.width;
      const h = canvas.height;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, w, h);
      ctx.scale(dpr, dpr);
      const pts = beamPts.current;
      const cone = new Path2D();
      if (pts.length) {
        cone.moveTo(pts[0][0], pts[0][1]);
        for (const p of pts.slice(1)) cone.lineTo(p[0], p[1]);
        cone.closePath();
      }
      const cw = w / dpr;
      const ch = h / dpr;
      for (const d of dots) {
        d.y -= d.v;
        if (d.y < 0) d.y = 1;
        const px = d.x * cw + Math.sin(t * 0.0004 + d.drift) * 6;
        const py = d.y * ch;
        const lit = on && pts.length > 0 && ctx.isPointInPath(cone, px * dpr, py * dpr);
        ctx.fillStyle = lit ? `rgba(${tone.rgb},0.95)` : "rgba(255,255,255,0.22)";
        ctx.beginPath();
        ctx.arc(px, py, d.r * (lit ? 1.7 : 1), 0, Math.PI * 2);
        ctx.fill();
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(raf);
      removeEventListener("resize", fit);
    };
  }, [on, tone.rgb]);

  const onPointerDown = (e: PointerEvent<HTMLButtonElement>) => {
    draggingRef.current = true;
    setDragging(true);
    startY.current = e.clientY;
    pulled.current = 0;
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: PointerEvent<HTMLButtonElement>) => {
    if (!draggingRef.current) return;
    const next = Math.max(0, Math.min(96, e.clientY - startY.current));
    pulled.current = next;
    setPull(next);
  };
  const onPointerUp = () => {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    setDragging(false);
    if (pulled.current > 42) {
      if (!on) setOn(true);
      else setColor((c) => (c + 1) % COLORS.length);
    }
    setPull(0);
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!on) return;
    setSent(true);
  };

  const lip = shadePoint(160, 72);
  const cordTop = lip[1];
  const cordY = cordTop + 58 + pull * 0.7;

  return (
    <div className={styles.page}>
      <main
        ref={sceneRef}
        className={`${styles.scene} ${on ? styles.on : ""}`}
        style={{ ["--glow" as string]: tone.glow, ["--beam" as string]: tone.rgb, ["--btn" as string]: tone.btn, ["--ink" as string]: tone.ink }}
      >
        {beam && (
          <svg className={styles.beam} aria-hidden>
            <defs>
              <linearGradient id="beamFade" gradientUnits="userSpaceOnUse" x1={beam.from[0]} y1={beam.from[1]} x2={beam.to[0]} y2={beam.to[1]}>
                <stop offset="0%" stopColor="#fff" stopOpacity="0.95" />
                <stop offset="12%" stopColor={tone.glow} stopOpacity="0.72" />
                <stop offset="55%" stopColor={tone.glow} stopOpacity="0.34" />
                <stop offset="100%" stopColor={tone.glow} stopOpacity="0.2" />
              </linearGradient>
              <filter id="beamSoft" x="-20%" y="-20%" width="140%" height="140%">
                <feGaussianBlur stdDeviation="6" />
              </filter>
            </defs>
            <polygon points={beam.poly} fill="url(#beamFade)" filter="url(#beamSoft)" />
          </svg>
        )}
        <canvas ref={canvasRef} className={styles.dust} aria-hidden />

        <div className={styles.lamp}>
          <svg viewBox="0 0 460 600" className={styles.lampSvg} aria-hidden>
            <defs>
              <radialGradient id="lampBase" cx="44%" cy="30%" r="80%">
                <stop offset="0%" stopColor="#3a3e4a" />
                <stop offset="55%" stopColor="#14161c" />
                <stop offset="100%" stopColor="#050609" />
              </radialGradient>
              <radialGradient id="lampJoint" cx="35%" cy="30%" r="80%">
                <stop offset="0%" stopColor="#3e424e" />
                <stop offset="60%" stopColor="#14161c" />
                <stop offset="100%" stopColor="#050609" />
              </radialGradient>
              <linearGradient id="lampShadeBody" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#6e7484" />
                <stop offset="22%" stopColor="#4a5060" />
                <stop offset="64%" stopColor="#2c313c" />
                <stop offset="100%" stopColor="#22262f" />
              </linearGradient>
              <radialGradient id="lampInnerOff" cx="40%" cy="45%" r="70%">
                <stop offset="0%" stopColor="#c8cad2" />
                <stop offset="60%" stopColor="#6e717b" />
                <stop offset="100%" stopColor="#2a2c33" />
              </radialGradient>
              <radialGradient id="lampInnerOn" cx="40%" cy="45%" r="75%">
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="35%" stopColor={tone.glow} />
                <stop offset="100%" stopColor={tone.btn} stopOpacity="0.7" />
              </radialGradient>
              <radialGradient id="lampBulb" cx="38%" cy="34%" r="70%">
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="55%" stopColor="#e4e5ea" />
                <stop offset="100%" stopColor="#8f929c" />
              </radialGradient>
              <clipPath id="lampMouthClip">
                <ellipse cx="160" cy="0" rx="14" ry="60" />
              </clipPath>
            </defs>

            <path d="M206 540 C260 556 300 548 350 556 S420 566 452 560" fill="none" stroke="#0a0b0f" strokeWidth="4" strokeLinecap="round" />

            <ellipse cx="150" cy="566" rx="112" ry="14" fill="#000" opacity="0.5" />
            <path d="M58 540 C58 524 102 514 150 514 C198 514 242 524 242 540 L242 550 C242 566 198 574 150 574 C102 574 58 566 58 550Z" fill="#07080b" />
            <ellipse cx="150" cy="540" rx="92" ry="22" fill="url(#lampBase)" />
            <ellipse cx="134" cy="532" rx="42" ry="7" fill="#5a5f6c" opacity="0.28" />
            {on && <ellipse cx="150" cy="540" rx="92" ry="22" fill={tone.glow} opacity="0.08" />}

            <rect x="138" y="500" width="24" height="34" rx="6" fill="#0c0d11" />
            <rect x="141" y="503" width="5" height="26" rx="2" fill="#3a3e4a" opacity="0.6" />

            <path d="M244 128 C214 70 150 88 158 150 C164 196 120 240 104 296" fill="none" stroke="#0a0b0f" strokeWidth="3.2" strokeLinecap="round" />
            <path d="M104 316 C86 380 118 440 142 500" fill="none" stroke="#0a0b0f" strokeWidth="3.2" strokeLinecap="round" />

            <Arm a={BASE} b={ELBOW} />
            <Arm a={ELBOW} b={HEAD} />
            <Joint at={BASE} r={13} />
            <Joint at={ELBOW} r={17} />
            <Joint at={HEAD} r={12} />

            <g transform={`translate(${HEAD[0]} ${HEAD[1]}) rotate(${SHADE_TILT + pull * 0.04})`}>
              <rect x="-6" y="-8" width="28" height="16" rx="3" fill="#0c0d11" />
              <rect x="2" y="-5" width="12" height="3" rx="1.5" fill="#8b909c" opacity="0.75" />
              <path
                d="M18 -16 C48 -18 78 -36 112 -58 C132 -70 150 -76 162 -70 L162 70 C150 76 132 70 112 58 C78 36 48 18 18 16 Z"
                fill="url(#lampShadeBody)"
              />
              <path d="M28 -14 C58 -18 90 -40 122 -60" fill="none" stroke="#8d93a0" strokeWidth="2" strokeLinecap="round" opacity="0.55" />
              <ellipse cx="160" cy="0" rx="18" ry="68" fill="#1c2028" />
              <ellipse cx="160" cy="0" rx="14" ry="62" fill={on ? "url(#lampInnerOn)" : "url(#lampInnerOff)"} />
              <circle className={styles.bulb} cx="152" cy="0" r="12" fill={on ? "#fff" : "url(#lampBulb)"} />
              {!on && <path d="M145 1c2-3.5 3 3.5 5 0s3 3.5 5 0" fill="none" stroke="#b9924a" strokeWidth="1.1" strokeLinecap="round" />}
              <ellipse cx="160" cy="0" rx="18" ry="68" fill="none" stroke="#5c6372" strokeWidth="2.2" />
              <circle ref={mouthTopRef} cx="162" cy="-60" r="1" fill="none" />
              <circle ref={mouthBotRef} cx="162" cy="60" r="1" fill="none" />
            </g>

            <line x1={lip[0]} y1={cordTop} x2={lip[0]} y2={cordY} stroke="#d5d8e0" strokeWidth="1.6" strokeLinecap="butt" />
            <g transform={`translate(${lip[0]} ${cordY + 4})`}>
              <rect x="-4.5" y="-4" width="9" height="16" rx="4" fill="#d7d9e0" />
              <rect x="-2.6" y="-2" width="2" height="11" rx="1" fill="#fff" opacity="0.7" />
            </g>
          </svg>
          <button
            type="button"
            className={`${styles.cord} ${dragging ? styles.cordDrag : ""}`}
            style={{ left: `${(lip[0] / 460) * 100}%`, top: `${(cordTop / 600) * 100}%`, height: 66 + pull }}
            aria-label={on ? "Pull again to change the light color" : "Pull the string to turn on the lamp"}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
          />
          {!on && pull < 8 && (
            <p className={styles.hint} style={{ left: `${(lip[0] / 460) * 100 + 6}%`, top: `${((cordY + 8) / 600) * 100}%` }}>
              Pull string to turn on
            </p>
          )}
        </div>

        <div className={styles.swatches} role="group" aria-label="Light color">
          {COLORS.map((c, i) => (
            <button
              key={c.id}
              type="button"
              className={i === color ? styles.swatchOn : ""}
              style={{ background: c.glow }}
              aria-label={`${c.id} light`}
              aria-pressed={i === color}
              onClick={() => setColor(i)}
            />
          ))}
        </div>

        <div ref={cardRef} className={styles.card} aria-hidden={!on}>
          <h1>Welcome</h1>
          <p className={styles.sub}>Sign in to continue to your account</p>
          <div className={styles.tabs} role="tablist">
            <button type="button" role="tab" aria-selected={tab === "in"} className={tab === "in" ? styles.tabOn : ""} onClick={() => setTab("in")}>
              Sign in
            </button>
            <button type="button" role="tab" aria-selected={tab === "up"} className={tab === "up" ? styles.tabOn : ""} onClick={() => setTab("up")}>
              Sign up
            </button>
          </div>
          <form onSubmit={submit}>
            <label>
              Username or Email
              <input type="email" name="email" autoComplete="username" placeholder="Enter username or email" required disabled={!on} />
            </label>
            <label>
              Password
              <input type="password" name="password" autoComplete={tab === "up" ? "new-password" : "current-password"} placeholder="Enter password" required minLength={6} disabled={!on} />
            </label>
            <div className={styles.row}>
              <label className={styles.check}>
                <input type="checkbox" name="remember" /> Remember me
              </label>
              <button type="button" className={styles.forgot}>Forgot?</button>
            </div>
            <button type="submit" className={styles.submit} disabled={!on}>
              {sent ? "You're in" : tab === "in" ? "Sign in" : "Create account"}
              <span aria-hidden> →</span>
            </button>
          </form>
          <p className={styles.or}>or continue with</p>
          <div className={styles.social}>
            <button type="button" aria-label="Continue with Google">G</button>
            <button type="button" aria-label="Continue with Apple">
              <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden>
                <path fill="currentColor" d="M12.3 8.4c0-1.7 1.4-2.5 1.5-2.6-0.8-1.2-2.1-1.3-2.5-1.4-1.1-.1-2.1.6-2.6.6s-1.4-.6-2.3-.6c-1.2 0-2.3.7-2.9 1.7-1.2 2.2-.3 5.4.9 7.2.6.9 1.3 1.8 2.2 1.8.9 0 1.2-.6 2.3-.6s1.4.6 2.3.6 1.5-.9 2.1-1.7c.7-1 1-1.9 1-2 .0 0-1.9-.7-1.9-2.9zM10.6 3.6c.5-.6.8-1.4.7-2.2-.7 0-1.5.5-2 .1-.5.5-.9 1.4-.8 2.2.8.1 1.6-.4 2.1-1z" />
              </svg>
            </button>
            <button type="button" aria-label="Continue with GitHub">
              <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden>
                <path fill="currentColor" d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82A7.7 7.7 0 0 1 8 4.5c.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8z" />
              </svg>
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}
