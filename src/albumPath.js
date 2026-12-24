import { artistSlug } from './map/data/events'

/** An album's page on the site: the artist's slug and the album's title as a slug (pages/Album.jsx) */
export const albumPath = (artist, title) => `/artists/${artist}/albums/${artistSlug(title)}`
