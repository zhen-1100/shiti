import { Bird, Cat, Flower2, Leaf, MountainSnow, UserRound } from 'lucide-vue-next'

export const avatarIcons = [UserRound, Leaf, Cat, Bird, Flower2, MountainSnow]
const MAX_FILE_BYTES = 15 * 1024 * 1024
const SIDE = 192

export function loadAvatarFile(file: File): Promise<string> {
  if (!['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(file.type))
    return Promise.reject(Error('请选择 JPG、PNG、WebP 或 GIF 图片。'))
  if (file.size >= MAX_FILE_BYTES)
    return Promise.reject(Error('图片大小需小于 15 MB，请换一张更小的图片。'))
  const url = URL.createObjectURL(file)
  return new Promise<string>((resolve, reject) => {
    const image = new Image()
    image.onload = () => {
      URL.revokeObjectURL(url)
      try {
        const canvas = document.createElement('canvas')
        canvas.width = canvas.height = SIDE
        const ctx = canvas.getContext('2d')!
        ctx.fillStyle = '#e8f4ef'
        ctx.fillRect(0, 0, SIDE, SIDE)
        const side = Math.min(image.naturalWidth, image.naturalHeight)
        const sx = (image.naturalWidth - side) / 2
        const sy = (image.naturalHeight - side) / 2
        ctx.drawImage(image, sx, sy, side, side, 0, 0, SIDE, SIDE)
        let result = canvas.toDataURL('image/jpeg', 0.85)
        if (result.length > 190_000) result = canvas.toDataURL('image/jpeg', 0.7)
        if (result.length > 200_000) throw Error('图片处理结果过大，请换一张更简单的图片。')
        resolve(result)
      } catch (e) {
        reject(e)
      }
    }
    image.onerror = () => {
      URL.revokeObjectURL(url)
      reject(Error('图片无法读取，请换一张图片。'))
    }
    image.src = url
  })
}
