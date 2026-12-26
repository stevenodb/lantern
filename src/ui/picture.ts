import { type Picture, pictureUrl } from "../roles";
import { create } from "./dom";

const missing = new Set<Picture>();

export const isMissing = (picture: Picture) => missing.has(picture);

/** Shows a picture in this image. The game also works without its pictures, so say what to do when it isn't there. */
export function loadPicture(image: HTMLImageElement, picture: Picture, onMissing: () => void) {
  image.onerror = () => {
    missing.add(picture);
    onMissing();
  };
  image.src = pictureUrl(picture);
}

export function createPictureBesideName(picture: Picture): HTMLImageElement {
  const image = create("img");
  image.alt = "";
  loadPicture(image, picture, () => image.remove());
  return image;
}
