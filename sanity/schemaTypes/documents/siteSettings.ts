import {CogIcon} from "@sanity/icons";
import {defineField, defineType} from "sanity";

export default defineType({
  name: "siteSettings",
  title: "Site Settings",
  type: "document",
  icon: CogIcon,
  initialValue: {
    title: "Global Settings",
    siteTitle: "Katie Lansdale",
    tagline: "Violinist",
    copyright: "© 2026 Katie Lansdale. All rights reserved.",
    seoTitle: "Katie Lansdale | Violinist",
    seoDescription: "Discover violinist Katie Lansdale’s performances, recordings, teaching, and work with the Lions Gate Trio.",
  },

  fields: [
    defineField({
      name: "title",
      title: "Document Title",
      type: "string",
      initialValue: "Global Settings",
      readOnly: true,
      hidden: true,
    }),
    defineField({
      name: "siteTitle",
      title: "Site Title",
      type: "string",
      validation: (Rule) => Rule.required(),
    }),

    defineField({
      name: "tagline",
      title: "Tagline",
      type: "string",
    }),

    defineField({
      name: "favicon",
      title: "Favicon",
      description: "The small icon shown in browser tabs and bookmarks. Upload a simple square image for the clearest result.",
      type: "image",
    }),

    defineField({
      name: "backgroundImage",
      title: "Website Background Image",
      type: "image",
      hidden: true,
      deprecated: {reason: "This background is no longer used."},
      options: {hotspot: true},
      fields: [defineField({name: "alt", title: "Alternative text", type: "string"})],
    }),

    defineField({
      name: "rockArtStrip",
      title: "Rock Art Strip",
      description: "The image shown in the narrow decorative strip across the site.",
      type: "image",
      options: {hotspot: true},
    }),

    defineField({
      name: "backgroundColor",
      title: "Site Background Color",
      type: "string",
      hidden: true,
      deprecated: {reason: "The site uses a fixed color scheme."},
    }),

    defineField({
      name: "colorScheme",
      title: "Site Color Scheme",
      type: "object",
      hidden: true,
      deprecated: {reason: "The site uses a fixed color scheme."},
      fields: ["background", "text", "navigation", "footer", "footerText"].map((name) => defineField({name, title: name, type: "string", validation: (Rule) => Rule.regex(/^#[0-9a-f]{6}$/i, {name: "hex color"})})),
    }),

    defineField({
      name: "copyright",
      title: "Copyright Text",
      type: "string",
    }),

    defineField({
      name: "seoTitle",
      title: "SEO Title",
      description: "The sitewide title shown in search results and browser tabs. It should name Katie and identify her work as a violinist.",
      type: "string",
    }),

    defineField({
      name: "seoDescription",
      title: "SEO Description",
      description: "The sitewide search-engine summary. Unlike a page Excerpt, this is written to encourage a searcher to visit the website.",
      type: "text",
      rows: 3,
    }),
  ],

  preview: {
    prepare() {
      return {
        title: "Site Settings",
      };
    },
  },
});
