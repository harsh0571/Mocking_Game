"use client";

import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { audioEngine } from "@/lib/audioEngine";

export type RobotExpression =
  | "smug"
  | "sarcastic"
  | "amused"
  | "squinting"
  | "disappointed"
  | "disbelief"
  | "angry"
  | "unhinged"
  | "muted";

interface NarratorRobotProps {
  patience: number;
  isSpeaking: boolean;
  muted?: boolean;
  emotion?: string | null;
  delivery?: string | null;
  timedOut?: boolean;
  audioElementRef?: RefObject<HTMLAudioElement | null>;
  size?: "sm" | "md";
}

function resolveExpression({
  emotion,
  delivery,
  patience,
  muted,
  timedOut,
}: {
  emotion?: string | null;
  delivery?: string | null;
  patience: number;
  muted: boolean;
  timedOut: boolean;
}): RobotExpression {
  if (muted) return "muted";
  if (timedOut) return "disappointed";

  const deliveryKey = (delivery ?? "").toUpperCase().trim();
  if (deliveryKey === "LOUD_FAST_RANT") return "unhinged";
  if (deliveryKey === "EXHAUSTED_SIGH") return "disappointed";
  if (deliveryKey === "MOCKING_UPBEAT") return "amused";
  if (deliveryKey === "WHISPER_THREAT") return "squinting";
  if (deliveryKey === "COLD_DEADPAN") return "sarcastic";

  const key = (emotion ?? "").toLowerCase().trim();
  switch (key) {
    case "shouting":
    case "manic":
      return "unhinged";
    case "angry":
    case "frustrated":
      return "angry";
    case "disbelief":
    case "alarmed":
    case "anxious":
    case "curious":
    case "urgent":
      return "disbelief";
    case "disappointed":
    case "defeated":
    case "sad":
      return "disappointed";
    case "sarcastic":
      return "sarcastic";
    case "amused":
    case "excited":
    case "ecstatic":
    case "friendly":
      return "amused";
    case "annoyed":
    case "clinical":
      return "squinting";
    case "smug":
    case "calm":
    case "confident":
      if (patience < 35) return "unhinged";
      return "smug";
    default:
      if (patience < 35) return "unhinged";
      if (patience < 70) return "squinting";
      return "smug";
  }
}

function getMoodPalette(expr: RobotExpression, patience: number) {
  if (expr === "muted") {
    return {
      chassis: "#D4D4D8",
      phosphor: "#64748B",
      glow: "none",
      antenna: "#71717A",
    };
  }
  if (
    expr === "angry" ||
    expr === "unhinged" ||
    patience < 35
  ) {
    return {
      chassis: "#FF5C77",
      phosphor: "#FF6B81",
      glow: "drop-shadow(0 0 3px rgba(255, 107, 129, 0.85))",
      antenna: "#FFD93D",
    };
  }
  if (
    expr === "squinting" ||
    expr === "sarcastic" ||
    expr === "disbelief" ||
    expr === "disappointed" ||
    patience < 70
  ) {
    return {
      chassis: "#FFD93D",
      phosphor: "#FFD93D",
      glow: "drop-shadow(0 0 3px rgba(255, 217, 61, 0.85))",
      antenna: "#FF5C77",
    };
  }
  return {
    chassis: "#FFD93D",
    phosphor: "#4ADE80",
    glow: "drop-shadow(0 0 3px rgba(74, 222, 128, 0.85))",
    antenna: "#4ADE80",
  };
}

/** Crisp CRT vector-line resting mouth path inside viewBox="0 0 64 42" */
function getRestingMouthPath(expr: RobotExpression): string {
  switch (expr) {
    case "smug":
      return "M 22 30 Q 33 34 43 27";
    case "sarcastic":
      return "M 22 30 L 35 30 Q 41 29 44 26";
    case "amused":
      return "M 20 27 Q 32 36 44 27";
    case "squinting":
      return "M 22 30 L 42 29.5";
    case "disappointed":
      return "M 22 32 Q 32 26 42 32";
    case "disbelief":
      return "M 26 30 Q 32 26 38 30 Q 32 34 26 30";
    case "angry":
      return "M 21 31 L 26 28 L 32 31 L 38 28 L 43 31";
    case "unhinged":
      return "M 19 29 L 25 33 L 32 26 L 39 33 L 45 29";
    case "muted":
      return "M 26 30 L 38 30";
  }
}

