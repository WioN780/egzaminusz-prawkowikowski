"use client";

import { useEffect, useRef } from "react";

export default function QuestionMedia({
  mediaUrl,
  mediaType,
  allowReplay = true,
  className = "mt-3 w-full rounded-xl max-h-[360px] object-contain bg-black/5",
}: {
  mediaUrl: string | null | undefined;
  mediaType: string | null | undefined;
  allowReplay?: boolean;
  className?: string;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (!allowReplay && videoRef.current) {
      // In timed exam mode: reset and play once
      videoRef.current.currentTime = 0;
      videoRef.current.play().catch(() => {});
    }
  }, [mediaUrl, allowReplay]);

  if (!mediaUrl) return null;

  if (mediaType === "video" || mediaUrl.endsWith(".mp4") || mediaUrl.endsWith(".wmv")) {
    return (
      <div className="relative overflow-hidden rounded-xl bg-slate-950">
        <video
          ref={videoRef}
          key={mediaUrl}
          src={mediaUrl}
          autoPlay
          muted
          playsInline
          controls={allowReplay}
          controlsList={!allowReplay ? "nodownload nofullscreen noremoteplayback" : undefined}
          disablePictureInPicture={!allowReplay}
          onEnded={(e) => {
            if (!allowReplay) {
              // Ensure video stops at end in exam mode
              e.currentTarget.pause();
            }
          }}
          className={`w-full max-h-[380px] object-contain ${className}`}
        />
        {!allowReplay && (
          <div
            className="absolute inset-0 z-10 select-none bg-transparent"
            title="Odtwarzanie filmu w trakcie egzaminu"
            onClick={(e) => e.preventDefault()}
          />
        )}
      </div>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={mediaUrl}
      alt="Ilustracja do pytania"
      className={`max-h-[380px] w-full object-contain ${className}`}
    />
  );
}
