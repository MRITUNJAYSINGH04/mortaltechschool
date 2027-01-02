/* The filters for pictures and videos. They are our own, because Instagram keeps its filters inside its app. The page shows them and the browser draws them in the same way. */
export const LOOKS = {
  none: { name: "None", css: "" },
  bright: { name: "Bright", css: "brightness(1.12) contrast(1.04) saturate(1.08)" },
  vivid: { name: "Vivid", css: "saturate(1.45) contrast(1.1)" },
  warm: { name: "Warm", css: "sepia(0.25) saturate(1.3) hue-rotate(-8deg) brightness(1.04)" },
  cool: { name: "Cool", css: "saturate(0.95) hue-rotate(12deg) brightness(1.04) contrast(1.04)" },
  soft: { name: "Soft", css: "contrast(0.88) brightness(1.08) saturate(0.92)" },
  fade: { name: "Fade", css: "contrast(0.8) brightness(1.12) saturate(0.75) sepia(0.08)" },
  film: { name: "Film", css: "sepia(0.35) contrast(1.08) saturate(1.1) brightness(0.98)" },
  drama: { name: "Drama", css: "contrast(1.35) saturate(1.1) brightness(0.94)" },
  night: { name: "Night", css: "brightness(0.85) contrast(1.25) saturate(0.8) hue-rotate(8deg)" },
  mono: { name: "Mono", css: "grayscale(1)" },
  noir: { name: "Noir", css: "grayscale(1) contrast(1.4) brightness(0.95)" },
} as const;
export type Look = keyof typeof LOOKS;