/** Dynamic CRT line-art mouth driven by live audio energy (0..1) */
function getTalkingMouthPath(
  expr: RobotExpression,
  level: number,
  t: number
): string {
  const amp = Math.max(0.08, Math.min(1, level));
  const spread = amp * 6.8;

  if (expr === "unhinged" || expr === "angry") {
    const wave = Math.sin(t * 28) * 1.4;
    const h = 2 + spread * 1.05;
    return `M 19 ${29.5 + wave * 0.3} L 25 ${29.5 - h} L 32 ${29.5 + h * 0.9} L 39 ${29.5 - h * 0.95} L 45 ${29.5 + wave * 0.3}`;
  }

  if (expr === "disbelief") {
    const r = 3.2 + amp * 4.5;
    const rx = 5 + amp * 3.5;
    return `M ${32 - rx} 29.5 Q 32 ${29.5 - r} ${32 + rx} 29.5 Q 32 ${29.5 + r} ${32 - rx} 29.5`;
  }

  if (expr === "disappointed") {
    return `M 22 ${30.5 - spread * 0.25} Q 32 ${30.5 - spread * 0.9} 42 ${30.5 - spread * 0.25} Q 32 ${30.5 + spread * 0.65} 22 ${30.5 - spread * 0.25}`;
  }

  // Smug / sarcastic / amused / squinting: crisp talking CRT pill/arc
  const skew = expr === "sarcastic" || expr === "smug" ? -1.2 : 0;
  const topY = 29 - spread * 0.68;
  const botY = 30.2 + spread * 0.98;
  return `M 21 ${29.5 + skew * 0.4} Q 32 ${topY} 43 ${29.5 - skew} Q 32 ${botY} 21 ${29.5 + skew * 0.4}`;
}

