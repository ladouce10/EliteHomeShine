/* Elite Home Shine: opt-in analytics and advertising measurement.
 * Set IDs only for verified accounts owned by the business. No passwords or tokens.
 * Keep advanced matching, enhanced conversions, automatic form/click events disabled
 * in the platforms. The form sends no customer data to any tracking provider.
 */
(() => {
  "use strict";
  const config = Object.freeze({
    ga4: "G-RTC6TP9Q7E",               // G-...
    googleAds: "",         // AW-...
    googleAdsLeadLabel: "", // conversion label, not a secret
    meta: "",              // verified Meta Pixel / dataset ID
    tiktok: ""             // verified TikTok Pixel ID
  });
  const ga = /^G-[A-Z0-9]+$/.test(config.ga4) ? config.ga4 : "";
  const ad = /^AW-\d+$/.test(config.googleAds) ? config.googleAds : "";
  const label = /^[A-Za-z0-9_-]+$/.test(config.googleAdsLeadLabel) ? config.googleAdsLeadLabel : "";
  const meta = /^\d{5,25}$/.test(config.meta) ? config.meta : "";
  const tik = /^[A-Z0-9]{8,30}$/i.test(config.tiktok) ? config.tiktok : "";
  const marketingAvailable = Boolean(ad || meta || tik);
  const available = Boolean(ga || marketingAvailable);
  const nothing = () => {};
  window.eliteTracking = Object.freeze({ lead: nothing });
  if (!available) return; // No tracking and no banner before a real account is configured.

  const consentKey = "ehs_optional_tracking_v1";
  const providerSet = [ga, ad, meta, tik].join("|");
  const expiry = 180 * 24 * 60 * 60 * 1000;
  const read = () => {
    try {
      const x = JSON.parse(localStorage.getItem(consentKey) || "null");
      if (x && typeof x.analytics === "boolean" && typeof x.marketing === "boolean" &&
          x.providers === providerSet && Number.isFinite(x.time) && Date.now() >= x.time && Date.now() - x.time < expiry) return x;
    } catch (_) {}
    return null;
  };
  let choice = read();
  const loaded = { google: false, ga: false, ads: false, meta: false, tik: false };
  const grant = () => ({
    analytics_storage: choice?.analytics && ga ? "granted" : "denied",
    ad_storage: choice?.marketing && ad ? "granted" : "denied",
    ad_user_data: choice?.marketing && ad ? "granted" : "denied",
    ad_personalization: choice?.marketing && ad ? "granted" : "denied"
  });
  const script = (url) => {
    const el = document.createElement("script");
    el.async = true;
    el.src = url;
    document.head.appendChild(el);
  };
  const tryRun = fn => { try { fn(); } catch (_) { /* Tracking never disrupts the site. */ } };
  window.dataLayer = window.dataLayer || [];
  const gtag = function () { window.dataLayer.push(arguments); };
  window.gtag = gtag;
  gtag("consent", "default", {analytics_storage:"denied", ad_storage:"denied",
    ad_user_data:"denied", ad_personalization:"denied"});
  gtag("set", "ads_data_redaction", true);
  const bootGoogle = () => {
    const withGA = Boolean(choice?.analytics && ga);
    const withAd = Boolean(choice?.marketing && ad);
    if (!withGA && !withAd) return;
    gtag("consent","update",grant());
    if (!loaded.google) {
      loaded.google = true;
      gtag("js", new Date());
      script("https://www.googletagmanager.com/gtag/js?id=" + encodeURIComponent(withGA ? ga : ad));
    }
    if (withGA && !loaded.ga) {
      loaded.ga = true;
      gtag("config", ga, {
        send_page_view:false, allow_google_signals:false, allow_ad_personalization_signals:false,
        page_location:location.origin+location.pathname, page_referrer:(()=>{try{return document.referrer ? new URL(document.referrer).origin : "";}catch(_){return "";}})()
      });
      gtag("event","page_view",{send_to:ga, page_location:location.origin+location.pathname});
    }
    if (withAd && !loaded.ads) {
      loaded.ads = true;
      gtag("config",ad,{allow_enhanced_conversions:false,send_page_view:false});
    }
  };
  const bootMeta = () => {
    if (!choice?.marketing || !meta || loaded.meta) return;
    loaded.meta = true;
    const q = function () { q.callMethod ? q.callMethod.apply(q,arguments) : q.queue.push(arguments); };
    q.push=q; q.loaded=true; q.version="2.0"; q.queue=[];
    window.fbq=q; window._fbq=q;
    q("consent","grant");
    q("set","autoConfig",false,meta); // Disable Meta automatic event configuration.
    q("init",meta);
    script("https://connect.facebook.net/en_US/fbevents.js");
    q("track","PageView");
  };
  const bootTik = () => {
    if (!choice?.marketing || !tik || loaded.tik) return;
    loaded.tik = true;
    window.TiktokAnalyticsObject = "ttq";
    const q = window.ttq = [];
    q.methods = ["page","track","identify","instances","debug","on","off","once","ready","alias","group","enableCookie","disableCookie","holdConsent","grantConsent","revokeConsent"];
    q.setAndDefer = (target, method) => {
      target[method] = function () { target.push([method].concat(Array.from(arguments))); };
    };
    q.methods.forEach(m=>q.setAndDefer(q,m));
    q.instance = id => {
      const instance = q._i[id] || [];
      q.methods.forEach(m=>q.setAndDefer(instance,m));
      return instance;
    };
    const url = "https://analytics.tiktok.com/i18n/pixel/events.js";
    q._i = {[tik]:[]};
    q._i[tik]._u = url;
    q._t = {[tik]:Date.now()};
    q._o = {[tik]:{}};
    script(url + "?sdkid=" + encodeURIComponent(tik) + "&lib=ttq");
    q.page(); // Standard PageView. Do not use identify or enhanced data postback.
  };
  const boot = () => {
    tryRun(bootGoogle); tryRun(bootMeta); tryRun(bootTik);
  };
  const marketing = () => Boolean(choice?.marketing);
  const analytics = () => Boolean(choice?.analytics);
  const lead = () => {
    if (analytics() && loaded.ga) tryRun(()=>gtag("event","generate_lead",{send_to:ga}));
    if (marketing() && loaded.ads && label) tryRun(()=>gtag("event","conversion",{send_to:ad+"/"+label}));
    if (marketing() && loaded.meta) tryRun(()=>window.fbq("track","Lead"));
    if (marketing() && loaded.tik) tryRun(()=>window.ttq.track("Lead"));
  };
  const contact = channel => {
    if (!["phone","text","email"].includes(channel)) return;
    if (analytics() && loaded.ga) tryRun(()=>gtag("event","contact_click",{send_to:ga,channel}));
    if (marketing() && loaded.meta) tryRun(()=>window.fbq("trackCustom","ContactClick",{channel}));
    if (marketing() && loaded.tik) tryRun(()=>window.ttq.track("Contact",{description:channel+"_click"}));
    // A click is not a completed lead. Never send it as the primary Google Ads conversion.
  };
  window.eliteTracking = Object.freeze({lead});
  document.addEventListener("click",event=>{
    const anchor = event.target?.closest?.("a[href]");
    if (!anchor) return;
    const href = anchor.getAttribute("href") || "";
    if (href.startsWith("tel:")) contact("phone");
    else if (href.startsWith("sms:")) contact("text");
    else if (href.startsWith("mailto:")) contact("email");
  });

  const panel = document.getElementById("tracking-preferences");
  const prefs = document.getElementById("tracking-choices-link");
  const analyticsBox = document.getElementById("tracking-analytics");
  const marketingBox = document.getElementById("tracking-marketing");
  if (!panel || !prefs || !analyticsBox || !marketingBox) return;
  prefs.hidden=false;
  analyticsBox.disabled=!ga;
  marketingBox.disabled=!marketingAvailable;
  if (!ga) analyticsBox.closest("label").hidden=true;
  if (!marketingAvailable) marketingBox.closest("label").hidden=true;
  const open = () => {
    analyticsBox.checked=Boolean(choice?.analytics && ga);
    marketingBox.checked=Boolean(choice?.marketing && marketingAvailable);
    panel.hidden=false;
  };
  const save = (allowAnalytics, allowMarketing) => {
    const previous = choice;
    choice = {analytics:Boolean(allowAnalytics && ga), marketing:Boolean(allowMarketing && marketingAvailable),time:Date.now(),providers:providerSet};
    let saved=false;
    try { localStorage.setItem(consentKey,JSON.stringify(choice)); saved=true; } catch (_) {}
    panel.hidden=true;
    const reduces = Boolean(previous && ((previous.analytics && !choice.analytics) || (previous.marketing && !choice.marketing)));
    if (reduces) {
      if (loaded.google) tryRun(()=>gtag("consent","update",grant()));
      if (loaded.meta && !choice.marketing) tryRun(()=>window.fbq("consent","revoke"));
      if (loaded.tik && !choice.marketing) tryRun(()=>window.ttq.revokeConsent?.());
      // Remove first-party optional tracking cookies where this origin can do so.
      const remove = /^(?:_ga(?:_|$)|_gid$|_gcl_|_fbp$|_fbc$|_ttp$|ttcsid)/;
      document.cookie.split(";").forEach(item=>{
        const name=item.split("=")[0].trim();
        if (remove.test(name)) {
          const rest="=; Max-Age=0; Path=/; SameSite=Lax";
          document.cookie=name+rest;
          document.cookie=name+rest+"; Domain="+location.hostname;
        }
      });
      // Reload to remove loaded SDKs; preference text warns visitors of this.
      // If storage fails, the current page still stops all of our explicit events.
      if (saved) { location.reload(); return; }
    }
    boot();
  };
  document.getElementById("tracking-allow-all").addEventListener("click",()=>save(true,true));
  document.getElementById("tracking-reject-all").addEventListener("click",()=>save(false,false));
  document.getElementById("tracking-save").addEventListener("click",()=>save(analyticsBox.checked,marketingBox.checked));
  prefs.addEventListener("click",open);
  if (choice) boot(); else open();
})();