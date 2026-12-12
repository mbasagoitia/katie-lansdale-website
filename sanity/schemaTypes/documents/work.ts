import { defineField, defineType } from "sanity";
import MusicEditorInput from "../../components/MusicEditorInput";
import ComposerSelectInput from "../../components/ComposerSelectInput";
import WorkMovementsInput, {WorkMovementItem} from "../../components/WorkMovementsInput";

export default defineType({
  name: "work",
  title: "Works",
  type: "document",
  components: {input: MusicEditorInput},
  

  fields: [
    defineField({
      name: "title",
      title: "Title",
      description: "The name of the work (e.g. Sonata No. 2 in A Minor).",
      type: "string",
      validation: (Rule) => Rule.required(),
    }),

    defineField({
      name: "subtitle",
      title: "Subtitle",
      description: "Optional subtitle or nickname.",
      type: "string",
    }),

    defineField({
      name: "catalogNumber",
      title: "Catalog Number",
      description: "Examples: BWV 1003, Op. 27 No. 2, K. 525",
      type: "string",
    }),

    defineField({
      name: "composer",
      title: "Composer",
      type: "reference",
      to: [{ type: "composer" }],
      components: {input: ComposerSelectInput},
      validation: (Rule) => Rule.required(),
    }),

    defineField({
      name: "arrangedBy",
      title: "Arranged By",
      description: "Optional arranger credit, displayed alongside the work when it is for sale.",
      type: "string",
    }),

    defineField({
      name: "yearComposed",
      title: "Year Composed",
      type: "number",
    }),

    defineField({
      name: "instrumentation",
      title: "Instrumentation",
      description: "Example: Solo Violin",
      type: "string",
    }),

    defineField({
      name: "movements",
      title: "Movements",
      description: "Add each movement in performance order.",
      type: "array",
      components: {input: WorkMovementsInput},
      of: [
        {
          type: "object",
          components: {item: WorkMovementItem},
          fields: [
            defineField({
              name: "number",
              title: "Movement Number",
              type: "number",
            }),
            defineField({
              name: "title",
              title: "Movement Title",
              type: "string",
            }),
          ],
          preview: {
            select: {
              title: "title",
              number: "number",
            },
            prepare({ title, number }) {
              return {
                title: `${number}. ${title}`,
              };
            },
          },
        },
      ],
    }),
  ],

preview: {
  select: {
    title: "title",
    composer: "composer.name",
  },
  prepare({ title, composer }) {
    return {
      title,
      subtitle: composer,
    };
  },
},
});
