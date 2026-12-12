import { defineField, defineType } from "sanity";
import MusicEditorInput from "../../components/MusicEditorInput";
import {FullAudioInput, FullVideoInput, PreviewAudioInput, PreviewVideoInput} from "../../components/RecordingMediaInput";

export default defineType({
  name: "recording",
  title: "Recordings",
  type: "document",
  components: {input: MusicEditorInput},

  fields: [
    defineField({
      name: "title",
      title: "Recording Title",
      description: "Example: Grave or Toccata and Fugue",
      type: "string",
      validation: (Rule) => Rule.required(),
    }),

    defineField({
      name: "artist",
      title: "Artist",
      description: "The performer or recording artist.",
      type: "string",
      initialValue: "Katie Lansdale",
      validation: (Rule) => Rule.required(),
    }),

    defineField({
      name: "performer",
      title: "Previous performer field",
      type: "string",
      hidden: true,
      deprecated: {reason: "Retained for older recordings; use Artist."},
    }),

    defineField({
      name: "recordingYear",
      title: "Recording year",
      description: "The year this performance was recorded, if known.",
      type: "number",
    }),

    defineField({
      name: "yearReleased",
      title: "Year Released",
      description:
        "The year this recording was released. If this recording is part of an album, use the album's release year.",
      type: "number",
    }),

    defineField({
      name: "coverArt",
      title: "Cover Art",
      type: "image",
      options: {
        hotspot: true,
      },
    }),

    defineField({
      name: "work",
      title: "Work",
      description: "The musical work being performed.",
      type: "reference",
      to: [{ type: "work" }],
      validation: (Rule) => Rule.required(),
    }),

    defineField({
      name: "movementNumber",
      title: "Movement Number",
      description:
        "Leave blank if this recording is the entire work.",
      type: "number",
    }),

    defineField({
      name: "duration",
      title: "Duration",
      description: "Example: 3:57",
      type: "string",
    }),

    defineField({
      name: "mediaType",
      title: "Media Type",
      description: "Inferred automatically from the uploaded media file.",
      type: "string",
      hidden: true,
      options: {
        list: [
          { title: "Audio", value: "audio" },
          { title: "Video", value: "video" },
        ],
        layout: "radio",
      },
      initialValue: "audio",
      validation: (Rule) => Rule.required(),
    }),

    defineField({
      name: "fullAudio",
      title: "Full audio",
      type: "string",
      hidden: ({ parent }) => parent?.mediaType !== "audio",
      components: {input: FullAudioInput},
    }),

    defineField({
      name: "previewAudio",
      title: "Preview audio",
      type: "string",
      hidden: ({ parent }) => parent?.mediaType !== "audio",
      components: {input: PreviewAudioInput},
    }),

    defineField({
      name: "fullVideo",
      title: "Full video",
      type: "string",
      hidden: ({ parent }) => parent?.mediaType !== "video",
      components: {input: FullVideoInput},
    }),

    defineField({
      name: "previewPoster",
      title: "Preview poster image",
      description: "Optional image shown before a video preview starts. Use a full image URL or a local path beginning with /images/.",
      type: "string",
      hidden: ({ parent }) => parent?.mediaType !== "video",
      validation: (Rule) => Rule.custom((value) => !value || value.startsWith("/images/") || /^https?:\/\//.test(value) || "Use a full URL or a local path beginning with /images/."),
    }),

    defineField({
      name: "previewVideo",
      title: "Preview video",
      type: "string",
      hidden: ({ parent }) => parent?.mediaType !== "video",
      components: {input: PreviewVideoInput},
    }),
  ],

  preview: {
    select: {
      title: "title",
      artist: "artist",
      yearReleased: "yearReleased",
      work: "work.title",
      media: "coverArt",
    },
    prepare({ title, artist, yearReleased, work, media }) {
      const details = [
        artist,
        yearReleased,
        work,
      ]
        .filter(Boolean)
        .join(" — ");

      return {
        title,
        subtitle: details,
        media,
      };
    },
  },
});
