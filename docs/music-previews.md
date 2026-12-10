# Creating a music preview

In Music Store, upload a full audio or video recording and choose **Generate 30-second preview** for each movement. Keep Studio open while the preview is created and uploaded. The first use downloads the processing engine in the background; no software installation or separate service is needed. Browser generation supports files up to 250 MB. If generation fails or a file exceeds that limit, choose **Upload custom preview** instead. For an existing saved recording, open its preview field and choose **Generate preview from original file**; select the original recording on your computer.

The local script below remains an alternative for large files or batch work.

The preview generator runs on a computer; it does not need to be hosted. It uses FFmpeg to make a separate audio MP3 or video MP4, up to 30 seconds long, with a short fade at each end. The original file stays unchanged. Install FFmpeg first (on a Mac with Homebrew: `brew install ffmpeg`).

From the project folder, run:

```sh
npm run generate:previews -- --input "/path/to/your recording.mp4" --output-dir ./tmp/previews
```

Replace the path with the audio or video file. The preview is saved in `tmp/previews`; if a file of that name already exists, choose a different output folder or rename it first. In Studio, upload the full recording, then select **Upload custom preview** and choose the generated preview. For a saved recording, edit it in Manage music and upload the preview in its media field. The preview must then be uploaded and published before website visitors can play it.

For multiple files, the generator also supports a JSON manifest and different start times; run `npm run generate:previews -- --help`. The older `migration/scripts/publish-generated-previews.mjs` was written for a specific one-time migration and must not be used as a general uploader: it also edits existing music records.
