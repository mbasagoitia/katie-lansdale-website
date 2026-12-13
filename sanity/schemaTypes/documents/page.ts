import {DocumentIcon} from "@sanity/icons";
import {defineArrayMember, defineField, defineType} from "sanity";
import {getSitePageById} from "../../sitePages";
import SelectedReviewsInput from "../../components/SelectedReviewsInput";
import ExpirationDateTimeInput from "../../components/ExpirationDateTimeInput";
import BiographySectionsInput from "../../components/BiographySectionsInput";
import {externalUrl} from "../../../lib/external-url";
import QrCodeModeInput from "../../components/QrCodeModeInput";
import MusicStoreNotice from "../../components/MusicStoreNotice";
import FeaturedReviewInput from "../../components/FeaturedReviewInput";
import TrioCalendarNotice from "../../components/TrioCalendarNotice";
import {listingExpiry} from "../../lib/listingExpiry";
import EventArchiveInput from "../../components/EventArchiveInput";
import EventArrayItem from "../../components/EventArrayItem";

const isNotLionsGateTrioPage = (documentId?: string) => documentId !== "page-lions-gate-trio";
const isNotAboutPage = (documentId?: string) => documentId !== "page-about";
const hasPrimaryImage = (documentId?: string) => documentId === "page-about" || documentId === "page-lions-gate-trio";
const isNotHomePage = (documentId?: string) => documentId !== "page-home";
const isWatchListenPage = (documentId?: string) => documentId === "page-watch-listen";
const isProjectsPage = (documentId?: string) => documentId === "page-projects-and-affiliations";
const isDonationsPage = (documentId?: string) => documentId === "page-donations";
const isPublicationsPage = (documentId?: string) => documentId === "page-publications";
const isPhotosPressKitPage = (documentId?: string) => documentId === "page-photos-press-kit";
const isNewsEventsPage = (documentId?: string) => documentId === "page-news-and-events";
const supportsExcerpt = (documentId?: string) => ["page-contact", "page-donations", "page-lions-gate-trio", "page-photos-press-kit"].includes(documentId || "");
function listingSubtitle(date?: string, endDate?: string, expirationMode?: "expire" | "never", expirationAt?: string) {
  const defaultDate = endDate || date
  if (!defaultDate) return ""
  const expires = listingExpiry({expirationMode, expirationAt}, defaultDate)
  return `${date || ""}${expires < new Date() ? " · Expired — edit expiration to revive" : ""}`
}

