import assert from "node:assert/strict";
import test from "node:test";
import { alignBundleToBackground } from "../src/application/background-fit";
import { DEFAULT_TEMPLATE } from "../src/domain/defaults";
import type { TemplateBundle } from "../src/domain/types";

function bundle(): TemplateBundle {
  return {
    template: structuredClone(DEFAULT_TEMPLATE),
    assets: [
      {
        id: DEFAULT_TEMPLATE.backgroundId,
        name: "底图.png",
        mimeType: "image/png",
        blob: new Blob([new Uint8Array([1])], { type: "image/png" }),
      },
    ],
  };
}

const reader = (width: number, height: number) => async () => ({ width, height });

test("底图与画布同尺寸时不改版式", async () => {
  const source = bundle();
  const result = await alignBundleToBackground(
    source,
    reader(DEFAULT_TEMPLATE.width, DEFAULT_TEMPLATE.height),
  );
  assert.equal(result, source);
});

test("底图尺寸不同时画布跟随底图，文字框按比例映射", async () => {
  const source = bundle();
  const first = source.template.boxes[0];
  // 底图换成 4:5 竖图，画布比例与示例版式完全不同。
  const result = await alignBundleToBackground(source, reader(1080, 1350));
  assert.equal(result.template.width, 1080);
  assert.equal(result.template.height, 1350);
  const box = result.template.boxes[0];
  // 量化到 0.1px，比例允许量化误差。
  assert.ok(Math.abs(box.x / 1080 - first.x / DEFAULT_TEMPLATE.width) < 1e-3);
  assert.ok(Math.abs(box.width / 1080 - first.width / DEFAULT_TEMPLATE.width) < 1e-3);
  assert.equal(source.template.width, DEFAULT_TEMPLATE.width);
});

test("所有文字框仍然落在画布内", async () => {
  const result = await alignBundleToBackground(bundle(), reader(1080, 1350));
  for (const box of result.template.boxes) {
    assert.ok(box.x + box.width <= 1080);
    assert.ok(box.y + box.height <= 1350);
  }
});

test("读取尺寸失败时保留原版式", async () => {
  const source = bundle();
  const failing = async () => {
    throw new Error("decode failed");
  };
  assert.equal(await alignBundleToBackground(source, failing), source);
  assert.equal(await alignBundleToBackground(source, async () => null), source);
});

test("底图尺寸超出画布上限时保留原版式", async () => {
  const source = bundle();
  assert.equal(await alignBundleToBackground(source, reader(20_000, 20_000)), source);
});
