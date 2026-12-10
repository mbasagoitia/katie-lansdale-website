import {groq} from "next-sanity"

export const pageByIdQuery = groq`
  *[_id == $id][0]{
    _id,
    title,
    aboutTagline,
    excerpt,
    heroImage{alt, asset->{_id, url, metadata {dimensions, lqip}}}, heroImagePosition,
    aboutIntroduction,
    aboutBiographySections[]{_key, heading, content},
    content[]{
      ...,
      _type == "image" => {..., asset->{_id, url, metadata {dimensions, lqip}}}
    },
    gallery[]{_key, alt, asset->{_id, url, metadata {dimensions, lqip}}},
    quotes[]{_key, quote, attribution},
    featuredIn[]{_key, name, url, image{alt, asset->{_id, url, metadata {dimensions, lqip}}}},
    homeFeatures[]{_key, title, label, href, image{alt, asset->{_id, url, metadata {dimensions, lqip}}}},
    trioMembers[]{_key, name, instrument},
    trioAboutHeading,
    trioStatement,
    trioNewsItems[]{_key, title, description, image{alt, asset->{_id, url, metadata {dimensions, lqip}}}, linkUrl},
    trioNews,
    trioNewsHeading,
    trioNewsImage{alt, asset->{_id, url, metadata {dimensions, lqip}}},
    trioNewsLink,
    trioRecordings[]{_key, title, composer, albumName, coverArt{alt, asset->{_id, url, metadata {dimensions, lqip}}}, audioFile{asset->{url}}},
    trioEvents[]{_key, date, title, venue, location, description, expirationMode, expirationAt, archivedAt, image{alt, asset->{_id, url, metadata {dimensions, lqip}}}, imageUrl, imageAlt, imagePosition, url},
    trioWebsiteUrl,
    trioCtaText,
    projectCards[]{_key, title, category, description, details, contentAction, image{alt, asset->{_id, url, metadata {dimensions, lqip}}}, imageUrl, imagePosition, linkUrl, linkLabel},
    donationOptions[]{_key, title, organization, description, donationUrl, linkLabel, qrCodeMode, qrCode{alt, asset->{_id, url, metadata {dimensions, lqip}}}},
    contactImage{alt, asset->{_id, url, metadata {dimensions, lqip}}}, contactImagePosition,
    contactFormHeading,
    publications[]{_key, title, publication, date, subtitle, collaborators, description, images[]{_key, alt, caption, asset->{_id, url, metadata {dimensions, lqip}}}},
    presentations[]{_key, title, event, date, description, images[]{_key, alt, caption, asset->{_id, url, metadata {dimensions, lqip}}}},
    honors[]{_key, title, organization, date, description},
    pressKitShortBio,
    pressKitLongBio,
    pressKitPhotos[]{_key, label, image{alt, asset->{_id, url, metadata {dimensions, lqip}}}},
    reviews[]{_key, quote, attribution}, featuredReviewKey,
    "selectedReviewKeys": selectedReviews,
    "selectedReviews": *[_id == "page-reviews"][0].reviews[_key in ^.selectedReviews]{_key, quote, attribution},
    pressKitContactDescription,
    watchListenAlbums[]{_key, _ref},
    watchListenSingles[]{_key, _ref},
    watchListenAudioSingles[]{_key, _ref},
    seoTitle,
    seoDescription
  }
`

export const pageNavigationQuery = groq`
  *[_type == "page" && _id in $ids]{_id, title}
`

export const siteSettingsQuery = groq`
  *[_id == "site-settings"][0]{siteTitle, tagline, copyright, seoTitle, seoDescription, backgroundImage{alt, asset->{_id, url, metadata {dimensions, lqip}}}}
`
