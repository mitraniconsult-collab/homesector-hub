export type Brand = { id: string; name: string; website: string; instagram: string; facebook: string; tiktok: string; pinterest: string; collectorUrls: string[]; enabled: boolean };

export const defaultBrands: Brand[] = [
  { id: "atmosphera", name: "Atmosphera", website: "https://www.atmosphera.com/", instagram: "", facebook: "", tiktok: "", pinterest: "", collectorUrls: ["https://www.atmosphera.com/fr/"], enabled: true },
  { id: "5five", name: "5five", website: "https://www.5five.com/", instagram: "https://www.instagram.com/5fivesimplysmart/", facebook: "", tiktok: "", pinterest: "", collectorUrls: ["https://www.5five.com/fr/", "https://www.5five.com/fr/c/blog-5five/guide-d-achat/meuble-modulable-490.html", "https://www.5five.com/fr/c/blog-5five/guide-d-achat/rangement-chaussures-mural-451.html"], enabled: true },
  { id: "hesperide", name: "Hespéride", website: "https://www.hesperide.com/", instagram: "", facebook: "", tiktok: "", pinterest: "", collectorUrls: ["https://www.hesperide.com/fr/c/blog/vie-pratique/automne-au-jardin_-il-est-deja-temps-de-tout-remiser--589.html", "https://www.hesperide.com/fr/c/blog/vie-pratique/un-parasol-pour-chaque-espace--581.html", "https://www.hesperide.com/fr/c/blog/vie-pratique/profiter-de-son-jardin-jusqu-au-bout-de-la-nuit-560.html"], enabled: true },
  { id: "secret-de-gourmet", name: "Secret de Gourmet", website: "https://www.secret-de-gourmet.com/", instagram: "", facebook: "", tiktok: "", pinterest: "", collectorUrls: [], enabled: false },
  { id: "feeric", name: "Fééric Lights & Christmas", website: "https://feeric-lights.com/", instagram: "", facebook: "", tiktok: "", pinterest: "", collectorUrls: [], enabled: false },
];

