/**
 * The manifest's words for the theme layer (the studio's Look screen and its
 * lists: the colours, the faces, the corners, the home page's sections, the
 * footer's lines and links, the pages in the nav) in the seven languages
 * beside English, keyed by the English label as `labels.ts` looks them up.
 * A face's name is its own in every language. Drafts until a native speaker
 * has read them.
 */
import type { Translation } from "./labels.ts";

/** A name kept as it is in every language: a typeface's. */
const same = (name: string): Translation => ({ "de-DE": name, "fr-FR": name, "da-DK": name, "cs-CZ": name, "ar-EG": name, "zh-CN": name, "zh-TW": name });

export const THEME_WORDS: Record<string, Translation> = {
  "Second accent": { "de-DE": "Zweite Akzentfarbe", "fr-FR": "Seconde couleur d’accent", "da-DK": "Anden accentfarve", "cs-CZ": "Druhá zvýrazňující barva", "ar-EG": "لون التمييز الثاني", "zh-CN": "第二强调色", "zh-TW": "第二強調色" },
  "Second accent, dark theme": { "de-DE": "Zweite Akzentfarbe, dunkles Design", "fr-FR": "Seconde couleur d’accent, thème sombre", "da-DK": "Anden accentfarve, mørkt tema", "cs-CZ": "Druhá zvýrazňující barva, tmavý motiv", "ar-EG": "لون التمييز الثاني، المظهر الداكن", "zh-CN": "第二强调色（深色主题）", "zh-TW": "第二強調色（深色主題）" },
  "Page background": { "de-DE": "Seitenhintergrund", "fr-FR": "Fond de page", "da-DK": "Sidebaggrund", "cs-CZ": "Pozadí stránky", "ar-EG": "خلفية الصفحة", "zh-CN": "页面背景", "zh-TW": "頁面背景" },
  "Page background, dark theme": { "de-DE": "Seitenhintergrund, dunkles Design", "fr-FR": "Fond de page, thème sombre", "da-DK": "Sidebaggrund, mørkt tema", "cs-CZ": "Pozadí stránky, tmavý motiv", "ar-EG": "خلفية الصفحة، المظهر الداكن", "zh-CN": "页面背景（深色主题）", "zh-TW": "頁面背景（深色主題）" },
  "Surface colour": { "de-DE": "Flächenfarbe", "fr-FR": "Couleur des surfaces", "da-DK": "Fladefarve", "cs-CZ": "Barva ploch", "ar-EG": "لون الأسطح", "zh-CN": "卡片底色", "zh-TW": "卡片底色" },
  "Surface colour, dark theme": { "de-DE": "Flächenfarbe, dunkles Design", "fr-FR": "Couleur des surfaces, thème sombre", "da-DK": "Fladefarve, mørkt tema", "cs-CZ": "Barva ploch, tmavý motiv", "ar-EG": "لون الأسطح، المظهر الداكن", "zh-CN": "卡片底色（深色主题）", "zh-TW": "卡片底色（深色主題）" },
  "Heading face": { "de-DE": "Schrift der Überschriften", "fr-FR": "Police des titres", "da-DK": "Skrift til overskrifter", "cs-CZ": "Písmo nadpisů", "ar-EG": "خط العناوين", "zh-CN": "标题字体", "zh-TW": "標題字型" },
  "Text face": { "de-DE": "Schrift des Texts", "fr-FR": "Police du texte", "da-DK": "Skrift til tekst", "cs-CZ": "Písmo textu", "ar-EG": "خط النص", "zh-CN": "正文字体", "zh-TW": "內文字型" },
  "Corners": { "de-DE": "Ecken", "fr-FR": "Coins", "da-DK": "Hjørner", "cs-CZ": "Rohy", "ar-EG": "الزوايا", "zh-CN": "圆角", "zh-TW": "圓角" },
  "Square": { "de-DE": "Eckig", "fr-FR": "Carrés", "da-DK": "Firkantede", "cs-CZ": "Hranaté", "ar-EG": "حادة", "zh-CN": "直角", "zh-TW": "直角" },
  "Slightly rounded": { "de-DE": "Leicht gerundet", "fr-FR": "Légèrement arrondis", "da-DK": "Let afrundede", "cs-CZ": "Mírně zaoblené", "ar-EG": "مستديرة قليلًا", "zh-CN": "小圆角", "zh-TW": "小圓角" },
  "Round": { "de-DE": "Rund", "fr-FR": "Ronds", "da-DK": "Runde", "cs-CZ": "Kulaté", "ar-EG": "مستديرة", "zh-CN": "大圆角", "zh-TW": "大圓角" },
  "Footer contact lines": { "de-DE": "Kontaktzeilen in der Fußzeile", "fr-FR": "Lignes de contact du pied de page", "da-DK": "Kontaktlinjer i sidefoden", "cs-CZ": "Kontaktní řádky v zápatí", "ar-EG": "أسطر التواصل في التذييل", "zh-CN": "页脚联系信息", "zh-TW": "頁尾聯絡資訊" },
  "Announcement shown": { "de-DE": "Hinweis anzeigen", "fr-FR": "Annonce affichée", "da-DK": "Meddelelse vises", "cs-CZ": "Zobrazit oznámení", "ar-EG": "عرض الإعلان", "zh-CN": "显示公告", "zh-TW": "顯示公告" },
  "Home section": { "de-DE": "Startseiten-Abschnitt", "fr-FR": "Section de la page d’accueil", "da-DK": "Forsidens afsnit", "cs-CZ": "Oddíl úvodní stránky", "ar-EG": "قسم الصفحة الرئيسية", "zh-CN": "首页板块", "zh-TW": "首頁區塊" },
  "Section": { "de-DE": "Abschnitt", "fr-FR": "Section", "da-DK": "Afsnit", "cs-CZ": "Oddíl", "ar-EG": "القسم", "zh-CN": "板块", "zh-TW": "區塊" },
  "Shown": { "de-DE": "Angezeigt", "fr-FR": "Affichée", "da-DK": "Vises", "cs-CZ": "Zobrazeno", "ar-EG": "معروض", "zh-CN": "显示", "zh-TW": "顯示" },
  "Hero": { "de-DE": "Titelbereich", "fr-FR": "Bandeau d’accueil", "da-DK": "Topbanner", "cs-CZ": "Úvodní pás", "ar-EG": "الواجهة", "zh-CN": "首屏", "zh-TW": "首屏" },
  "Featured pieces": { "de-DE": "Ausgewählte Stücke", "fr-FR": "Pièces mises en avant", "da-DK": "Udvalgte ting", "cs-CZ": "Vybrané kousky", "ar-EG": "قطع مختارة", "zh-CN": "精选作品", "zh-TW": "精選作品" },
  "Reasons to order": { "de-DE": "Gründe zu bestellen", "fr-FR": "Raisons de commander", "da-DK": "Grunde til at bestille", "cs-CZ": "Proč objednat", "ar-EG": "أسباب الطلب", "zh-CN": "下单理由", "zh-TW": "下單理由" },
  "Footer link": { "de-DE": "Link in der Fußzeile", "fr-FR": "Lien du pied de page", "da-DK": "Link i sidefoden", "cs-CZ": "Odkaz v zápatí", "ar-EG": "رابط في التذييل", "zh-CN": "页脚链接", "zh-TW": "頁尾連結" },
  "Footer links": { "de-DE": "Links in der Fußzeile", "fr-FR": "Liens du pied de page", "da-DK": "Links i sidefoden", "cs-CZ": "Odkazy v zápatí", "ar-EG": "روابط التذييل", "zh-CN": "页脚链接", "zh-TW": "頁尾連結" },
  "Label": { "de-DE": "Bezeichnung", "fr-FR": "Libellé", "da-DK": "Tekst", "cs-CZ": "Popisek", "ar-EG": "النص", "zh-CN": "文字", "zh-TW": "文字" },
  "Link address": { "de-DE": "Linkadresse", "fr-FR": "Adresse du lien", "da-DK": "Linkadresse", "cs-CZ": "Adresa odkazu", "ar-EG": "عنوان الرابط", "zh-CN": "链接地址", "zh-TW": "連結網址" },
  "Page in the nav": { "de-DE": "Seite in der Navigation", "fr-FR": "Page dans le menu", "da-DK": "Side i menuen", "cs-CZ": "Stránka v navigaci", "ar-EG": "صفحة في القائمة", "zh-CN": "导航中的页面", "zh-TW": "導覽中的頁面" },
  "Pages in the nav": { "de-DE": "Seiten in der Navigation", "fr-FR": "Pages dans le menu", "da-DK": "Sider i menuen", "cs-CZ": "Stránky v navigaci", "ar-EG": "الصفحات في القائمة", "zh-CN": "导航中的页面", "zh-TW": "導覽中的頁面" },
  "Page address": { "de-DE": "Adresse der Seite", "fr-FR": "Adresse de la page", "da-DK": "Sidens adresse", "cs-CZ": "Adresa stránky", "ar-EG": "عنوان الصفحة", "zh-CN": "页面地址", "zh-TW": "頁面網址" },
  "In the nav": { "de-DE": "In der Navigation", "fr-FR": "Dans le menu", "da-DK": "I menuen", "cs-CZ": "V navigaci", "ar-EG": "في القائمة", "zh-CN": "在导航中", "zh-TW": "在導覽中" },
  "In the footer": { "de-DE": "In der Fußzeile", "fr-FR": "Dans le pied de page", "da-DK": "I sidefoden", "cs-CZ": "V zápatí", "ar-EG": "في التذييل", "zh-CN": "在页脚中", "zh-TW": "在頁尾中" },
  "Manrope": same("Manrope"),
  "Nunito": same("Nunito"),
  "Pacifico": same("Pacifico"),
  "Fraunces": same("Fraunces"),
  "Libre Franklin": same("Libre Franklin"),
  "Bricolage Grotesque": same("Bricolage Grotesque"),
  "DM Sans": same("DM Sans"),
};
