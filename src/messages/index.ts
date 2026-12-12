/**
 * The banner's copy in six languages (en, es, fr, pt, ar, zh), plain objects an app can override
 * key by key: `getConsentMessages("fr", { body: "…" })`. Arabic is right-to-left (`consentDir`).
 */

export type ConsentMessages = {
  title: string
  body: string
  policy: string
  analytics: string
  analyticsLabel: string
  ads: string
  adsLabel: string
  reject: string
  choose: string
  save: string
  accept: string
}

export const CONSENT_LOCALES = ["en", "es", "fr", "pt", "ar", "zh"] as const
export type ConsentLocale = (typeof CONSENT_LOCALES)[number]

export const consentMessages: Readonly<Record<ConsentLocale, Readonly<ConsentMessages>>> = {
  en: {
    title: "Cookies",
    body: "Cookies needed to sign in, keep you secure and remember your preferences (such as your language) are always on. With your permission we also use analytics and advertising cookies.",
    policy: "Cookie policy",
    analytics: "Analytics",
    analyticsLabel: "Analytics cookies",
    ads: "Advertising",
    adsLabel: "Advertising cookies",
    reject: "Reject all",
    choose: "Settings",
    save: "Save choices",
    accept: "Accept all",
  },
  es: {
    title: "Cookies",
    body: "Las cookies necesarias para iniciar sesión, mantenerte seguro y recordar tus preferencias (como el idioma) están siempre activas. Con tu permiso, también usamos cookies de analítica y de publicidad.",
    policy: "Política de cookies",
    analytics: "Analítica",
    analyticsLabel: "Cookies de analítica",
    ads: "Publicidad",
    adsLabel: "Cookies de publicidad",
    reject: "Rechazar todo",
    choose: "Configuración",
    save: "Guardar opciones",
    accept: "Aceptar todo",
  },
  fr: {
    title: "Cookies",
    body: "Les cookies nécessaires pour vous connecter, vous protéger et mémoriser vos préférences (comme la langue) sont toujours actifs. Avec votre accord, nous utilisons aussi des cookies de mesure d’audience et de publicité.",
    policy: "Politique relative aux cookies",
    analytics: "Mesure d’audience",
    analyticsLabel: "Cookies de mesure d’audience",
    ads: "Publicité",
    adsLabel: "Cookies publicitaires",
    reject: "Tout refuser",
    choose: "Paramètres",
    save: "Enregistrer mes choix",
    accept: "Tout accepter",
  },
  pt: {
    title: "Cookies",
    body: "Os cookies necessários para entrar, manter você seguro e lembrar as suas preferências (como o idioma) ficam sempre ativos. Com a sua permissão, também usamos cookies de análise e de publicidade.",
    policy: "Política de cookies",
    analytics: "Análise",
    analyticsLabel: "Cookies de análise",
    ads: "Publicidade",
    adsLabel: "Cookies de publicidade",
    reject: "Recusar tudo",
    choose: "Configurações",
    save: "Salvar escolhas",
    accept: "Aceitar tudo",
  },
  ar: {
    title: "ملفات تعريف الارتباط",
    body: "ملفات تعريف الارتباط اللازمة لتسجيل الدخول والحفاظ على أمانك وتذكّر تفضيلاتك (مثل اللغة) مفعّلة دائمًا. وبإذنك نستخدم أيضًا ملفات تعريف ارتباط للتحليلات والإعلانات.",
    policy: "سياسة ملفات تعريف الارتباط",
    analytics: "التحليلات",
    analyticsLabel: "ملفات تعريف الارتباط للتحليلات",
    ads: "الإعلانات",
    adsLabel: "ملفات تعريف الارتباط للإعلانات",
    reject: "رفض الكل",
    choose: "الإعدادات",
    save: "حفظ الاختيارات",
    accept: "قبول الكل",
  },
  zh: {
    title: "Cookie",
    body: "登录、保障您安全以及记住您偏好（如语言）所必需的 Cookie 始终开启。经您允许，我们还会使用分析和广告 Cookie。",
    policy: "Cookie 政策",
    analytics: "分析",
    analyticsLabel: "分析 Cookie",
    ads: "广告",
    adsLabel: "广告 Cookie",
    reject: "全部拒绝",
    choose: "设置",
    save: "保存选择",
    accept: "全部接受",
  },
}

/** `pt-BR` → `pt`, `zh-Hans` → `zh`; English for anything else. */
export function consentLocale(locale: string | null | undefined): ConsentLocale {
  const base = (locale ?? "").toLowerCase().split(/[-_]/)[0] as ConsentLocale
  return CONSENT_LOCALES.includes(base) ? base : "en"
}

/** The text direction for a locale: `rtl` for Arabic. */
export function consentDir(locale: string | null | undefined): "ltr" | "rtl" {
  return consentLocale(locale) === "ar" ? "rtl" : "ltr"
}

/** The messages for a locale, with the app's overrides on top. */
export function getConsentMessages(locale: string | null | undefined, overrides: Partial<ConsentMessages> = {}): ConsentMessages {
  return { ...consentMessages[consentLocale(locale)], ...overrides }
}
