import Script from "next/script";
import { createElement } from "react";

export default function PhonePage() {
  return <>
    <link rel="stylesheet" href="/phone/ui.css" />
    {createElement("hs-phone")}
    <Script src="/phone/ui.js" type="module" strategy="afterInteractive" />
  </>;
}
