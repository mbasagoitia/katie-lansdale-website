import { defineQuery, groq } from "next-sanity";

const productProjection = groq`
  _id,
  "title": coalesce(select(productKind == "album" => album->title, productKind == "work" => work->title, productKind == "recording" => recordings[0]->title), title),
  slug,
  price,
  productKind,
  deliveryTypes,
  type,
  availableForPurchase,
  "listingEligible": select(
    productKind == "album" => true,
    productKind == "work" && defined(album._ref) => count(*[_type == "product" && productKind == "album" && availableForPurchase == true && album._ref == ^.album._ref]) > 0,
    productKind == "recording" => (!defined(album._ref) || count(*[_type == "product" && productKind == "album" && availableForPurchase == true && album._ref == ^.album._ref]) > 0) && count(*[_type == "product" && productKind == "work" && availableForPurchase == true && count(recordings) > 1 && work._ref == ^.recordings[0]->work._ref && coalesce(album._ref, "") == coalesce(^.album._ref, "") && ^.recordings[0]._ref in recordings[]._ref]) > 0,
    true
  ),
  "coverArt": coalesce(album->coverArt, recordings[0]->coverArt),
  album->{
    _id,
    title,
    artist,
    yearReleased,
    coverArt
  },
  work->{
    _id,
    title,
    subtitle,
    catalogNumber,
    arrangedBy,
    composer->{name},
    movements[]{_key, number, title}
  },

  recordings[]->{
    _id,
    title,
    artist,
    yearReleased,
    duration,
    movementNumber,
    mediaType,
    previewAudio,
    fullAudio,
    previewVideo,
    fullVideo,
    previewPoster,
    coverArt,
    work->{
      _id,
      title,
      subtitle,
      catalogNumber,
      arrangedBy,
      composer->{name},
      movements[]{_key, number, title}
    }
  }
`;

export const allProductsQuery = defineQuery(groq`
*[_type == "product" && availableForPurchase == true] | order(productKind asc, title asc) {
  ${productProjection}
}
`);

export const productBySlugQuery = defineQuery(groq`
*[_type == "product" && availableForPurchase == true && slug.current == $slug][0] {
  ${productProjection}
}
`);

export const productsByIdsQuery = defineQuery(groq`
*[_type == "product" && availableForPurchase == true && _id in $ids] {
  ${productProjection}
}
`);

export const productsByIdsForDeliveryQuery = defineQuery(groq`
*[_type == "product" && _id in $ids] {
  ${productProjection}
}
`);