export function NarratorRobot({
  patience,
  isSpeaking,
  muted = false,
  emotion,
  delivery,
  timedOut = false,
  audioElementRef,
  size = "md",
}: NarratorRobotProps) {
  const expr = useMemo(
    () => resolveExpression({ emotion, delivery, patience, muted, timedOut }),
    [emotion, delivery, patience, muted, timedOut]
  );
  const palette = useMemo(
    () => getMoodPalette(expr, patience),
    [expr, patience]
  );

  const [blinking, setBlinking] = useState(false);

  const headRef = useRef<HTMLDivElement | null>(null);
  const mouthPathRef = useRef<SVGPathElement | null>(null);
  const ledRef = useRef<HTMLSpanElement | null>(null);
  const smoothLevelRef = useRef(0);

  // Subtle natural eye blinks every ~2.8–5.2s
  useEffect(() => {
    if (expr === "muted" || expr === "unhinged") {
      setBlinking(false);
      return;
    }
    let blinkTimeout: number | null = null;
    let nextBlink: number | null = null;

    const schedule = () => {
      const waitMs = 2800 + Math.random() * 2600;
      nextBlink = window.setTimeout(() => {
        setBlinking(true);
        blinkTimeout = window.setTimeout(() => {
          setBlinking(false);
          schedule();
        }, 115);
      }, waitMs);
    };

    schedule();
    return () => {
      if (blinkTimeout !== null) window.clearTimeout(blinkTimeout);
      if (nextBlink !== null) window.clearTimeout(nextBlink);
    };
  }, [expr]);

  // 60fps audio-synced mouth & head-motion loop (zero React re-renders!)
  useEffect(() => {
    let rafId = 0;
    const start = performance.now();

    const tick = (now: number) => {
      const t = (now - start) / 1000;
      let targetLevel = 0;

      if (isSpeaking && !muted) {
        const live = audioEngine.getAudioLevel(audioElementRef?.current ?? null);
        if (live !== null) {
          targetLevel = live;
        } else {
          // Natural syllable-cadence fallback for cross-origin audio or suspended AudioContext
          const cadence =
            Math.abs(Math.sin(t * 10.5)) * 0.55 +
            Math.abs(Math.sin(t * 17.2 + 1.1)) * 0.35 +
            0.12 * Math.sin(t * 3.4);
          targetLevel = Math.max(0.06, Math.min(0.95, cadence));
        }
      }

      // Smooth attack/decay for crisp talking feel
      const lerp = targetLevel > smoothLevelRef.current ? 0.42 : 0.24;
      smoothLevelRef.current += (targetLevel - smoothLevelRef.current) * lerp;
      const lvl = smoothLevelRef.current;

      // Update CRT talking mouth directly
      if (mouthPathRef.current) {
        if (isSpeaking && !muted && lvl > 0.04) {
          mouthPathRef.current.setAttribute(
            "d",
            getTalkingMouthPath(expr, lvl, t)
          );
        } else {
          mouthPathRef.current.setAttribute("d", getRestingMouthPath(expr));
        }
      }

      // Sync robot head bob, tilt, and jitter to narration & mood
      if (headRef.current) {
        let tx = 0;
        let ty = 0;
        let rot = 0;

        if (expr === "muted") {
          ty = 0.5;
          rot = -2;
        } else if (isSpeaking) {
          if (expr === "unhinged") {
            tx = Math.sin(t * 34) * (1.2 + lvl * 1.8);
            ty = -lvl * 3.2 + Math.cos(t * 26) * 0.8;
            rot = Math.sin(t * 21) * (3 + lvl * 4.5);
          } else if (expr === "angry") {
            tx = Math.sin(t * 26) * (0.6 + lvl * 1.1);
            ty = -lvl * 2.5;
            rot = Math.sin(t * 11) * (1.8 + lvl * 2.5);
          } else if (expr === "disappointed") {
            ty = 1 + lvl * 1.2;
            rot = Math.sin(t * 3.2) * 1.6 - 2;
          } else {
            ty = -lvl * 2.6 + Math.sin(t * 6.5) * 0.6;
            rot = Math.sin(t * 4.6) * (1.5 + lvl * 2.6);
          }
        } else {
          // Subtle living idle sway
          ty = Math.sin(t * 2.1) * 0.9;
          rot =
            expr === "smug" || expr === "sarcastic"
              ? Math.sin(t * 1.4) * 1.8 - 1.2
              : expr === "disappointed"
                ? 2.2
                : Math.sin(t * 1.6) * 1.2;
        }

        headRef.current.style.transform = `translate(${tx.toFixed(2)}px, ${ty.toFixed(2)}px) rotate(${rot.toFixed(2)}deg)`;
      }

      // Antenna LED pulse synced to voice level
      if (ledRef.current) {
        if (muted) {
          ledRef.current.style.opacity = "0.35";
          ledRef.current.style.transform = "scale(1)";
        } else if (isSpeaking) {
          ledRef.current.style.opacity = `${(0.65 + lvl * 0.35).toFixed(2)}`;
          ledRef.current.style.transform = `scale(${(1 + lvl * 0.35).toFixed(2)})`;
        } else {
          ledRef.current.style.opacity = `${(0.55 + 0.3 * (0.5 + 0.5 * Math.sin(t * 3))).toFixed(2)}`;
          ledRef.current.style.transform = "scale(1)";
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [audioElementRef, expr, isSpeaking, muted]);

  const isSmall = size === "sm";

  return (
    <div
      className={`relative inline-flex shrink-0 select-none items-center justify-center ${
        isSmall ? "h-8 w-11 pt-1" : "h-12 w-[62px] pt-1.5"
      }`}
      aria-hidden="true"
    >
      <div
        ref={headRef}
        className="relative flex flex-col items-center will-change-transform"
      >
        {/* Top Antenna + Live LED Tip */}
        <div className="relative flex flex-col items-center">
          <span
            ref={ledRef}
            className={`rounded-full border-[1.5px] border-[#111111] transition-colors ${
              isSmall ? "h-1.5 w-1.5" : "h-2.5 w-2.5"
            }`}
            style={{
              backgroundColor: palette.antenna,
              boxShadow:
                muted || !isSpeaking ? "none" : `0 0 6px ${palette.antenna}`,
            }}
          />
          <span
            className={`w-[2px] bg-[#111111] ${isSmall ? "h-1" : "h-1.5"}`}
          />
        </div>

        {/* Robot Head Chassis */}
        <div className="relative flex items-center">
          {/* Left Ear Knob */}
          <span
            className={`-mr-[1px] rounded-l-full border-y-[2px] border-l-[2px] border-[#111111] bg-[#FFF6E9] ${
              isSmall ? "h-2.5 w-1" : "h-4 w-1.5"
            }`}
          />

          {/* Main CRT Monitor Head */}
          <div
            className={`relative overflow-hidden border-[2.5px] border-[#111111] shadow-[2px_2px_0_#111111] transition-colors duration-300 ${
              isSmall ? "h-6 w-9 rounded-lg p-[2px]" : "h-9 w-[50px] rounded-xl p-[3px]"
            }`}
            style={{ backgroundColor: palette.chassis }}
          >
            {/* Dark Recessed CRT Screen */}
            <div className="relative h-full w-full overflow-hidden rounded-[6px] border-[1.5px] border-[#111111] bg-[#0D1117]">
              {/* Subtle CRT scanlines */}
              <div
                className="pointer-events-none absolute inset-0 opacity-25"
                style={{
                  backgroundImage:
                    "repeating-linear-gradient(to bottom, rgba(255,255,255,0.22) 0px, rgba(255,255,255,0.22) 1px, transparent 1px, transparent 3px)",
                }}
              />
              {/* Tiny diagonal glass reflection */}
              <div className="pointer-events-none absolute -top-2 -left-2 h-5 w-4 rotate-12 bg-white/10" />

              {/* Phosphor-Line Emoji Face */}
              <svg
                viewBox="0 0 64 42"
                fill="none"
                className="relative z-10 h-full w-full"
                style={{ filter: palette.glow }}
              >
                {/* Eyes + Brows Group (blinks cleanly!) */}
                <g
                  stroke={palette.phosphor}
                  strokeWidth="3.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  style={{
                    transformOrigin: "32px 15px",
                    transform: blinking ? "scaleY(0.14)" : "scaleY(1)",
                    transition: "transform 70ms ease-in-out",
                  }}
                >
                  {expr === "smug" && (
                    <>
                      <path d="M 14 14 Q 20 10 26 14" />
                      <path d="M 38 14 Q 44 10 50 14" />
                      <circle cx="20" cy="17.5" r="1.4" fill={palette.phosphor} stroke="none" />
                      <circle cx="44" cy="17.5" r="1.4" fill={palette.phosphor} stroke="none" />
                    </>
                  )}

                  {expr === "sarcastic" && (
                    <>
                      <path d="M 14 11 Q 20 7 26 11" />
                      <circle cx="20" cy="17" r="2.2" />
                      <line x1="38" y1="15" x2="50" y2="14" />
                    </>
                  )}

                  {expr === "amused" && (
                    <>
                      <path d="M 14 18 L 20 11 L 26 18" />
                      <path d="M 38 18 L 44 11 L 50 18" />
                    </>
                  )}

                  {expr === "squinting" && (
                    <>
                      <line x1="14" y1="14" x2="26" y2="15.5" />
                      <line x1="38" y1="15.5" x2="50" y2="14" />
                      <line x1="15" y1="19" x2="25" y2="19" strokeWidth="2.4" />
                      <line x1="39" y1="19" x2="49" y2="19" strokeWidth="2.4" />
                    </>
                  )}

                  {expr === "disappointed" && (
                    <>
                      <line x1="14" y1="17" x2="26" y2="12" />
                      <line x1="38" y1="12" x2="50" y2="17" />
                      <circle cx="20" cy="20" r="1.3" fill={palette.phosphor} stroke="none" />
                      <circle cx="44" cy="20" r="1.3" fill={palette.phosphor} stroke="none" />
                    </>
                  )}

                  {expr === "disbelief" && (
                    <>
                      <circle cx="20" cy="15.5" r="5.5" />
                      <circle cx="20" cy="15.5" r="1.6" fill={palette.phosphor} stroke="none" />
                      <line x1="38" y1="15.5" x2="50" y2="15.5" />
                    </>
                  )}

                  {expr === "angry" && (
                    <>
                      <line x1="13" y1="11" x2="26" y2="16" />
                      <line x1="51" y1="11" x2="38" y2="16" />
                      <circle cx="20" cy="19" r="1.7" fill={palette.phosphor} stroke="none" />
                      <circle cx="44" cy="19" r="1.7" fill={palette.phosphor} stroke="none" />
                    </>
                  )}

                  {expr === "unhinged" && (
                    <>
                      <path d="M 14 10 L 25 15 L 14 20" />
                      <circle cx="44" cy="15" r="5.2" />
                      <circle cx="44" cy="15" r="1.6" fill={palette.phosphor} stroke="none" />
                    </>
                  )}

                  {expr === "muted" && (
                    <>
                      <line x1="14" y1="16" x2="25" y2="16" />
                      <line x1="39" y1="16" x2="50" y2="16" />
                    </>
                  )}
                </g>

                {/* Talking CRT Line-Art Mouth (synced directly at 60fps!) */}
                <path
                  ref={mouthPathRef}
                  d={getRestingMouthPath(expr)}
                  stroke={palette.phosphor}
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
          </div>

          {/* Right Ear Knob */}
          <span
            className={`-ml-[1px] rounded-r-full border-y-[2px] border-r-[2px] border-[#111111] bg-[#FFF6E9] ${
              isSmall ? "h-2.5 w-1" : "h-4 w-1.5"
            }`}
          />
        </div>
      </div>
    </div>
  );
}
