/**
 * The manifest's words for the shop's home page and its announcement (Settings
 * and a product's "Featured on the home page") in the seven languages beside
 * English, keyed by the English label as `labels.ts` looks them up. Their own
 * file, beside `words.ts`. Drafts until a native speaker has read them.
 */
import type { Translation } from "./labels.ts";

export const HOME_WORDS: Record<string, Translation> = {
  "Home sections": { "de-DE": "Startseiten-Abschnitte", "fr-FR": "Sections de la page d’accueil", "da-DK": "Forsidens afsnit", "cs-CZ": "Oddíly úvodní stránky", "ar-EG": "أقسام الصفحة الرئيسية", "zh-CN": "首页板块", "zh-TW": "首頁區塊" },
  "Announcement": { "de-DE": "Hinweis", "fr-FR": "Annonce", "da-DK": "Meddelelse", "cs-CZ": "Oznámení", "ar-EG": "الإعلان", "zh-CN": "公告", "zh-TW": "公告" },
  "Announcement link": { "de-DE": "Link im Hinweis", "fr-FR": "Lien de l’annonce", "da-DK": "Link i meddelelsen", "cs-CZ": "Odkaz v oznámení", "ar-EG": "رابط الإعلان", "zh-CN": "公告链接", "zh-TW": "公告連結" },
  "Announcement link label": { "de-DE": "Text des Links im Hinweis", "fr-FR": "Texte du lien de l’annonce", "da-DK": "Tekst på linket i meddelelsen", "cs-CZ": "Text odkazu v oznámení", "ar-EG": "نص رابط الإعلان", "zh-CN": "公告链接文字", "zh-TW": "公告連結文字" },
  "Home heading": { "de-DE": "Überschrift der Startseite", "fr-FR": "Titre de la page d’accueil", "da-DK": "Forsidens overskrift", "cs-CZ": "Nadpis úvodní stránky", "ar-EG": "عنوان الصفحة الرئيسية", "zh-CN": "首页标题", "zh-TW": "首頁標題" },
  "Home line": { "de-DE": "Satz unter der Überschrift", "fr-FR": "Phrase sous le titre", "da-DK": "Linje under overskriften", "cs-CZ": "Věta pod nadpisem", "ar-EG": "السطر تحت العنوان", "zh-CN": "标题下的一句话", "zh-TW": "標題下的一句話" },
  "Home picture": { "de-DE": "Bild der Startseite", "fr-FR": "Image de la page d’accueil", "da-DK": "Forsidens billede", "cs-CZ": "Obrázek úvodní stránky", "ar-EG": "صورة الصفحة الرئيسية", "zh-CN": "首页图片", "zh-TW": "首頁圖片" },
  "Home picture description": { "de-DE": "Beschreibung des Startseiten-Bilds", "fr-FR": "Description de l’image d’accueil", "da-DK": "Beskrivelse af forsidens billede", "cs-CZ": "Popis obrázku úvodní stránky", "ar-EG": "وصف صورة الصفحة الرئيسية", "zh-CN": "首页图片说明", "zh-TW": "首頁圖片說明" },
  "Story title": { "de-DE": "Titel der Geschichte", "fr-FR": "Titre de l’histoire", "da-DK": "Historiens titel", "cs-CZ": "Nadpis příběhu", "ar-EG": "عنوان القصة", "zh-CN": "故事标题", "zh-TW": "故事標題" },
  "Story": { "de-DE": "Geschichte", "fr-FR": "Histoire", "da-DK": "Historie", "cs-CZ": "Příběh", "ar-EG": "القصة", "zh-CN": "故事", "zh-TW": "故事" },
  "Story picture": { "de-DE": "Bild zur Geschichte", "fr-FR": "Image de l’histoire", "da-DK": "Billede til historien", "cs-CZ": "Obrázek k příběhu", "ar-EG": "صورة القصة", "zh-CN": "故事图片", "zh-TW": "故事圖片" },
  "Story picture description": { "de-DE": "Beschreibung des Bilds zur Geschichte", "fr-FR": "Description de l’image de l’histoire", "da-DK": "Beskrivelse af billedet til historien", "cs-CZ": "Popis obrázku k příběhu", "ar-EG": "وصف صورة القصة", "zh-CN": "故事图片说明", "zh-TW": "故事圖片說明" },
  "Featured on the home page": { "de-DE": "Auf der Startseite gezeigt", "fr-FR": "Mise en avant sur l’accueil", "da-DK": "Vist på forsiden", "cs-CZ": "Zobrazit na úvodní stránce", "ar-EG": "معروض في الصفحة الرئيسية", "zh-CN": "在首页展示", "zh-TW": "在首頁展示" },
};
