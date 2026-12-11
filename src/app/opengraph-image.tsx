import { createSocialPreviewImage } from "./social-preview";

export const alt = "ResumeMuseAI — Smart CV Crafter. Zero Cost";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return createSocialPreviewImage();
}
