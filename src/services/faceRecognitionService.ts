/**
 * Local Front-Camera Face Recognition Service
 * Extracts multi-sample normalized luminance + Sobel gradient descriptors strictly on-device.
 * Uses a fast multi-shift & multi-scale local search so natural head movement & lighting changes
 * still verify seamlessly while rejecting unlit/uniform frames or non-matching faces.
 */

const STORAGE_KEY_FACE_TEMPLATE = 'aj_moneypro_face_template_v1';

export interface FaceVectorSample {
  intensityVec: number[]; // 256-dim normalized 16x16 crop
  gradientVec: number[];  // 256-dim normalized 16x16 Sobel magnitude
}

export interface FaceTemplate {
  version: 1 | 2;
  intensityVec: number[]; // 256-dim averaged template
  gradientVec: number[];  // 256-dim averaged Sobel template
  samples?: FaceVectorSample[];
  createdAt: number;
}

export interface FaceDescriptor {
  intensityVec: number[];
  gradientVec: number[];
  livenessScore: number;
  meanLuma: number;
  stdLuma: number;
  detectedFaceBox: boolean;
}

export interface FaceFrameData {
  patchLuma: Float32Array; // 72x72 grayscale luminance patch around face/oval
  patchSize: number;
  centerDescriptor: FaceDescriptor;
}

export interface FaceMatchResult {
  matched: boolean;
  strongMatch: boolean;
  similarity: number;
  gradientSimilarity: number;
  combinedScore: number;
  reason?: string;
}

interface DetectedFace {
  boundingBox: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
}

interface FaceDetectorInstance {
  detect(source: HTMLVideoElement | HTMLCanvasElement): Promise<DetectedFace[]>;
}

declare global {
  interface Window {
    FaceDetector?: new (options?: { fastMode?: boolean; maxDetectedFaces?: number }) => FaceDetectorInstance;
  }
}

let sharedFaceDetector: FaceDetectorInstance | null = null;
function getFaceDetector(): FaceDetectorInstance | null {
  if (typeof window === 'undefined' || !window.FaceDetector) return null;
  if (!sharedFaceDetector) {
    try {
      sharedFaceDetector = new window.FaceDetector({ fastMode: true, maxDetectedFaces: 1 });
    } catch {
      return null;
    }
  }
  return sharedFaceDetector;
}

function normalizeZeroMeanUnit(values: number[]): number[] {
  const n = values.length;
  if (n === 0) return [];
  let sum = 0;
  for (let i = 0; i < n; i++) sum += values[i];
  const mean = sum / n;

  const centered = new Array<number>(n);
  let sqSum = 0;
  for (let i = 0; i < n; i++) {
    const v = values[i] - mean;
    centered[i] = v;
    sqSum += v * v;
  }
  const norm = Math.sqrt(sqSum);
  if (norm < 1e-6) return centered.map(() => 0);
  return centered.map((v) => v / norm);
}

function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length === 0 || a.length !== b.length) return 0;
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  const denom = Math.sqrt(na) * Math.sqrt(nb);
  return denom > 1e-6 ? dot / denom : 0;
}

/**
 * Sample an 18x18 window from a 72x72 grayscale patch with bilinear interpolation
 * and compute inner 16x16 intensity + Sobel edge magnitude vectors.
 */
