/**
 * Biomechanics coordinate conversion utilities.
 *
 * Provides bidirectional conversion between Konva canvas pixel coordinates and
 * normalised video-space coordinates [0, 1].
 *
 * The video is always rendered with a letterbox (fit-inside) transform:
 *   scale = Math.min(stageWidth / videoWidth, stageHeight / videoHeight)
 *   offsetX = (stageWidth  - videoWidth  * scale) / 2
 *   offsetY = (stageHeight - videoHeight * scale) / 2
 */

export interface CanvasPoint {
  cx: number;
  cy: number;
}

export interface VideoPoint {
  /** Normalised x in [0, 1] — 0 = left edge of video frame. */
  vx: number;
  /** Normalised y in [0, 1] — 0 = top edge of video frame. */
  vy: number;
}

export interface LetterboxTransform {
  scale: number;
  offsetX: number;
  offsetY: number;
}

/**
 * Computes the letterbox transform parameters for the given stage and video
 * dimensions. Re-usable so callers can derive the same transform without
 * duplicating the math.
 */
export function computeLetterbox(
  stageWidth: number,
  stageHeight: number,
  videoWidth: number,
  videoHeight: number,
): LetterboxTransform {
  if (videoWidth <= 0 || videoHeight <= 0) {
    return { scale: 1, offsetX: 0, offsetY: 0 };
  }
  const scale = Math.min(stageWidth / videoWidth, stageHeight / videoHeight);
  const offsetX = (stageWidth - videoWidth * scale) / 2;
  const offsetY = (stageHeight - videoHeight * scale) / 2;
  return { scale, offsetX, offsetY };
}

/**
 * Converts canvas pixel coordinates to normalised video-space coordinates.
 *
 * Returns values outside [0, 1] when the point is in the letterbox gutter —
 * callers should clamp or reject such values as needed.
 *
 * @param cx - X in stage/canvas pixels
 * @param cy - Y in stage/canvas pixels
 */
export function canvasToVideoSpace(
  cx: number,
  cy: number,
  stageWidth: number,
  stageHeight: number,
  videoWidth: number,
  videoHeight: number,
): VideoPoint {
  const { scale, offsetX, offsetY } = computeLetterbox(
    stageWidth,
    stageHeight,
    videoWidth,
    videoHeight,
  );
  const scaledW = videoWidth * scale;
  const scaledH = videoHeight * scale;
  return {
    vx: scaledW > 0 ? (cx - offsetX) / scaledW : 0,
    vy: scaledH > 0 ? (cy - offsetY) / scaledH : 0,
  };
}

/**
 * Converts normalised video-space coordinates to canvas pixel coordinates.
 *
 * @param vx - Normalised x in [0, 1]
 * @param vy - Normalised y in [0, 1]
 */
export function videoToCanvasSpace(
  vx: number,
  vy: number,
  stageWidth: number,
  stageHeight: number,
  videoWidth: number,
  videoHeight: number,
): CanvasPoint {
  const { scale, offsetX, offsetY } = computeLetterbox(
    stageWidth,
    stageHeight,
    videoWidth,
    videoHeight,
  );
  return {
    cx: vx * videoWidth * scale + offsetX,
    cy: vy * videoHeight * scale + offsetY,
  };
}
