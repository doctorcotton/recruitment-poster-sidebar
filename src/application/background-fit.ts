import { fitTemplateToBackground } from "../domain/geometry";
import { MAX_IMAGE_PIXELS, MAX_IMAGE_SIDE } from "../domain/limits";
import type { TemplateBundle } from "../domain/types";
import { MAX_CANVAS_PIXELS, MAX_CANVAS_SIDE } from "../domain/validation";

export interface BitmapSize {
  width: number;
  height: number;
}

/** 读取底图尺寸；浏览器里用 createImageBitmap，测试可注入假实现。 */
export type SizeReader = (blob: Blob) => Promise<BitmapSize | null>;

/** 比例差异小于千分之五视为已贴合，避免取整误差反复重排版式。 */
const RATIO_TOLERANCE = 0.005;

async function decodeSize(blob: Blob): Promise<BitmapSize | null> {
  const bitmap = await createImageBitmap(blob);
  try {
    return { width: bitmap.width, height: bitmap.height };
  } finally {
    bitmap.close();
  }
}

function withinLimits({ width, height }: BitmapSize): boolean {
  return (
    Number.isInteger(width) &&
    Number.isInteger(height) &&
    width > 0 &&
    height > 0 &&
    width <= MAX_IMAGE_SIDE &&
    height <= MAX_IMAGE_SIDE &&
    width * height <= MAX_IMAGE_PIXELS &&
    width <= MAX_CANVAS_SIDE &&
    height <= MAX_CANVAS_SIDE &&
    width * height <= MAX_CANVAS_PIXELS
  );
}

/**
 * 画布必须和底图同尺寸同比例：底图来自模板行附件或换图时，画布若仍是旧尺寸，
 * 渲染按 cover 填满会裁掉两侧，生成的图就比原图窄。
 * 读取失败或尺寸超限时保持原版式，让模板仍然可用。
 */
export async function alignBundleToBackground(
  bundle: TemplateBundle,
  readSize: SizeReader = decodeSize,
): Promise<TemplateBundle> {
  const background = bundle.assets.find((asset) => asset.id === bundle.template.backgroundId);
  if (!background?.blob?.size) return bundle;
  let size: BitmapSize | null = null;
  try {
    size = await readSize(background.blob);
  } catch {
    return bundle;
  }
  if (!size || !withinLimits(size)) return bundle;
  const { template } = bundle;
  if (
    Math.abs(size.width / template.width - 1) < RATIO_TOLERANCE &&
    Math.abs(size.height / template.height - 1) < RATIO_TOLERANCE
  )
    return bundle;
  return { ...bundle, template: fitTemplateToBackground(template, size) };
}