export default defineType({
  name: "page",
  title: "Pages",
  type: "document",
  icon: DocumentIcon,
  initialValue: ({documentId}) => {
    const pageId = documentId?.replace(/^drafts\./, "")
    return {
      title: getSitePageById(pageId)?.title || "Untitled page",
      ...(pageId === "page-home" ? {
        excerpt: "Official website of internationally acclaimed violinist Katie Lansdale—soloist, chamber musician, educator, and artistic leader.",
      } : {}),
    }
  },

  fields: [
    defineField({
      name: "musicStoreGuide",
      title: "Music Store",
      type: "string",
      hidden: ({document}) => !isWatchListenPage(document?._id?.replace(/^drafts\./, "")),
      components: {input: MusicStoreNotice},
    }),
    defineField({name: "trioCalendarGuide", title: "Upcoming performances", type: "string", hidden: ({document}) => isNotLionsGateTrioPage(document?._id?.replace(/^drafts\./, "")), components: {input: TrioCalendarNotice}}),
    defineField({
      name: "trioEvents",
      title: "Upcoming performances added here",
      description: "Add, edit, or remove performances you manage on this page. Publish the page to apply changes. Events from the Lions Gate Trio calendar are managed on its website. Past events remain available for one year.",
      type: "array",
      components: {input: EventArchiveInput},
      hidden: ({document}) => isNotLionsGateTrioPage(document?._id?.replace(/^drafts\./, "")),
      of: [defineArrayMember({
        type: "object",
        components: {item: EventArrayItem},
        fields: [
          defineField({name: "archivedAt", type: "datetime", hidden: true}),
          defineField({name: "date", title: "Date", type: "date", options: {dateFormat: "MMMM D, YYYY"}, validation: (Rule) => Rule.required()}),
          defineField({name: "expirationMode", title: "Expiration", type: "string", initialValue: "expire", options: {layout: "radio", list: [{title: "Expire", value: "expire"}, {title: "Do not expire", value: "never"}]}, description: "By default this event expires at 10pm Eastern on its date."}),
          defineField({name: "expirationAt", title: "Expiration date and time", type: "datetime", hidden: ({parent}) => parent?.expirationMode === "never", components: {input: ExpirationDateTimeInput}}),
          defineField({name: "title", title: "Performance Title", type: "string", validation: (Rule) => Rule.required()}),
          defineField({name: "venue", title: "Venue", type: "string"}),
          defineField({name: "location", title: "Location", type: "string"}),
          defineField({name: "description", title: "Description", type: "text", rows: 4}),
          defineField({name: "image", title: "Image", type: "image", options: {hotspot: true}, fields: [defineField({name: "alt", title: "Alternative text", type: "string"})]}),
          defineField({name: "imagePosition", title: "Image focal point", description: "Optional image position for the card crop. Enter one of: • left top • center top • right top • left center • center • right center • left bottom • center bottom • right bottom", type: "string"}),
          defineField({name: "url", title: "Event URL", type: "string", validation: (Rule) => Rule.custom((value) => !value || !!externalUrl(value) || "Enter a valid website address, such as google.com.")}),
        ],
        preview: {select: {title: "title", date: "date", expirationMode: "expirationMode", expirationAt: "expirationAt"}, prepare({title, date, expirationMode, expirationAt}) { return {title, subtitle: listingSubtitle(date, undefined, expirationMode, expirationAt)} }},
      })],
    }),

    defineField({
      name: "title",
      title: "Title",
      description: "Used for the page's navigation label and visible page heading where applicable.",
      type: "string",
      validation: (Rule) => Rule.required(),
    }),

    defineField({
      name: "slug",
      title: "Legacy URL Slug",
      type: "slug",
      options: {
        source: "title",
      },
      description: "Website pages use their fixed route. This is kept only for older page documents.",
      hidden: ({value}) => value === undefined,
      readOnly: true,
      deprecated: {reason: "Website pages use fixed routes configured in the Studio."},
    }),

    defineField({
      name: "heroImage",
      title: "Primary image",
      description: "Upload the portrait for About or the hero image for Lions Gate Trio. Replace it by uploading another image, or use the Remove control to return to the default image.",
      type: "image",
      options: {
        hotspot: true,
      },
      fields: [defineField({name: "alt", title: "Alternative text", type: "string"})],
      hidden: ({document}) => !hasPrimaryImage(document?._id?.replace(/^drafts\./, "")),
    }),

    defineField({
      name: "heroImagePosition",
      title: "Image focal point",
      description: "Optional image position for the image crop. Enter one of: • left top • center top • right top • left center • center • right center • left bottom • center bottom • right bottom",
      type: "string",
      hidden: ({document}) => isNotLionsGateTrioPage(document?._id?.replace(/^drafts\./, "")),
    }),

    defineField({
      name: "aboutTagline",
      title: "Tagline",
      description: "Tagline shown before the first biography paragraph",
      type: "text",
      rows: 2,
      hidden: ({document}) => isNotAboutPage(document?._id?.replace(/^drafts\./, "")),
    }),

    defineField({
      name: "excerpt",
      title: "Short public-facing summary",
      description: "A short summary used in select page layouts. It is separate from the SEO description.",
      type: "text",
      rows: 3,
      hidden: ({document}) => !supportsExcerpt(document?._id?.replace(/^drafts\./, "")),
    }),

    defineField({
      name: "aboutIntroduction",
      title: "About Introduction",
      description: "The opening biography paragraph shown beside the portrait",
      type: "array",
      hidden: ({document}) => isNotAboutPage(document?._id?.replace(/^drafts\./, "")),
      of: [defineArrayMember({
        type: "block",
        styles: [{title: "Normal", value: "normal"}],
      })],
    }),

    defineField({
      name: "aboutBiographySections",
      title: "Biography sections",
      description: "Edit each heading and paragraph directly below. Add, remove, or use the arrows to reorder sections; use a blank line between paragraphs.",
      type: "array",
      hidden: ({document}) => isNotAboutPage(document?._id?.replace(/^drafts\./, "")),
      components: {input: BiographySectionsInput},
      of: [defineArrayMember({
        type: "object",
        fields: [
          defineField({name: "heading", title: "Paragraph heading", type: "string", validation: (Rule) => Rule.required()}),
          defineField({name: "content", title: "Paragraph content", description: "Use a blank line between paragraphs.", type: "text", rows: 8, validation: (Rule) => Rule.required()}),
        ],
        preview: {select: {title: "heading", subtitle: "content"}},
      })],
    }),

    defineField({
      name: "content",
      title: "Legacy content",
      type: "array",
      hidden: true,
      deprecated: {reason: "Use Biography sections on the About page instead."},
      of: [defineArrayMember({type: "block"})],
    }),

    defineField({
      name: "projectCards",
      title: "Projects & Affiliations",
      description: "Feature ensembles, educational work, and collaborations.",
      type: "array",
      hidden: ({document}) => !isProjectsPage(document?._id?.replace(/^drafts\./, "")),
      of: [defineArrayMember({
        type: "object",
        fields: [
          defineField({name: "title", title: "Project name", type: "string", validation: (Rule) => Rule.required()}),
          defineField({name: "category", title: "Category", type: "string", description: "For example: Ensemble, Workshop, or Festival."}),
          defineField({name: "description", title: "Description", type: "text", rows: 4, validation: (Rule) => Rule.required()}),
          defineField({name: "image", title: "Card image", description: "Upload or choose an image from the media library.", type: "image", options: {hotspot: true}, fields: [defineField({name: "alt", title: "Alternative text", type: "string"})]}),
          defineField({name: "imagePosition", title: "Image focal point", description: "Optional image position for the card crop. Enter one of: • left top • center top • right top • left center • center • right center • left bottom • center bottom • right bottom", type: "string"}),
          defineField({
            name: "contentAction",
            title: "Card click behavior",
            description: "Choose either a website/event link or an expanded description. A link takes users to an outside event or announcement page that you specify; an expanded description opens a detail window. If neither is selected, the card is not clickable. An expanded description does not display when a link is used.",
            type: "string",
            options: {layout: "radio", list: [
              {title: "Open an expanded description", value: "details"},
              {title: "Open a website or event link", value: "link"},
              {title: "No click behavior", value: "none"},
            ]},
            initialValue: "none",
          }),
          defineField({
            name: "details",
            title: "Expanded description",
            description: "Required when ‘Open an expanded description’ is selected. This text appears in the detail window; it does not appear when a website/event link is selected.",
            type: "text",
            rows: 7,
            hidden: ({parent}) => (parent?.contentAction || (parent?.linkUrl ? "link" : parent?.details ? "details" : "none")) !== "details",
            validation: (Rule) => Rule.custom((value, context) => (context.parent as {contentAction?: string} | undefined)?.contentAction !== "details" || value ? true : "Add an expanded description, or choose a different card click behavior."),
          }),
          defineField({
            name: "linkUrl",
            title: "Website or event link",
            description: "Required when ‘Open a website or event link’ is selected.",
            type: "string",
            validation: (Rule) => Rule.custom((value, context) => !value ? ((context.parent as {contentAction?: string} | undefined)?.contentAction !== "link" || "Add a link, or choose a different card click behavior.") : (!!externalUrl(value) || "Enter a valid website address, such as google.com.")),
            hidden: ({parent}) => (parent?.contentAction || (parent?.linkUrl ? "link" : parent?.details ? "details" : "none")) !== "link",
          }),
          defineField({name: "linkLabel", title: "Card action text", description: "Text shown on the card to invite visitors to open it.", type: "string", initialValue: "Learn more", hidden: ({parent}) => (parent?.contentAction || (parent?.linkUrl ? "link" : parent?.details ? "details" : "none")) === "none"}),
          defineField({name: "imageUrl", title: "Legacy image URL", type: "url", hidden: () => true, readOnly: true, deprecated: {reason: "Use Card image instead."}}),
        ],
        preview: {select: {title: "title", subtitle: "category", media: "image"}},
      })],
    }),

    defineField({
      name: "donationOptions",
      title: "Ways to Donate",
      description: "Add each organization or fund visitors can support and choose whether to show a QR code.",
      type: "array",
      hidden: ({document}) => !isDonationsPage(document?._id?.replace(/^drafts\./, "")),
      of: [defineArrayMember({
        type: "object",
        initialValue: {qrCodeMode: "automatic"},
        fields: [
          defineField({name: "title", title: "Fund or project name", type: "string", validation: (Rule) => Rule.required()}),
          defineField({name: "organization", title: "Organization", type: "string"}),
          defineField({name: "description", title: "Description", type: "text", rows: 4}),
          defineField({name: "donationUrl", title: "Donation link", description: "Enter the donation-page address. Leave blank until the fund is ready to receive gifts.", type: "string", validation: (Rule) => Rule.custom((value) => !value || !!externalUrl(value) || "Enter a valid website address, such as google.com.")}),
          defineField({name: "linkLabel", title: "Donation button label", type: "string", initialValue: "Donate online"}),
          defineField({name: "qrCodeMode", title: "QR code", description: "You can upload a custom QR code you already made or the website will automatically generate a QR code from the provided link.", type: "string", components: {input: QrCodeModeInput}, options: {layout: "radio", list: [{title: "Automatically generate QR code from link", value: "automatic"}, {title: "Upload custom QR code", value: "custom"}, {title: "Do not include QR code", value: "none"}]}}),
          defineField({name: "qrCode", title: "Custom QR code", description: "Upload a QR code that opens this donation page.", type: "image", options: {hotspot: false}, hidden: ({parent}) => (parent?.qrCodeMode ?? (parent?.qrCode?.asset ? "custom" : "automatic")) !== "custom", validation: (Rule) => Rule.custom((value, context) => (context.parent as {qrCodeMode?: string} | undefined)?.qrCodeMode !== "custom" || !!value?.asset || "Upload a QR code or choose another option."), fields: [defineField({name: "alt", title: "Alternative text", type: "string", hidden: true})]}),
        ],
        preview: {select: {title: "title", subtitle: "organization", media: "qrCode"}},
      })],
      validation: (Rule) => Rule.max(4),
    }),

    defineField({
      name: "contactImage",
      title: "Contact form image",
      description: "Upload or choose the image displayed to the left of the contact form.",
      type: "image",
      options: {hotspot: true},
      fields: [defineField({name: "alt", title: "Alternative text", type: "string"})],
      hidden: ({document}) => document?._id?.replace(/^drafts\./, "") !== "page-contact",
    }),

    defineField({
      name: "contactImagePosition",
      title: "Image focal point",
      description: "Optional image position for the image crop. Enter one of: • left top • center top • right top • left center • center • right center • left bottom • center bottom • right bottom",
      type: "string",
      hidden: ({document}) => document?._id?.replace(/^drafts\./, "") !== "page-contact",
    }),

    defineField({
      name: "contactFormHeading",
      title: "Contact form heading",
      type: "string",
      initialValue: "Send a note",
      hidden: ({document}) => document?._id?.replace(/^drafts\./, "") !== "page-contact",
    }),

    defineField({
      name: "contactRecipientEmail",
      title: "Form destination email",
      description: "Private. Contact-form messages are delivered to this address; it is never displayed on the website.",
      type: "string",
      hidden: ({document}) => document?._id?.replace(/^drafts\./, "") !== "page-contact",
      validation: (Rule) => Rule.email(),
    }),

    defineField({
      name: "publications",
      title: "Published Writing",
      description: "List articles and other published work. These entries are presented as citations, not links.",
      type: "array",
      hidden: ({document}) => !isPublicationsPage(document?._id?.replace(/^drafts\./, "")),
      of: [defineArrayMember({
        type: "object",
        fields: [
          defineField({name: "title", title: "Article title", type: "string", validation: (Rule) => Rule.required()}),
          defineField({name: "publication", title: "Publication", type: "string"}),
          defineField({name: "date", title: "Issue date or year", type: "string"}),
          defineField({name: "subtitle", title: "Subtitle", type: "string"}),
          defineField({name: "collaborators", title: "Byline or collaborators", type: "string"}),
          defineField({name: "description", title: "Short description (optional)", type: "text", rows: 3}),
          defineField({name: "images", title: "Photos (optional)", description: "Add photos related to this publication.", type: "array", of: [defineArrayMember({type: "image", options: {hotspot: true}, fields: [defineField({name: "alt", title: "Alternative text", type: "string"}), defineField({name: "caption", title: "Caption (optional)", type: "string"})]})]}),
        ],
        preview: {select: {title: "title", subtitle: "publication"}},
      })],
      validation: (Rule) => Rule.max(20),
    }),

    defineField({
      name: "presentations",
      title: "Presentations",
      description: "List lectures, workshops, and conference presentations.",
      type: "array",
      hidden: ({document}) => !isPublicationsPage(document?._id?.replace(/^drafts\./, "")),
      of: [defineArrayMember({
        type: "object",
        fields: [
          defineField({name: "title", title: "Presentation title", type: "string", validation: (Rule) => Rule.required()}),
          defineField({name: "event", title: "Event or institution", type: "string"}),
          defineField({name: "date", title: "Date or year", type: "string"}),
          defineField({name: "description", title: "Notes (optional)", type: "text", rows: 3}),
          defineField({name: "images", title: "Photos (optional)", description: "Add photos related to this presentation.", type: "array", of: [defineArrayMember({type: "image", options: {hotspot: true}, fields: [defineField({name: "alt", title: "Alternative text", type: "string"}), defineField({name: "caption", title: "Caption (optional)", type: "string"})]})]}),
        ],
        preview: {select: {title: "title", subtitle: "event"}},
      })],
      validation: (Rule) => Rule.max(20),
    }),

    defineField({
      name: "honors",
      title: "Honors & Awards",
      description: "List distinctions and awards.",
      type: "array",
      hidden: ({document}) => isNotAboutPage(document?._id?.replace(/^drafts\./, "")),
      of: [defineArrayMember({
        type: "object",
        fields: [
          defineField({name: "title", title: "Honor or award", type: "string", validation: (Rule) => Rule.required()}),
          defineField({name: "organization", title: "Presenting organization", type: "string"}),
          defineField({name: "date", title: "Date or year", type: "string"}),
          defineField({name: "description", title: "Description (optional)", type: "text", rows: 3}),
        ],
        preview: {select: {title: "title", subtitle: "organization"}},
      })],
      validation: (Rule) => Rule.max(12),
    }),

    defineField({
      name: "pressKitPhotos",
      title: "Press Photos",
      description: "Approved press photos",
      type: "array",
      hidden: ({document}) => !isPhotosPressKitPage(document?._id?.replace(/^drafts\./, "")),
      of: [defineArrayMember({
        type: "object",
        fields: [
          defineField({name: "image", title: "Photo", type: "image", options: {hotspot: true}, fields: [defineField({name: "alt", title: "Alternative text", type: "string"})], validation: (Rule) => Rule.required()}),
          defineField({name: "label", title: "Photo label", type: "string", description: "For example: Headshot 1 — color."}),
        ],
        preview: {select: {title: "label", media: "image"}},
      })],
      validation: (Rule) => Rule.max(12),
    }),

    defineField({
      name: "pressKitShortBio",
      title: "Short Bio",
      description: "A concise biography for presenters, programs, and media listings.",
      type: "text",
      rows: 5,
      hidden: ({document}) => !isPhotosPressKitPage(document?._id?.replace(/^drafts\./, "")),
    }),

    defineField({
      name: "pressKitLongBio",
      title: "Long Bio",
      description: "A full biography for concert presenters and press materials.",
      type: "array",
      hidden: ({document}) => !isPhotosPressKitPage(document?._id?.replace(/^drafts\./, "")),
      of: [defineArrayMember({
        type: "block",
        styles: [{title: "Normal", value: "normal"}],
      })],
    }),

    defineField({
      name: "selectedReviews",
      title: "Selected reviews",
      description: "Choose three reviews to feature on this page. Add and edit reviews on the Reviews page.",
      type: "array",
      hidden: ({document}) => !isPhotosPressKitPage(document?._id?.replace(/^drafts\./, "")),
      of: [defineArrayMember({type: "string"})],
      components: {input: SelectedReviewsInput},
      validation: (Rule) => Rule.custom((value, context) => {
        const pageId = context.document?._id?.replace(/^drafts\./, "")

        // This field is shared by every page document, but only the Photos &
        // Press Kit page uses it. Hidden fields still run validation in Studio.
        if (!isPhotosPressKitPage(pageId)) return true

        if (!Array.isArray(value) || value.length !== 3) {
          return "Choose exactly three reviews."
        }

        return new Set(value).size === value.length || "Choose three different reviews."
      }),
    }),

    defineField({
      name: "pressKitContactLabel",
      title: "Get in touch label (Deprecated)",
      type: "string",
      deprecated: {reason: "The contact section always uses the For presenters & media label."},
      readOnly: true,
      hidden: () => true,
    }),

    defineField({
      name: "pressKitContactHeading",
      title: "Get in touch heading (Deprecated)",
      type: "string",
      deprecated: {reason: "The contact section heading is always Get in touch."},
      readOnly: true,
      hidden: () => true,
    }),

    defineField({
      name: "pressKitContactLinkLabel",
      title: "Contact link label (Deprecated)",
      type: "string",
      deprecated: {reason: "The contact link is always labelled Contact."},
      readOnly: true,
      hidden: () => true,
    }),

    defineField({
      name: "pressKitContactDescription",
      title: "Get in touch description",
      type: "text",
      rows: 4,
      initialValue: "For booking, interview requests, additional materials, or permission to use press images, please get in touch.",
      hidden: ({document}) => !isPhotosPressKitPage(document?._id?.replace(/^drafts\./, "")),
    }),

    defineField({
      name: "featuredReviewKey",
      title: "Featured review",
      description: "Choose the review shown in the large dark feature. If none is selected, the first review is used.",
      type: "string",
      hidden: ({document}) => document?._id?.replace(/^drafts\./, "") !== "page-reviews",
      components: {input: FeaturedReviewInput},
    }),

    defineField({
      name: "reviews",
      title: "Reviews in display order",
      description: "Add, remove, or click and drag reviews to the list.",
      type: "array",
      hidden: ({document}) => document?._id?.replace(/^drafts\./, "") !== "page-reviews",
      of: [defineArrayMember({
        type: "object",
        fields: [
          defineField({name: "quote", title: "Quote", type: "text", rows: 5, validation: (Rule) => Rule.required()}),
          defineField({name: "attribution", title: "Attribution", type: "string", validation: (Rule) => Rule.required()}),
        ],
        preview: {select: {title: "quote", subtitle: "attribution"}},
      })],
    }),

    defineField({
      name: "newsItems",
      title: "News Items",
      description: "Add, edit, reorder, or remove news items. Expired items remain here for editing and revival for one year after expiration.",
      type: "array",
      hidden: ({document}) => !isNewsEventsPage(document?._id?.replace(/^drafts\./, "")),
      of: [defineArrayMember({
        type: "object",
        fields: [
          defineField({name: "title", title: "Title", type: "string", validation: (Rule) => Rule.required()}),
          defineField({name: "date", title: "Date", type: "date", validation: (Rule) => Rule.required()}),
          defineField({name: "time", title: "Time (optional)", type: "string"}),
          defineField({name: "description", title: "Description", type: "text", rows: 4, validation: (Rule) => Rule.required()}),
          defineField({name: "image", title: "Photo", type: "image", options: {hotspot: true}, fields: [defineField({name: "alt", title: "Alternative text", type: "string"})]}),
          defineField({name: "linkUrl", title: "Link", type: "string", validation: (Rule) => Rule.custom((value) => !value || !!externalUrl(value) || "Enter a valid website address, such as google.com." )}),
          defineField({
            name: "expirationMode",
            title: "Expiration",
            description: "Choose a date and time to unlist this news item from your website. The default expiration is 10pm on the news date.",
            type: "string",
            initialValue: "expire",
            options: {layout: "radio", list: [
              {title: "Expire", value: "expire"},
              {title: "Do not expire", value: "never"},
            ]},
          }),
          defineField({
            name: "expirationAt",
            title: "Expiration date and time",
            type: "datetime",
            hidden: ({parent}) => parent?.expirationMode === "never",
            components: {input: ExpirationDateTimeInput},
          }),
        ],
        preview: {select: {title: "title", date: "date", expirationMode: "expirationMode", expirationAt: "expirationAt", media: "image"}, prepare({title, date, expirationMode, expirationAt, media}) { return {title, subtitle: listingSubtitle(date, undefined, expirationMode, expirationAt), media} }},
      })],
    }),

    defineField({
      name: "highlightedEvents",
      title: "Highlighted Events",
      description: "Add, edit, reorder, or remove highlighted events. Expired events remain available to edit and reuse for one year after expiration.",
      type: "array",
      components: {input: EventArchiveInput},
      hidden: ({document}) => !isNewsEventsPage(document?._id?.replace(/^drafts\./, "")),
      of: [defineArrayMember({
        type: "object",
        components: {item: EventArrayItem},
        fields: [
          defineField({name: "archivedAt", type: "datetime", hidden: true}),
          defineField({name: "title", title: "Title", type: "string", validation: (Rule) => Rule.required()}),
          defineField({name: "startDate", title: "Date/Start date", type: "date", validation: (Rule) => Rule.required()}),
          defineField({name: "startTime", title: "Time", description: "Optional. For example, 7:30 PM.", type: "string"}),
          defineField({name: "endDate", title: "End date (optional)", type: "date", validation: (Rule) => Rule.custom((value, context) => {
            const startDate = (context.parent as {startDate?: string} | undefined)?.startDate
            if (!value || !startDate) return true
            if (value < startDate) return "The end date must be on or after the start date."
            const days = (Date.parse(`${value}T00:00:00Z`) - Date.parse(`${startDate}T00:00:00Z`)) / 86_400_000
            return days <= 31 || "Keep highlighted events to 31 days or fewer."
          })}),
          defineField({name: "dateDisplay", title: "Custom date display (optional)", description: "Use for an ambiguous or nonstandard date. This replaces the automatically formatted date on the website.", type: "string"}),
          defineField({name: "description", title: "Description", type: "text", rows: 4, validation: (Rule) => Rule.required()}),
          defineField({name: "location", title: "Location (optional)", type: "string"}),
          defineField({name: "image", title: "Photo", type: "image", options: {hotspot: true}, fields: [defineField({name: "alt", title: "Alternative text", type: "string"})]}),
          defineField({name: "linkUrl", title: "Link", type: "string", validation: (Rule) => Rule.custom((value) => !value || !!externalUrl(value) || "Enter a valid website address, such as google.com." )}),
          defineField({
            name: "expirationMode",
            title: "Expiration",
            description: "Choose a date and time to unlist this event from your website. The default expiration is 10pm on the event end date, if included.",
            type: "string",
            initialValue: "expire",
            options: {layout: "radio", list: [
              {title: "Expire", value: "expire"},
              {title: "Do not expire", value: "never"},
            ]},
          }),
          defineField({
            name: "expirationAt",
            title: "Expiration date and time",
            type: "datetime",
            hidden: ({parent}) => parent?.expirationMode === "never",
            components: {input: ExpirationDateTimeInput},
          }),
        ],
        preview: {select: {title: "title", date: "startDate", endDate: "endDate", expirationMode: "expirationMode", expirationAt: "expirationAt", media: "image"}, prepare({title, date, endDate, expirationMode, expirationAt, media}) { return {title, subtitle: listingSubtitle(date, endDate, expirationMode, expirationAt), media} }},
      })],
    }),

    defineField({
      name: "watchListenAlbums",
      title: "Album display order",
      description: "Choose the albums to feature and drag them into their website order. Create or edit albums, tracks, prices, and downloads in the Music Store tool; this list controls display only.",
      type: "array",
      hidden: ({document}) => !isWatchListenPage(document?._id?.replace(/^drafts\./, "")),
      of: [defineArrayMember({
        type: "reference",
        to: [{type: "product"}],
        options: {filter: "productKind == 'album' && availableForPurchase == true"},
      })],
      validation: (Rule) => Rule.unique(),
    }),

    defineField({
      name: "watchListenSingles",
      title: "Video singles display order",
      description: "Choose video singles and drag them into their website order. Other listed videos appear after these.",
      type: "array",
      hidden: ({document}) => !isWatchListenPage(document?._id?.replace(/^drafts\./, "")),
      of: [defineArrayMember({
        type: "reference",
        to: [{type: "product"}],
        options: {filter: "productKind != 'album' && count(recordings[@->mediaType == 'video']) > 0"},
      })],
      validation: (Rule) => Rule.unique(),
    }),

    defineField({
      name: "watchListenAudioSingles", title: "Audio singles display order",
      description: "Choose audio singles and drag them into their website order. Other listed audio appears after these.",
      type: "array", hidden: ({document}) => !isWatchListenPage(document?._id?.replace(/^drafts\./, "")),
      of: [defineArrayMember({type: "reference", to: [{type: "product"}], options: {filter: "productKind != 'album' && count(recordings[@->mediaType == 'audio']) > 0"}})], validation: (Rule) => Rule.unique(),
    }),

    defineField({
      name: "gallery",
      title: "Photo Gallery",
      description: "Add any number of photos to fade in and out",
      type: "array",
      hidden: ({document}) => isNotHomePage(document?._id?.replace(/^drafts\./, "")),
      of: [defineArrayMember({
        type: "image",
        options: {hotspot: true},
        fields: [defineField({name: "alt", title: "Alternative text", type: "string"})],
      })],
    }),

    defineField({
      name: "quotes",
      title: "Quotes",
      description: "Used on the homepage quote display.",
      type: "array",
      hidden: ({document}) => isNotHomePage(document?._id?.replace(/^drafts\./, "")),
      of: [defineArrayMember({
        type: "object",
        fields: [
          defineField({name: "quote", title: "Quote", type: "text", rows: 3, validation: (Rule) => Rule.required()}),
          defineField({name: "attribution", title: "Attribution", type: "string"}),
        ],
        preview: {select: {title: "quote", subtitle: "attribution"}},
      })],
    }),

    defineField({
      name: "featuredIn",
      title: "Featured In",
      description: "Logos shown on the home page “Featured In” bar. Required number of logos: 3",
      type: "array",
      hidden: ({document}) => isNotHomePage(document?._id?.replace(/^drafts\./, "")),
      of: [defineArrayMember({
        type: "object",
        fields: [
          defineField({name: "name", title: "Name", type: "string", validation: (Rule) => Rule.required()}),
          defineField({name: "image", title: "Logo", type: "image", options: {hotspot: true}, fields: [defineField({name: "alt", title: "Alternative text", type: "string"})]}),
          defineField({name: "url", title: "Link", type: "string", validation: (Rule) => Rule.custom((value) => !value || !!externalUrl(value) || "Enter a valid website address, such as google.com.")}),
        ],
        preview: {select: {title: "name", media: "image"}},
      })],
      validation: (Rule) => Rule
        .min(3).error("Featured In needs exactly three items. Add a replacement before publishing.")
        .max(3).error("Featured In can only contain three items."),
    }),

    defineField({
      name: "trioMembers",
      title: "Trio Members",
      description: "Add the ensemble members in performance order.",
      type: "array",
      hidden: ({document}) => isNotLionsGateTrioPage(document?._id?.replace(/^drafts\./, "")),
      of: [defineArrayMember({
        type: "object",
        fields: [
          defineField({name: "name", title: "Name", type: "string", validation: (Rule) => Rule.required()}),
          defineField({name: "instrument", title: "Instrument", type: "string", validation: (Rule) => Rule.required()}),
        ],
        preview: {select: {title: "name", subtitle: "instrument"}},
      })],
      validation: (Rule) => Rule.max(3),
    }),

    defineField({
      name: "trioAboutLabel",
      title: "About section label (Deprecated)",
      type: "string",
      deprecated: {reason: "The section is always labelled The Trio."},
      readOnly: true,
      hidden: () => true,
    }),

    defineField({
      name: "trioAboutHeading",
      title: "About section heading",
      type: "string",
      initialValue: "A shared musical life",
      hidden: ({document}) => isNotLionsGateTrioPage(document?._id?.replace(/^drafts\./, "")),
    }),

    defineField({
      name: "trioStatement",
      title: "About section description",
      description: "The description beside the ‘A shared musical life’ heading.",
      type: "text",
      rows: 5,
      hidden: ({document}) => isNotLionsGateTrioPage(document?._id?.replace(/^drafts\./, "")),
    }),

    defineField({
      name: "trioNewsLabel",
      title: "News section label (Deprecated)",
      type: "string",
      deprecated: {reason: "The section is always labelled News."},
      readOnly: true,
      hidden: () => true,
    }),

    defineField({
      name: "trioNewsItems",
      title: "News items",
      description: "Add, edit, delete, or drag to reorder Lions Gate Trio news items.",
      type: "array",
      hidden: ({document}) => isNotLionsGateTrioPage(document?._id?.replace(/^drafts\./, "")),
      of: [defineArrayMember({
        type: "object",
        fields: [
          defineField({name: "title", title: "Title", type: "string", validation: (Rule) => Rule.required()}),
          defineField({name: "linkUrl", title: "Link URL", description: "When provided, the title links to this URL.", type: "string", validation: (Rule) => Rule.custom((value) => !value || !!externalUrl(value) || "Enter a valid website address, such as google.com.")}),
          defineField({name: "description", title: "Description", type: "text", rows: 5}),
          defineField({name: "image", title: "Image", type: "image", options: {hotspot: true}, fields: [defineField({name: "alt", title: "Alternative text", type: "string"})]}),
          defineField({name: "linkLabel", title: "Link label (Deprecated)", type: "string", deprecated: {reason: "News links are now applied directly to the title."}, readOnly: true, hidden: () => true}),
        ],
        preview: {select: {title: "title", subtitle: "description", media: "image"}},
      })],
    }),

    defineField({
      name: "trioRecordings",
      title: "Selected Recordings",
      description: "Show a curated selection of Lions Gate Trio recordings",
      type: "array",
      hidden: ({document}) => isNotLionsGateTrioPage(document?._id?.replace(/^drafts\./, "")),
      of: [defineArrayMember({
        type: "object",
        fields: [
          defineField({name: "title", title: "Title", type: "string", validation: (Rule) => Rule.required()}),
          defineField({name: "composer", title: "Composer", type: "string"}),
          defineField({name: "albumName", title: "Album name", type: "string"}),
          defineField({name: "coverArt", title: "Cover Art", type: "image", options: {hotspot: true}, fields: [defineField({name: "alt", title: "Alternative text", type: "string"})]}),
          defineField({name: "audioFile", title: "Audio file", description: "Upload an audio recording to play from this card.", type: "file", options: {accept: "audio/*"}}),
        ],
        preview: {select: {title: "title", subtitle: "composer", media: "coverArt"}},
      })],
      // Sanity uses this maximum to disable its Add item controls once all
      // three featured recording slots are filled.
      validation: (Rule) => Rule.max(3),
    }),

    defineField({
      name: "homeFeatures", title: "Home page feature boxes", type: "array",
      description: "Add, remove, or reorder the feature boxes on the home page.",
      hidden: ({document}) => isNotHomePage(document?._id?.replace(/^drafts\./, "")),
      of: [defineArrayMember({type: "object", fields: [
        defineField({name: "title", title: "Section title", type: "string", validation: (Rule) => Rule.required()}),
        defineField({name: "label", title: "Button text", description: "Optional. Leave both button fields blank to show this feature without a button.", type: "string", validation: (Rule) => Rule.custom((value, context) => !String((context.parent as {href?: string} | undefined)?.href || "").trim() || !!value?.trim() || "Enter button text or remove the button link.")}),
        defineField({name: "href", title: "Button link", description: "Optional. Use a site path such as /about or a full https:// address.", type: "string", validation: (Rule) => Rule.custom((value, context) => {
          const link = value?.trim()
          if (!link) return !String((context.parent as {label?: string} | undefined)?.label || "").trim() || "Enter a button link or remove the button text."
          return /^\/(?!\/)/.test(link) || /^https?:\/\//i.test(link) || "Enter a site path or a full http or https address."
        })}),
        defineField({name: "image", title: "Photo", type: "image", options: {hotspot: true}, fields: [defineField({name: "alt", title: "Alternative text", type: "string"})], validation: (Rule) => Rule.required()}),
      ], preview: {select: {title: "title", subtitle: "label", media: "image"}}})],
    }),
    defineField({
      name: "trioListenLabel",
      title: "Listen section label (Deprecated)",
      type: "string",
      deprecated: {reason: "The section is always labelled Listen."},
      readOnly: true,
      hidden: () => true,
    }),

    defineField({
      name: "trioListenHeading",
      title: "Listen section heading (Deprecated)",
      type: "string",
      deprecated: {reason: "The section heading is always Selected recordings."},
      readOnly: true,
      hidden: () => true,
    }),

    defineField({
      name: "trioListenLinkLabel",
      title: "Listen section link label (Deprecated)",
      type: "string",
      deprecated: {reason: "The section link is always labelled Full discography."},
      readOnly: true,
      hidden: () => true,
    }),

    defineField({
      name: "trioEventsLabel",
      title: "Performances section label (Deprecated)",
      type: "string",
      deprecated: {reason: "The section is always labelled On stage."},
      readOnly: true,
      hidden: () => true,
    }),

    defineField({
      name: "trioEventsHeading",
      title: "Performances section heading (Deprecated)",
      type: "string",
      deprecated: {reason: "The section heading is always Upcoming performances."},
      readOnly: true,
      hidden: () => true,
    }),

    defineField({
      name: "trioEventsLinkLabel",
      title: "Performances section link label (Deprecated)",
      type: "string",
      deprecated: {reason: "The section link is always labelled Full calendar."},
      readOnly: true,
      hidden: () => true,
    }),

    defineField({
      name: "trioCtaText",
      title: "Bottom callout text",
      type: "text",
      rows: 3,
      initialValue: "For complete concert information, recordings, and news, visit the Lions Gate Trio official website.",
      hidden: ({document}) => isNotLionsGateTrioPage(document?._id?.replace(/^drafts\./, "")),
    }),

    defineField({
      name: "trioWebsiteUrl",
      title: "Lions Gate Trio Website URL",
      type: "string",
      initialValue: "https://lionsgatetrio.org/",
      validation: (Rule) => Rule.custom((value) => !value || !!externalUrl(value) || "Enter a valid website address, such as google.com."),
      hidden: ({document}) => isNotLionsGateTrioPage(document?._id?.replace(/^drafts\./, "")),
    }),

    defineField({
      name: "trioCtaLinkLabel",
      title: "Bottom callout link label (Deprecated)",
      type: "string",
      deprecated: {reason: "The bottom callout automatically uses the Lions Gate Trio Website URL."},
      readOnly: true,
      hidden: () => true,
    }),

    defineField({
      name: "seoTitle",
      title: "SEO Title Override (optional)",
      description: "The title shown for this specific page in browser tabs and search results. Leave blank to use this page's Title.",
      type: "string",
    }),

    defineField({
      name: "seoDescription",
      title: "SEO Description Override (optional)",
      description: "A search-engine summary for this specific page. Leave blank to use the sitewide SEO Description from Global Settings.",
      type: "text",
      rows: 3,
    }),

  ],

  preview: {
    select: {
      title: "title",
      media: "heroImage",
    },
  },
});
