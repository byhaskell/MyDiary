export type CompressedImage = { src: string; width: number; height: number }

function readAsDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as string)
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(blob)
  })
}

export async function compressImage(src: Blob | string, maxSide = 1200): Promise<CompressedImage> {
  const img = new Image()
  img.src = typeof src === 'string' ? src : await readAsDataUrl(src)
  await img.decode()

  const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight))
  const width = Math.round(img.naturalWidth * scale)
  const height = Math.round(img.naturalHeight * scale)
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('canvas unavailable')
  // JPEG has no alpha: paint white first so transparent PNGs don't turn black
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, width, height)
  ctx.drawImage(img, 0, 0, width, height)
  return { src: canvas.toDataURL('image/jpeg', 0.85), width, height }
}
