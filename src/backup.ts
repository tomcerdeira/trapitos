/** Gives the picture to `use` when it is loaded. If the CDN fails, it gives the copy on our server. An <img> needs none of this: see `cdn` in vite.config.mjs. */
export function withBackup(url: string, use: (url: string) => void): void {
  const image = new Image()
  image.onload = () => use(url)
  image.onerror = () => use(`/assets/${url.split('/').pop()}`)
  image.src = url
}