function computeDescriptorFromPatch(
  patchLuma: Float32Array,
  patchSize: number,
  offsetX: number,
  offsetY: number,
  scale: number,
  detectedFaceBox: boolean
): FaceDescriptor {
  const gridW = 18;
  const gridH = 18;
  const baseSpan = patchSize * 0.78 * scale;
  const halfSpan = baseSpan / 2;
  const cx = patchSize / 2 + offsetX;
  const cy = patchSize / 2 + offsetY;
  const startX = cx - halfSpan;
  const startY = cy - halfSpan;

  const luma = new Float32Array(gridW * gridH);
  for (let gy = 0; gy < gridH; gy++) {
    const py = Math.max(0, Math.min(patchSize - 1.001, startY + (gy / (gridH - 1)) * baseSpan));
    const y0 = Math.floor(py);
    const y1 = Math.min(patchSize - 1, y0 + 1);
    const fy = py - y0;
    for (let gx = 0; gx < gridW; gx++) {
      const px = Math.max(0, Math.min(patchSize - 1.001, startX + (gx / (gridW - 1)) * baseSpan));
      const x0 = Math.floor(px);
      const x1 = Math.min(patchSize - 1, x0 + 1);
      const fx = px - x0;

      const v00 = patchLuma[y0 * patchSize + x0];
      const v10 = patchLuma[y0 * patchSize + x1];
      const v01 = patchLuma[y1 * patchSize + x0];
      const v11 = patchLuma[y1 * patchSize + x1];

      const top = v00 + (v10 - v00) * fx;
      const bot = v01 + (v11 - v01) * fx;
      luma[gy * gridW + gx] = top + (bot - top) * fy;
    }
  }

  const innerLuma: number[] = [];
  const innerGrad: number[] = [];

  for (let y = 1; y < gridH - 1; y++) {
    for (let x = 1; x < gridW - 1; x++) {
      const tl = luma[(y - 1) * gridW + (x - 1)];
      const tc = luma[(y - 1) * gridW + x];
      const tr = luma[(y - 1) * gridW + (x + 1)];
      const ml = luma[y * gridW + (x - 1)];
      const mc = luma[y * gridW + x];
      const mr = luma[y * gridW + (x + 1)];
      const bl = luma[(y + 1) * gridW + (x - 1)];
      const bc = luma[(y + 1) * gridW + x];
      const br = luma[(y + 1) * gridW + (x + 1)];

      const gx = -tl + tr - 2 * ml + 2 * mr - bl + br;
      const gy = -tl - 2 * tc - tr + bl + 2 * bc + br;
      const mag = Math.sqrt(gx * gx + gy * gy);

      innerLuma.push(mc);
      innerGrad.push(mag);
    }
  }

  let sum = 0;
  for (let i = 0; i < innerLuma.length; i++) sum += innerLuma[i];
  const meanLuma = sum / innerLuma.length;

  let varianceSum = 0;
  for (let i = 0; i < innerLuma.length; i++) {
    const diff = innerLuma[i] - meanLuma;
    varianceSum += diff * diff;
  }
  const stdLuma = Math.sqrt(varianceSum / innerLuma.length);

  let gradMean = 0;
  for (let i = 0; i < innerGrad.length; i++) gradMean += innerGrad[i];
  gradMean /= innerGrad.length;

  const livenessScore = Math.min(1, (stdLuma / 22) * 0.6 + (gradMean / 40) * 0.4);

  return {
    intensityVec: normalizeZeroMeanUnit(innerLuma),
    gradientVec: normalizeZeroMeanUnit(innerGrad),
    livenessScore,
    meanLuma,
    stdLuma,
    detectedFaceBox,
  };
}

export class FaceRecognitionService {
  static isCameraSupported(): boolean {
    return (
      typeof navigator !== 'undefined' &&
      Boolean(navigator.mediaDevices && typeof navigator.mediaDevices.getUserMedia === 'function')
    );
  }

  static hasEnrolledTemplate(): boolean {
    return this.getStoredTemplate() !== null;
  }

  static getStoredTemplate(): FaceTemplate | null {
    if (typeof localStorage === 'undefined') return null;
    try {
      const raw = localStorage.getItem(STORAGE_KEY_FACE_TEMPLATE);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as FaceTemplate;
      if (
        Array.isArray(parsed.intensityVec) &&
        parsed.intensityVec.length === 256 &&
        Array.isArray(parsed.gradientVec) &&
        parsed.gradientVec.length === 256
      ) {
        return parsed;
      }
      return null;
    } catch {
      return null;
    }
  }

