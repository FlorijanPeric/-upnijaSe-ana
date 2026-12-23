// Vsaka novica ima svojo podstran: /novice/<ime-datoteke-brez-datuma>/ (skrite novice nimajo strani).
export default {
  layout: "novica.njk",
  eleventyComputed: {
    permalink: (d) => (d.objavljeno === false ? false : `/novice/${d.page.fileSlug}/`),
  },
};
