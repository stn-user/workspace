export function createSyntheticFaceImage() {
  const width = 320;
  const height = 320;
  const data = new Uint8ClampedArray(width * height * 4);

  function pixel(x, y, color) {
    if (x < 0 || y < 0 || x >= width || y >= height) return;
    const index = (y * width + x) * 4;
    data[index] = color[0];
    data[index + 1] = color[1];
    data[index + 2] = color[2];
    data[index + 3] = 255;
  }

  function ellipse(cx, cy, rx, ry, color, shade) {
    for (let y = Math.max(0, Math.floor(cy - ry)); y <= Math.min(height - 1, Math.ceil(cy + ry)); y += 1) {
      for (let x = Math.max(0, Math.floor(cx - rx)); x <= Math.min(width - 1, Math.ceil(cx + rx)); x += 1) {
        const nx = (x - cx) / rx;
        const ny = (y - cy) / ry;
        const distance = nx * nx + ny * ny;
        if (distance <= 1) {
          const adjustment = shade ? shade(nx, ny, distance) : 0;
          pixel(x, y, color.map(value => Math.max(0, Math.min(255, Math.round(value + adjustment)))));
        }
      }
    }
  }

  function line(x1, y1, x2, y2, radius, color) {
    const steps = Math.ceil(Math.hypot(x2 - x1, y2 - y1) * 2);
    for (let step = 0; step <= steps; step += 1) {
      const ratio = steps ? step / steps : 0;
      ellipse(x1 + (x2 - x1) * ratio, y1 + (y2 - y1) * ratio, radius, radius, color);
    }
  }

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const noise = ((x * 19 + y * 31 + x * y * 7) % 9) - 4;
      pixel(x, y, [190 + noise, 205 + noise, 215 + noise]);
    }
  }

  ellipse(160, 273, 98, 79, [48, 73, 101]);
  ellipse(160, 174, 48, 85, [197, 144, 117]);
  ellipse(160, 112, 99, 101, [67, 43, 31]);
  ellipse(160, 150, 84, 111, [222, 171, 141], (nx, ny) => -10 * Math.abs(nx) - 4 * Math.max(0, ny));
  ellipse(77, 157, 17, 29, [203, 146, 119]);
  ellipse(243, 157, 17, 29, [203, 146, 119]);
  ellipse(160, 73, 88, 52, [66, 42, 30]);
  ellipse(126, 139, 20, 10, [247, 239, 222]);
  ellipse(194, 139, 20, 10, [247, 239, 222]);
  ellipse(127, 139, 6, 8, [91, 67, 54]);
  ellipse(193, 139, 6, 8, [91, 67, 54]);
  ellipse(127, 139, 3, 5, [24, 23, 23]);
  ellipse(193, 139, 3, 5, [24, 23, 23]);
  line(105, 121, 145, 117, 5, [78, 51, 40]);
  line(175, 117, 215, 121, 5, [78, 51, 40]);
  line(160, 145, 154, 176, 3, [185, 128, 104]);
  ellipse(151, 179, 9, 4, [185, 128, 104]);
  ellipse(160, 204, 27, 8, [139, 66, 66]);
  line(136, 203, 184, 203, 2, [100, 51, 53]);

  return { width, height, data };
}

export function duplicateSyntheticImageHorizontally(image) {
  const rowLength = image.width * 4;
  const data = new Uint8ClampedArray(rowLength * image.height * 2);
  for (let y = 0; y < image.height; y += 1) {
    const row = image.data.subarray(y * rowLength, (y + 1) * rowLength);
    data.set(row, y * rowLength * 2);
    data.set(row, y * rowLength * 2 + rowLength);
  }
  return { width: image.width * 2, height: image.height, data };
}
