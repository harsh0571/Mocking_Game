"use client";

import { useEffect, useRef, useState } from "react";
import { AlertTriangle, Clock, Scissors } from "lucide-react";

interface CountdownBarProps {
  durationSeconds: number;
  active: boolean;
  wasShrunk?: boolean;
  isWaitingForAudio?: boolean;
  onExpire: () => void;
  onPanicChange?: (isPanic: boolean) => void;
  onFourSecondsLeft?: () => void;
  onTickAudio?: (secondsLeft: number) => void;
}

const PANIC_THRESHOLD_SECONDS = 3;
const FAKE_EDIT_THRESHOLD_SECONDS = 4;

export function CountdownBar({
  durationSeconds,
  active,
  wasShrunk = false,
  isWaitingForAudio = false,
  onExpire,
  onPanicChange,
  onFourSecondsLeft,
  onTickAudio,
}: CountdownBarProps) {
  const [remainingMs, setRemainingMs] = useState(durationSeconds * 1000);
  const expiredRef = useRef(false);
  const panicReportedRef = useRef(false);
  const fourSecReportedRef = useRef(false);
  const lastWholeSecondRef = useRef(Math.ceil(durationSeconds));

  const onExpireRef = useRef(onExpire);
  const onPanicChangeRef = useRef(onPanicChange);
  const onFourSecondsLeftRef = useRef(onFourSecondsLeft);
  const onTickAudioRef = useRef(onTickAudio);

  onExpireRef.current = onExpire;
  onPanicChangeRef.current = onPanicChange;
  onFourSecondsLeftRef.current = onFourSecondsLeft;
  onTickAudioRef.current = onTickAudio;

  useEffect(() => {
    setRemainingMs(durationSeconds * 1000);
    expiredRef.current = false;
    panicReportedRef.current = false;
    fourSecReportedRef.current = false;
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

      if (secondsLeft <= FAKE_EDIT_THRESHOLD_SECONDS && !fourSecReportedRef.current) {
        fourSecReportedRef.current = true;
        onFourSecondsLeftRef.current?.();
      }

      if (secondsLeft <= PANIC_THRESHOLD_SECONDS && !panicReportedRef.current) {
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
  const showThreeSecMarker = durationSeconds > PANIC_THRESHOLD_SECONDS;

  return (
    <div
      className={`nb-card-sm rounded-2xl px-4 py-2.5 transition-colors duration-200 sm:py-3 ${
        isPanic
          ? "panic-border-pulse bg-[#FF5C77]"
          : wasShrunk
            ? "bg-[#FFE5B4]"
            : isWaitingForAudio
              ? "bg-[#E0F2FE]"
              : "bg-[#FFF6E9]"
      }`}
      role="timer"
      aria-live={isPanic ? "assertive" : "polite"}
    >
      <div className="mb-2 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span
            className={`flex h-6 w-6 items-center justify-center rounded-full border-[2px] border-[#111111] transition-transform ${
              isPanic
                ? "scale-110 bg-white animate-bounce"
                : wasShrunk
                  ? "bg-[#FFA62B]"
                  : isWaitingForAudio
                    ? "bg-[#7CC4FF]"
                    : "bg-[#FFD93D]"
            }`}
          >
            {isPanic ? (
              <AlertTriangle className="h-3.5 w-3.5 text-[#111111]" strokeWidth={2.5} />
            ) : wasShrunk ? (
              <Scissors className="h-3.5 w-3.5 text-[#111111]" strokeWidth={2.5} />
            ) : (
              <Clock className="h-3.5 w-3.5 text-[#111111]" strokeWidth={2.5} />
            )}
          </span>
          <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#111111]">
            {isWaitingForAudio
              ? "READING OPTIONS · CLICK TO INTERRUPT"
              : isPanic
                ? "PANIC OVERRIDE IMMINENT"
                : wasShrunk
                  ? "SABOTAGED · 4s CUT"
                  : "DECISION WINDOW"}
          </span>
        </div>

        <div className="nb-pill flex items-baseline gap-0.5 rounded-full bg-white px-3 py-0.5 font-mono tabular-nums text-[#111111]">
          <span
            className={`text-base font-extrabold leading-none sm:text-lg ${
              isPanic ? "text-[#BE123C] animate-pulse" : ""
            }`}
          >
            {remainingSeconds.toFixed(1)}
          </span>
          <span className="text-[11px] font-bold text-[#525252]">s</span>
        </div>
      </div>

      <div className="relative h-4 w-full overflow-hidden rounded-full border-[2.5px] border-[#111111] bg-white">
        <div
          className={`nb-stripes h-full rounded-full transition-colors duration-200 ${
            isWaitingForAudio
              ? "bg-[#7CC4FF]"
              : isPanic
                ? "bg-[#111111]"
                : percent < 55
                  ? "bg-[#FFD93D]"
                  : "bg-[#4ADE80]"
          }`}
          style={{ width: `${percent}%` }}
        />
        {showThreeSecMarker && (
          <div
            className="pointer-events-none absolute top-0 bottom-0 w-[3px] bg-[#111111]"
            style={{
              left: `${Math.min(100, (PANIC_THRESHOLD_SECONDS / durationSeconds) * 100)}%`,
            }}
            title="3.0s Panic Threshold"
          />
        )}
      </div>
    </div>
  );
}
