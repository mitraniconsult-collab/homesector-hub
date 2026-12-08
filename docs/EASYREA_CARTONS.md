# Easyrea: carton quantities

From **Easyrea Sync → Експортирай бройки в кашон → Пусни**, download the CSV after the job finishes. The report fetches the complete current supplier catalogue without using saved import data. It requires the existing Easyrea credentials only and does not access Shopify.

There is one row per supplier article code (SKU). The `units_per_carton` column comes from the same `conditionnement` value used in Easyrea to display carton packaging. It is not necessarily the minimum order quantity. Missing, invalid and conflicting values remain blank and are marked for review. The job flags an incomplete catalogue or an export with no verified values. Review its final status before using the CSV.

Before using the data to change selling policies, compare representative Easyrea rows with the supplier UI, including an odd carton size and an item with a separate minimum. Check local Shopify stock and verified order minimum separately. No sales-policy change is part of this job.
