/**
 * How each part of the offer is charged, in words. No amounts: Don chose to keep prices off the site (31 December 2026),
 * and this repo is public, so they do not go here either.
 */
const CHARGED = {
  day: "One fixed fee",
  audit: "One fixed fee",
  monthly: "A set fee each month",
  build: "One fixed price",
};

export const charged = (of: keyof typeof CHARGED): string => CHARGED[of];
