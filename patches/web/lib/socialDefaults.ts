export type Brand = { id: string; name: string; website: string; instagram: string; facebook: string; tiktok: string; pinterest: string; collectorUrls: string[]; enabled: boolean };

export const defaultBrands: Brand[] = [
  { id: "atmosphera", name: "Atmosphera", website: "https://www.atmosphera.com/", instagram: "", facebook: "", tiktok: "", pinterest: "", collectorUrls: ["https://www.atmosphera.com/fr/"], enabled: true },
  { id: "5five", name: "5five", website: "https://www.5five.com/", instagram: "https://www.instagram.com/5fivesimplysmart/", facebook: "", tiktok: "", pinterest: "", collectorUrls: ["https://www.5five.com/"], enabled: true },
  { id: "hesperide", name: "Hespéride", website: "https://www.hesperide.com/", instagram: "", facebook: "", tiktok: "", pinterest: "", collectorUrls: ["https://www.hesperide.com/fr/"], enabled: true },
  { id: "secret-de-gourmet", name: "Secret de Gourmet", website: "https://www.secret-de-gourmet.com/", instagram: "", facebook: "", tiktok: "", pinterest: "", collectorUrls: [], enabled: false },
  { id: "feeric", name: "Fééric Lights & Christmas", website: "https://feeric-lights.com/", instagram: "", facebook: "", tiktok: "", pinterest: "", collectorUrls: [], enabled: false },
];

