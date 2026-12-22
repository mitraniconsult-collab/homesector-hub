export type HubModule = {
  id: string;
  href: string;
  label: string;
  description: string;
  status: "ready" | "phase1" | "planned";
};

export const modules: HubModule[] = [
  { id: "phone", href: "/phone", label: "AI телефонен асистент", description: "Потвърждения на поръчки и преглед на разговори.", status: "phase1" },
  { id: "easyrea", href: "/easyrea", label: "Easyrea Sync", description: "Синхронизации, импорт, вариации, отчети и история.", status: "phase1" },
  { id: "barcodes", href: "/barcodes", label: "EAN баркодове", description: "Паралелна проверка и конвертиране на баркодовете.", status: "ready" },
  { id: "logistics", href: "/logistics", label: "Logistics", description: "Shopify пратки и Speedy / Econt / Sameday статуси.", status: "phase1" },
  { id: "social", href: "/social", label: "Social", description: "Brand Collector, Content Feed, Drafts и publishing pipeline.", status: "phase1" },
  { id: "feeds", href: "/feeds", label: "Feeds", description: "Фийдове по пазар, XML прегледи и отчети.", status: "phase1" },
  { id: "reports", href: "/reports", label: "Reports", description: "Общи отчети, job history и грешки.", status: "planned" }
];

export const easyreaTasks = [
  { key: "export_carton_quantities.py", name: "Експортирай бройки в кашон", cadence: "при нужда", duration: "според каталога", writes: false, dryRun: false },
  { key: "emag_catalog.py", name: "eMAG — пълен каталог и проверки", cadence: "при нужда", duration: "според каталога", writes: false, dryRun: false },
  { key: "sync_cost.py", name: "Опресни Cost per Item", cadence: "при нужда", duration: "според броя варианти", writes: true, dryRun: true },
  { key: "export_order_skus.py", name: "SKU от неизпратени поръчки", cadence: "преди заявка", duration: "според броя поръчки", writes: false, dryRun: false },
  { key: "sync.py", name: "Синхронизирай наличности и дати", cadence: "при нужда", duration: "според броя промени", writes: true, dryRun: true },
  { key: "import_products.py", name: "Качи нови продукти (AI)", cadence: "при нужда", duration: "според новите продукти", writes: true, dryRun: true },
  { key: "sync_weight.py", name: "Синхронизирай теглото", cadence: "еднократно", duration: "~75 мин", writes: true, dryRun: true },
  { key: "export_missing_skus.py", name: "Експортирай липсващи SKU-та", cadence: "при нужда", duration: "според броя варианти", writes: false, dryRun: false },
  { key: "find_variations.py", name: "Намери вариации", cadence: "при нужда", duration: "~10 мин", writes: false, dryRun: false }
];
