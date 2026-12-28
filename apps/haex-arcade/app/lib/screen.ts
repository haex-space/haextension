/** How the picture of a game lies in the page (FR-010), and where the extension runs (FR-030). */

export interface Shape {
  /** Width to height of the picture as it is shown, after turning. */
  aspect: number;
  /** Quarter turns counter-clockwise the core's picture needs. */
  rotation: number;
}

/** Size and turn of the canvas so that the shown picture fills the box as far as it can. */
export function fitPicture(box: { width: number; height: number }, { aspect, rotation }: Shape) {
  const ratio = aspect > 0 ? aspect : 4 / 3;
  const width = Math.floor(Math.min(box.width, box.height * ratio));
  const height = Math.floor(width / ratio);
  const sideways = rotation % 2 === 1;
  return {
    width: sideways ? height : width,
    height: sideways ? width : height,
    turn: rotation ? -90 * rotation : 0,
  };
}

export const isPhone = (platform: string | undefined) => platform === "android" || platform === "ios";