  static saveTemplate(samples: FaceDescriptor[]): FaceTemplate {
    const dim = 256;
    const avgIntensity = new Array<number>(dim).fill(0);
    const avgGradient = new Array<number>(dim).fill(0);

    for (const s of samples) {
      for (let i = 0; i < dim; i++) {
        avgIntensity[i] += s.intensityVec[i];
        avgGradient[i] += s.gradientVec[i];
      }
    }

    const template: FaceTemplate = {
      version: 2,
      intensityVec: normalizeZeroMeanUnit(avgIntensity),
      gradientVec: normalizeZeroMeanUnit(avgGradient),
      samples: samples.slice(0, 6).map((s) => ({
        intensityVec: s.intensityVec,
        gradientVec: s.gradientVec,
      })),
      createdAt: Date.now(),
    };

    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STORAGE_KEY_FACE_TEMPLATE, JSON.stringify(template));
    }
    return template;
  }

  static clearTemplate(): void {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(STORAGE_KEY_FACE_TEMPLATE);
    }
  }

  /**
   * Extract a 72x72 grayscale face patch and center descriptor from the video stream.
   */
  static async extractFrameData(
    video: HTMLVideoElement,
    workCanvas: HTMLCanvasElement
  ): Promise<FaceFrameData | null> {
    const vw = video.videoWidth;
    const vh = video.videoHeight;
    if (!vw || !vh) return null;

    // Padded central oval region (allows +-10% shift & scale tolerance during verification)
    const minSide = Math.min(vw, vh);
    let sx = (vw - minSide * 0.72) / 2;
    let sy = (vh - minSide * 0.80) / 2;
    let sw = minSide * 0.72;
    let sh = minSide * 0.80;
    let detectedFaceBox = false;

    const detector = getFaceDetector();
    if (detector) {
      try {
        const faces = await detector.detect(video);
        if (faces && faces.length > 0) {
          const box = faces[0].boundingBox;
          if (box.width > 40 && box.height > 40) {
            const padX = box.width * 0.14;
            const padY = box.height * 0.14;
            sx = Math.max(0, box.x - padX);
            sy = Math.max(0, box.y - padY);
            sw = Math.min(vw - sx, box.width + padX * 2);
            sh = Math.min(vh - sy, box.height + padY * 2);
            detectedFaceBox = true;
          }
        }
      } catch {
        // Optional native FaceDetector fallback
      }
    }

    const patchSize = 72;
    workCanvas.width = patchSize;
    workCanvas.height = patchSize;
    const ctx = workCanvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;

    ctx.drawImage(video, sx, sy, sw, sh, 0, 0, patchSize, patchSize);
    const imgData = ctx.getImageData(0, 0, patchSize, patchSize).data;

    const patchLuma = new Float32Array(patchSize * patchSize);
    for (let i = 0; i < patchSize * patchSize; i++) {
      const p = i * 4;
      patchLuma[i] = 0.299 * imgData[p] + 0.587 * imgData[p + 1] + 0.114 * imgData[p + 2];
    }

    const centerDescriptor = computeDescriptorFromPatch(
      patchLuma,
      patchSize,
      0,
      0,
      1.0,
      detectedFaceBox
    );

    return {
      patchLuma,
      patchSize,
      centerDescriptor,
    };
  }

  /**
   * Compare the live camera patch across small head-position shifts & scales
   * against both the averaged template and enrolled multi-frame samples.
   */
  static compareFrameWithTemplate(
    frameData: FaceFrameData,
    template: FaceTemplate
  ): FaceMatchResult {
    const { centerDescriptor, patchLuma, patchSize } = frameData;

    if (centerDescriptor.meanLuma < 18) {
      return {
        matched: false,
        strongMatch: false,
        similarity: 0,
        gradientSimilarity: 0,
        combinedScore: 0,
        reason: 'Too dark — move to a brighter spot',
      };
    }

    if (centerDescriptor.stdLuma < 8.5) {
      return {
        matched: false,
        strongMatch: false,
        similarity: 0,
        gradientSimilarity: 0,
        combinedScore: 0,
        reason: 'Center your face clearly inside the oval',
      };
    }

    const references: FaceVectorSample[] = [
      { intensityVec: template.intensityVec, gradientVec: template.gradientVec },
      ...(template.samples || []),
    ];

    // Candidate offsets handle natural head tilt/shift & camera distance differences
    const candidates: Array<[number, number, number]> = [
      [0, 0, 1.0],
      [-5, 0, 1.0],
      [5, 0, 1.0],
      [0, -5, 1.0],
      [0, 5, 1.0],
      [-4, -4, 1.0],
      [4, -4, 1.0],
      [-4, 4, 1.0],
      [4, 4, 1.0],
      [0, 0, 0.90],
      [0, 0, 1.10],
    ];

    let bestSim = -1;
    let bestGrad = -1;
    let bestCombined = -1;

    for (let c = 0; c < candidates.length; c++) {
      const [ox, oy, scale] = candidates[c];
      const desc =
        ox === 0 && oy === 0 && scale === 1.0
          ? centerDescriptor
          : computeDescriptorFromPatch(
              patchLuma,
              patchSize,
              ox,
              oy,
              scale,
              centerDescriptor.detectedFaceBox
            );

      for (let r = 0; r < references.length; r++) {
        const ref = references[r];
        const sim = cosineSimilarity(desc.intensityVec, ref.intensityVec);
        const gradSim = cosineSimilarity(desc.gradientVec, ref.gradientVec);
        const combined = sim * 0.58 + gradSim * 0.42;

        if (combined > bestCombined) {
          bestCombined = combined;
          bestSim = sim;
          bestGrad = gradSim;
        }
      }

      // Fast-path exit on crisp high-confidence match
      if (bestCombined >= 0.80) break;
    }

    const matched = (bestSim >= 0.72 && bestGrad >= 0.40) || bestCombined >= 0.69;
    const strongMatch = bestCombined >= 0.76 || (bestSim >= 0.80 && bestGrad >= 0.46);

    return {
      matched,
      strongMatch,
      similarity: Math.max(0, bestSim),
      gradientSimilarity: Math.max(0, bestGrad),
      combinedScore: Math.max(0, bestCombined),
      reason: matched ? undefined : 'Look straight at the camera inside the oval',
    };
  }
}
