export const IMAGE = { width: 8, height: 8, file: 'image.png' };
export async function loadImage(url) { return createImageBitmap(await (await fetch(url)).blob()); }
export function mount(canvas) {
  const ctx = canvas.getContext('2d'); let source;
  const render = () => { if (source) ctx.drawImage(source, 0, 0, canvas.width, canvas.height); };
  render.image = image => {
    source = document.createElement('canvas'); source.width = image.width; source.height = image.height;
    const copy = source.getContext('2d');
    if (image instanceof ImageData) copy.putImageData(image, 0, 0); else copy.drawImage(image, 0, 0);
  };
  return render;
}
