# Easyrea: carton quantities

From **Easyrea Sync → Експортирай бройки в кашон → Пусни**, download the CSV after the job finishes. The report fetches the complete current supplier catalogue without using saved import data. It requires the existing Easyrea credentials only and does not access Shopify.

There is one row per supplier article code (SKU). The `units_per_carton` column comes from the same `conditionnement` value used in Easyrea to display carton packaging. It is not necessarily the minimum order quantity. The optional screening flag `carton_5_plus` is YES for 5 or more, NO for 1–4, and blank for unconfirmed values. Missing, invalid and conflicting values remain blank and are marked for review. The job flags an incomplete catalogue or an export with no verified values. Review its final status before using the CSV.

Before using the data to change selling policies, compare representative Easyrea rows with the supplier UI, including an odd carton size and an item with a separate minimum. Check zero local Shopify stock separately before using the 5+ carton-size policy; a positive carton flag alone is never permission to turn off selling. No sales-policy change is part of this job.
