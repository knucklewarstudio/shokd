import React from "react";

const LOGO_URL = "/images/shokd-logo.PNG";

// The artwork has a black field; screen blending lets its neon glow sit cleanly
// on the dark authentication surfaces without changing the original artwork.
export default function BrandLogo({ className = "", alt = "SHOKD" }) {
  return (
    <img
      src={LOGO_URL}
      alt={alt}
      className={`select-none mix-blend-screen ${className}`}
      draggable={false}
    />
  );
}
