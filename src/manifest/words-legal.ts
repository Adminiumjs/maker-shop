/**
 * The manifest's words for the legal duties (plan 83, B0; the Online Shop's OS-L words) in the seven
 * languages beside English, keyed by the English label as `labels.ts` looks
 * them up. Their own file, beside `words.ts`. Drafts until a native speaker
 * has read them.
 */
import type { Translation } from "./labels.ts";

export const LEGAL_WORDS: Record<string, Translation> = {
  "Terms of sale": { "de-DE": "Allgemeine Geschäftsbedingungen", "fr-FR": "Conditions générales de vente", "da-DK": "Salgsbetingelser", "cs-CZ": "Obchodní podmínky", "ar-EG": "شروط البيع", "zh-CN": "销售条款", "zh-TW": "銷售條款" },
  "Privacy": { "de-DE": "Datenschutz", "fr-FR": "Confidentialité", "da-DK": "Privatliv", "cs-CZ": "Ochrana soukromí", "ar-EG": "الخصوصية", "zh-CN": "隐私", "zh-TW": "隱私" },
  "Received at": { "de-DE": "Eingegangen am", "fr-FR": "Reçue le", "da-DK": "Modtaget den", "cs-CZ": "Přijato dne", "ar-EG": "تاريخ الاستلام", "zh-CN": "收到时间", "zh-TW": "收到時間" },
  "Legal texts": { "de-DE": "Rechtstexte", "fr-FR": "Textes juridiques", "da-DK": "Juridiske tekster", "cs-CZ": "Právní texty", "ar-EG": "النصوص القانونية", "zh-CN": "法律文本", "zh-TW": "法律文字" },
  "Cancellation": { "de-DE": "Widerruf", "fr-FR": "Rétractation", "da-DK": "Fortrydelse", "cs-CZ": "Odstoupení", "ar-EG": "انسحاب", "zh-CN": "撤销", "zh-TW": "撤銷" },
  "Cancellations": { "de-DE": "Widerrufe", "fr-FR": "Rétractations", "da-DK": "Fortrydelser", "cs-CZ": "Odstoupení", "ar-EG": "طلبات الانسحاب", "zh-CN": "撤销", "zh-TW": "撤銷" },
  "Cancellation received": { "de-DE": "Widerruf eingegangen", "fr-FR": "Rétractation reçue", "da-DK": "Fortrydelse modtaget", "cs-CZ": "Odstoupení přijato", "ar-EG": "تم استلام الانسحاب", "zh-CN": "已收到撤销", "zh-TW": "已收到撤銷" },
  "Checked": { "de-DE": "Geprüft", "fr-FR": "Vérifiée", "da-DK": "Tjekket", "cs-CZ": "Zkontrolováno", "ar-EG": "تمت المراجعة", "zh-CN": "已核对", "zh-TW": "已核對" },
  "Checked at": { "de-DE": "Geprüft am", "fr-FR": "Vérifiée le", "da-DK": "Tjekket den", "cs-CZ": "Zkontrolováno dne", "ar-EG": "تاريخ المراجعة", "zh-CN": "核对时间", "zh-TW": "核對時間" },
  "Checked by": { "de-DE": "Geprüft von", "fr-FR": "Vérifiée par", "da-DK": "Tjekket af", "cs-CZ": "Zkontroloval(a)", "ar-EG": "راجعه", "zh-CN": "核对人", "zh-TW": "核對人" },
  "E-mail for the receipt": { "de-DE": "E-Mail für die Bestätigung", "fr-FR": "E-mail pour l’accusé de réception", "da-DK": "E-mail til kvitteringen", "cs-CZ": "E-mail pro potvrzení", "ar-EG": "البريد الإلكتروني للإيصال", "zh-CN": "接收回执的邮箱", "zh-TW": "接收回執的電子郵件" },
  "EU consumer parts shown": { "de-DE": "EU-Verbraucherteile werden gezeigt", "fr-FR": "Mentions pour les consommateurs de l’UE affichées", "da-DK": "EU-forbrugerdele vises", "cs-CZ": "Části pro spotřebitele v EU zobrazeny", "ar-EG": "عرض أجزاء مستهلكي الاتحاد الأوروبي", "zh-CN": "显示欧盟消费者部分", "zh-TW": "顯示歐盟消費者部分" },
  "Legal notice": { "de-DE": "Impressum", "fr-FR": "Mentions légales", "da-DK": "Kontaktoplysninger og virksomhedsoplysninger", "cs-CZ": "Právní informace", "ar-EG": "البيانات القانونية", "zh-CN": "法律声明", "zh-TW": "法律聲明" },
  "Order number, as typed": { "de-DE": "Bestellnummer, wie eingegeben", "fr-FR": "Numéro de commande, tel que saisi", "da-DK": "Ordrenummer, som skrevet", "cs-CZ": "Číslo objednávky, jak bylo napsáno", "ar-EG": "رقم الطلب كما كُتب", "zh-CN": "订单号（按填写原样）", "zh-TW": "訂單編號（依填寫原樣）" },
  "Reference": { "de-DE": "Referenz", "fr-FR": "Référence", "da-DK": "Reference", "cs-CZ": "Číslo", "ar-EG": "المرجع", "zh-CN": "编号", "zh-TW": "編號" },
  "Sells to consumers in the EU": { "de-DE": "Verkauft an Verbraucher in der EU", "fr-FR": "Vend à des consommateurs dans l’UE", "da-DK": "Sælger til forbrugere i EU", "cs-CZ": "Prodává spotřebitelům v EU", "ar-EG": "يبيع للمستهلكين في الاتحاد الأوروبي", "zh-CN": "向欧盟消费者销售", "zh-TW": "向歐盟消費者銷售" },
  "Some items": { "de-DE": "Einige Artikel", "fr-FR": "Certains articles", "da-DK": "Nogle varer", "cs-CZ": "Některé položky", "ar-EG": "بعض السلع", "zh-CN": "部分商品", "zh-TW": "部分商品" },
  "Surface": { "de-DE": "Oberfläche", "fr-FR": "Surface", "da-DK": "Overflade", "cs-CZ": "Rozhraní", "ar-EG": "الواجهة", "zh-CN": "页面", "zh-TW": "頁面" },
  "The whole order": { "de-DE": "Die ganze Bestellung", "fr-FR": "Toute la commande", "da-DK": "Hele bestillingen", "cs-CZ": "Celá objednávka", "ar-EG": "الطلب بالكامل", "zh-CN": "整个订单", "zh-TW": "整筆訂單" },
  "What is cancelled": { "de-DE": "Was widerrufen wird", "fr-FR": "Ce qui est rétracté", "da-DK": "Hvad der fortrydes", "cs-CZ": "Od čeho se odstupuje", "ar-EG": "ما يُنسحب منه", "zh-CN": "撤销内容", "zh-TW": "撤銷內容" },
  "Which items, as typed": { "de-DE": "Welche Artikel, wie eingegeben", "fr-FR": "Quels articles, tel que saisi", "da-DK": "Hvilke varer, som skrevet", "cs-CZ": "Které položky, jak bylo napsáno", "ar-EG": "أي السلع كما كُتب", "zh-CN": "哪些商品（按填写原样）", "zh-TW": "哪些商品（依填寫原樣）" },
  "Withdrawal information": { "de-DE": "Widerrufsbelehrung", "fr-FR": "Informations sur la rétractation", "da-DK": "Oplysninger om fortrydelsesret", "cs-CZ": "Poučení o odstoupení od smlouvy", "ar-EG": "معلومات الانسحاب", "zh-CN": "撤销须知", "zh-TW": "撤銷須知" },
  "Legal texts version": { "de-DE": "Version der Rechtstexte", "fr-FR": "Version des textes juridiques", "da-DK": "Version af de juridiske tekster", "cs-CZ": "Verze právních textů", "ar-EG": "إصدار النصوص القانونية", "zh-CN": "法律文本版本", "zh-TW": "法律文字版本" },
  "Legal texts versions": { "de-DE": "Versionen der Rechtstexte", "fr-FR": "Versions des textes juridiques", "da-DK": "Versioner af de juridiske tekster", "cs-CZ": "Verze právních textů", "ar-EG": "إصدارات النصوص القانونية", "zh-CN": "法律文本版本", "zh-TW": "法律文字版本" },
  "Version": { "de-DE": "Version", "fr-FR": "Version", "da-DK": "Version", "cs-CZ": "Verze", "ar-EG": "الإصدار", "zh-CN": "版本", "zh-TW": "版本" },
  "Published": { "de-DE": "Veröffentlicht", "fr-FR": "Publiée", "da-DK": "Offentliggjort", "cs-CZ": "Zveřejněno", "ar-EG": "تاريخ النشر", "zh-CN": "发布时间", "zh-TW": "發布時間" },
  "Published by": { "de-DE": "Veröffentlicht von", "fr-FR": "Publiée par", "da-DK": "Offentliggjort af", "cs-CZ": "Zveřejnil(a)", "ar-EG": "نشره", "zh-CN": "发布人", "zh-TW": "發布人" },
  "Terms accepted": { "de-DE": "Akzeptierte Bedingungen", "fr-FR": "Conditions acceptées", "da-DK": "Accepterede betingelser", "cs-CZ": "Přijaté podmínky", "ar-EG": "الشروط المقبولة", "zh-CN": "已接受的条款", "zh-TW": "已接受的條款" },
  "Terms accepted at": { "de-DE": "Bedingungen akzeptiert am", "fr-FR": "Conditions acceptées le", "da-DK": "Betingelser accepteret den", "cs-CZ": "Podmínky přijaty dne", "ar-EG": "تاريخ قبول الشروط", "zh-CN": "接受条款时间", "zh-TW": "接受條款時間" },
  "Legal texts accepted at": { "de-DE": "Rechtstexte akzeptiert am", "fr-FR": "Textes juridiques acceptés le", "da-DK": "Juridiske tekster accepteret den", "cs-CZ": "Právní texty přijaty dne", "ar-EG": "تاريخ قبول النصوص القانونية", "zh-CN": "接受法律文本时间", "zh-TW": "接受法律文字時間" },
  "Legal texts taken for the shopper": { "de-DE": "Rechtstexte für den Kunden übernommen", "fr-FR": "Textes juridiques retenus pour le client", "da-DK": "Juridiske tekster valgt for kunden", "cs-CZ": "Právní texty převzaty za zákazníka", "ar-EG": "النصوص القانونية المعتمدة عن العميل", "zh-CN": "代顾客采用的法律文本", "zh-TW": "代顧客採用的法律文字" },
  "Held": { "de-DE": "Zurückgehalten", "fr-FR": "Retenu", "da-DK": "Tilbageholdt", "cs-CZ": "Pozdrženo", "ar-EG": "محتجز", "zh-CN": "已暂缓", "zh-TW": "已暫緩" },
  "Safety and maker": { "de-DE": "Sicherheit und Hersteller", "fr-FR": "Sécurité et fabricant", "da-DK": "Sikkerhed og producent", "cs-CZ": "Bezpečnost a výrobce", "ar-EG": "السلامة والصانع", "zh-CN": "安全与制造者", "zh-TW": "安全與製造者" },
};
