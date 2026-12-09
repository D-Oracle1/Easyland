export const DP_CATEGORIES = [
  'Events', 'Business', 'Church & Faith', 'Celebration', 'Education', 'Graduation',
  'Real Estate', 'Music', 'Sports', 'Social', 'Campaign', 'Other',
] as const;

export const DP_FONTS = ['montserrat', 'poppins', 'playfair', 'dancing', 'bebas'] as const;

/** Paths under /dp that belong to the app, so no banner may use them as a link. */
export const RESERVED_SLUGS = new Set([
  'login', 'signup', 'register', 'my', 'new', 'edit', 'create', 'admin', 'reset-password',
  'forgot-password', 'logout', 'api', 'banners', 'discover', 'trending', 'latest', 'search',
  'terms', 'privacy', 'help', 'about',
]);
