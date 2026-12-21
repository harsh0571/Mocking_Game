"use client";

import { useEffect, useRef, useState } from "react";
import { AlertTriangle, Clock } from "lucide-react";

interface CountdownBarProps {
  durationSeconds: number;
  active: boolean;
  onExpire: () => void;
  onPanicChange?: (isPanic: boolean) => void;
  onTickAudio?: (secondsLeft: number) => void;
}

const PANIC_THRESHOLD_SECONDS = 3;

export function CountdownBar({
  durationSeconds,
  active,
  onExpire,
  onPanicChange,
  onTickAudio,
}: CountdownBarProps) {
  const [remainingMs, setRemainingMs] = useState(durationSeconds * 1000);
  const expiredRef = useRef(false);
  const panicReportedRef = useRef(false);
  const lastWholeSecondRef = useRef(Math.ceil(durationSeconds));

  const onExpireRef = useRef(onExpire);
  const onPanicChangeRef = useRef(onPanicChange);
  const onTickAudioRef = useRef(onTickAudio);

  onExpireRef.current = onExpire;
  onPanicChangeRef.current = onPanicChange;
  onTickAudioRef.current = onTickAudio;

  useEffect(() => {
    setRemainingMs(durationSeconds * 1000);
    expiredRef.current = false;
    panicReportedRef.current = false;
    lastWholeSecondRef.current = Math.ceil(durationSeconds);
    onPanicChangeRef.current?.(false);

    if (!active) return;

    const totalMs = durationSeconds * 1000;
    const startTime = performance.now();
    let frameId = 0;

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const nextRemaining = Math.max(0, totalMs - elapsed);
      setRemainingMs(nextRemaining);

      const secondsLeft = nextRemaining / 1000;
      const isNowPanic = secondsLeft <= PANIC_THRESHOLD_SECONDS;

      if (isNowPanic && !panicReportedRef.current) {
        panicReportedRef.current = true;
        onPanicChangeRef.current?.(true);
      }

      const wholeSecond = Math.ceil(secondsLeft);
      if (wholeSecond < lastWholeSecondRef.current && wholeSecond > 0) {
        lastWholeSecondRef.current = wholeSecond;
        onTickAudioRef.current?.(wholeSecond);
      }

      if (nextRemaining <= 0) {
        if (!expiredRef.current) {
          expiredRef.current = true;
          onExpireRef.current();
        }
        return;
      }

      frameId = requestAnimationFrame(tick);
    };

    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
  }, [durationSeconds, active]);

  const remainingSeconds = remainingMs / 1000;
  const percent = Math.max(
    0,
    Math.min(100, (remainingMs / (durationSeconds * 1000)) * 100)
  );
  const isPanic = remainingSeconds <= PANIC_THRESHOLD_SECONDS && active;

  return (
    <div
      className={`rounded-xl border p-3.5 transition-all duration-300 ${
        isPanic
          ? "border-rose-500/80 bg-rose-950/30 shadow-[0_0_28px_rgba(244,63,94,0.28)] panic-border-pulse"
          : "border-zinc-800/90 bg-zinc-950/75"
      }`}
      role="timer"
      aria-live={isPanic ? "assertive" : "polite"}
    >
      <div className="mb-2.5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          {isPanic ? (
            <AlertTriangle className="h-4 w-4 text-rose-400 animate-pulse" />
          ) : (
            <Clock className="h-4 w-4 text-amber-400" />
          )}
          <span
            className={`font-mono text-[11px] font-semibold uppercase tracking-[0.2em] ${
              isPanic ? "text-rose-300" : "text-zinc-400"
            }`}
          >
            {isPanic ? "PANIC OVERRIDE IMMINENT" : "DECISION WINDOW"}
          </span>
        </div>

        <div className="flex items-baseline gap-1 font-mono tabular-nums">
          <span
            className={`text-lg font-bold leading-none ${
              isPanic ? "text-rose-400 animate-pulse" : "text-zinc-100"
            }`}
          >
            {remainingSeconds.toFixed(1)}
          </span>
          <span className="text-[11px] text-zinc-500">s</span>
        </div>
      </div>

      <div className="relative h-2.5 w-full overflow-hidden rounded-full bg-zinc-900 ring-1 ring-inset ring-white/5">
        <div
          className={`h-full rounded-full transition-colors duration-200 ${
            isPanic
              ? "bg-gradient-to-r from-rose-600 via-red-500 to-rose-400 shadow-[0_0_16px_rgba(244,63,94,0.85)]"
              : percent < 55
                ? "bg-gradient-to-r from-amber-600 via-amber-400 to-yellow-300"
                : "bg-gradient-to-r from-zinc-400 via-zinc-200 to-white"
          }`}
          style={{ width: `${percent}%` }}
        />
        {/* 3-second danger threshold marker */}
        <div
          className="pointer-events-none absolute top-0 bottom-0 w-px bg-rose-500/70"
          style={{
            left: `${Math.min(100, (PANIC_THRESHOLD_SECONDS / durationSeconds) * 100)}%`,
          }}
          title="3s Panic Threshold"
        />
      </div>
    </div>
  );
}
