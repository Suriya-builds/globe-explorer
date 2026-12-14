/** Earth images bundled in public/textures (see README for sources). */
const TEXTURES = `${import.meta.env.BASE_URL}textures/`;
export const EARTH_TEXTURES = {
  day: `${TEXTURES}earth-day.jpg`, // NASA Blue Marble
  bump: `${TEXTURES}earth-bump.jpg`, // mountains
  water: `${TEXTURES}earth-water.jpg`, // makes oceans shine, land matte
  clouds: `${TEXTURES}clouds-alpha.jpg`,
  sky: `${TEXTURES}night-sky.jpg`,
};
