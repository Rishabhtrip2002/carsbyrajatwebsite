export const AD_PLACEMENTS = [
  { value: "HOME_BANNER", label: "Home page banner", hint: "Wide slide below the brand strip" },
  { value: "CATALOGUE", label: "Buy Cars list", hint: "A card after every 6 cars" },
  { value: "CAR_PAGE", label: "Car details page", hint: "Banner below the car's details" },
] as const;
export type AdPlacement = (typeof AD_PLACEMENTS)[number]["value"];

/** Only same-site paths or http(s) URLs may be stored as an ad link. */
export const isSafeAdHref = (v: string) => /^\/(?!\/)/.test(v) || /^https?:\/\/[^\s]+$/i.test(v);
