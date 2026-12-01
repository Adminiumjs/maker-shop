/**
 * One of the owner's pages, at `/p/<address>`, inside the shop's header and
 * footer and in the look the shop wears.
 *
 * A Landing page the owner made on the dashboard, as Adminium serves it to
 * this install (`_pages/`), drawn by the skin kit's page renderer; where there
 * is none at that address, the worn skin's own page of that address; else the
 * shop's "that page isn't here". The Landing page wins: the owner can switch
 * it off to show the skin's. The kit checks every document again before it
 * draws it, draws text as text, and takes pictures and links only through
 * the shop (`pictureUrl`, `renderLink`).
 */
import { PageView, SkinPage } from "@adminiumjs/skin-kit/react";
import "@adminiumjs/skin-kit/page.css";
import {
  Calendar,
  Check,
  Clock,
  Heart,
  Leaf,
  Lock,
  Mail,
  MapPin,
  Move,
  Phone,
  ShieldCheck,
  Sparkles,
  Star,
  ThumbsUp,
  Truck,
  Users,
  VolumeX,
  Wind,
  Wrench,
  Zap,
  type LucideProps,
} from "lucide-react";
import { useContext, useEffect, useState, type ComponentType, type ReactNode } from "react";

import { useI18n } from "../../i18n/index.tsx";
import type { ServedPage } from "../port.ts";
import { LookContext } from "../skin/hosts.tsx";
import { renderLink } from "../skin/kit.tsx";
import { pageRoute } from "../skin/routes.ts";
import { useShop } from "../store.ts";
import { MissingScreen } from "./Pages.tsx";

/** A page's feature icons: the kit's closed list, each one of the shop's own. */
const PAGE_ICONS: Readonly<Record<string, ComponentType<LucideProps>>> = {
  check: Check,
  star: Star,
  heart: Heart,
  "shield-check": ShieldCheck,
  clock: Clock,
  calendar: Calendar,
  "map-pin": MapPin,
  phone: Phone,
  mail: Mail,
  truck: Truck,
  leaf: Leaf,
  sparkles: Sparkles,
  zap: Zap,
  wind: Wind,
  "volume-x": VolumeX,
  move: Move,
  users: Users,
  wrench: Wrench,
  "thumbs-up": ThumbsUp,
  lock: Lock,
};

function pageIcon(name: string, className: string | undefined): ReactNode {
  const Icon = PAGE_ICONS[name];
  return Icon === undefined ? null : (
    <span className={className}>
      <Icon size={20} aria-hidden="true" />
    </span>
  );
}

/** The kit's page document, from a served page: its title, description, picture and blocks. */
export function documentOf(page: ServedPage): Record<string, unknown> {
  return { v: 1, title: page.title, description: page.description, ...(page.picture === undefined ? {} : { picture: page.picture }), blocks: page.blocks };
}

/** A picture's address as the read gave it: only a path on this site, which the kit checks again. */
const sitePath = (url: string | undefined): string | null => (url !== undefined && url.startsWith("/") && !url.startsWith("//") ? url : null);

type Read = { address: string; state: "reading" } | { address: string; state: "found"; page: ServedPage } | { address: string; state: "none" };

export function PageScreen() {
  const { t } = useI18n();
  const address = useShop((s) => (s.view === "page" ? s.productCode : null)) ?? "";
  const port = useShop((s) => s.port);
  const { ownTab = true } = useContext(LookContext);
  const [read, setRead] = useState<Read>({ address, state: "reading" });

  useEffect(() => {
    let live = true;
    setRead({ address, state: "reading" });
    const pages = port?.pages?.() ?? null;
    if (pages === null) {
      setRead({ address, state: "none" });
      return;
    }
    void pages.page(address).then((page) => {
      if (live) setRead(page === null ? { address, state: "none" } : { address, state: "found", page });
    });
    return () => {
      live = false;
    };
  }, [address, port]);

  // The page's title in the tab while it shows, where the tab is the shop's own.
  const title = read.state === "found" && read.address === address ? read.page.title : null;
  useEffect(() => {
    if (!ownTab || title === null) return;
    const before = document.title;
    document.title = title;
    return () => {
      document.title = before;
    };
  }, [title, ownTab]);

  if (read.address !== address || read.state === "reading") {
    return (
      <div className="sh-loading" aria-busy="true">
        <span className="sh-sr">{t("shop.loading")}</span>
        <div className="sh-skel sh-skel--title" />
      </div>
    );
  }
  const missing = <MissingScreen />;
  if (read.state === "none") {
    // No Landing page here: the worn skin's own page of this address, if it has one.
    return (
      <div className="sh-screen sh-owner-page">
        <SkinPage address={address} fallback={missing} />
      </div>
    );
  }
  const page = read.page;
  return (
    <div className="sh-screen sh-owner-page">
      <PageView
        page={documentOf(page)}
        kind="served"
        language={page.language}
        dir={page.dir}
        pictureUrl={(file) => sitePath(page.pictures[file])}
        pageRoute={(key) => {
          const to = page.links[key];
          return typeof to === "string" ? pageRoute(to) : null;
        }}
        renderLink={renderLink}
        renderIcon={pageIcon}
        fallback={missing}
      />
    </div>
  );
}
