import { useEffect, useRef } from "react";

export default function HeroVideo({ src }) {
  const ref = useRef(null);

  useEffect(() => {
    const video = ref.current;
    // Browsers only autoplay muted video, so set this before calling play().
    video.muted = true;
    video.play().catch((error) => {
      console.warn("Hero video could not play:", error.name, error.message);
    });
  }, [src]);

  return (
    <video
      ref={ref}
      className="absolute inset-0 w-full h-full object-cover"
      src={src}
      autoPlay
      muted
      loop
      playsInline
      preload="auto"
      aria-hidden="true"
      onError={(e) => console.warn("Hero video error code:", e.currentTarget.error?.code)}
    />
  );
}