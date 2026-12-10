import {copyFile, mkdir} from 'node:fs/promises'
const destination = new URL('../public/preview-engine/', import.meta.url)
await mkdir(destination, {recursive: true})
for (const name of ['ffmpeg-core.js', 'ffmpeg-core.wasm']) await copyFile(new URL(`../node_modules/@ffmpeg/core/dist/esm/${name}`, import.meta.url), new URL(name, destination))
for (const name of ['index.js', 'classes.js', 'types.js', 'utils.js', 'worker.js', 'const.js', 'errors.js']) await copyFile(new URL(`../node_modules/@ffmpeg/ffmpeg/dist/esm/${name}`, import.meta.url), new URL(name, destination))
