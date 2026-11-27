import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { trpc } from "@/lib/trpc";
import { Loader2, RefreshCw } from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";

export type DeviceMode = "desktop" | "tablet" | "mobile";

const DEVICE_SIZE: Record<Exclude<DeviceMode, "desktop">, { w: number; h: number }> = {
  tablet: { w: 820, h: 1100 },
  mobile: { w: 390, h: 844 },
};

/** Token läuft nach 30 min ab (Server); wir holen 5 min vorher einen neuen. */
const RENEW_BEFORE_MS = 5 * 60 * 1000;

/** Radix-Select erlaubt keinen leeren Wert; die Startseite ("") bekommt einen Platzhalter. */
const HOME = "__home";
const routeToPath = (route: string) => (route ? `${route}/` : "");
const pathToRoute = (path: string) => path.replace(/index\.html$/, "").replace(/\/+$/, "");

interface Props {
  projectId: number;
  device: DeviceMode;
  /** Erhöhen, um die Vorschau neu zu laden (z. B. nach Chat-Änderung). */
  reloadKey?: number;
  onPurchaseClick: () => void;
}

/**
 * Zeigt die Website über den Preview-Gateway in einem iframe mit `sandbox="allow-scripts"` OHNE allow-same-origin
 * (opake Origin: kein Zugriff auf App-Cookies, localStorage oder die App selbst). Navigation und Animation laufen im iframe.
 */
export function SitePreview({ projectId, device, reloadKey = 0, onPurchaseClick }: Props) {
  const preview = trpc.site.previewUrl.useQuery(
    { projectId },
    { refetchOnWindowFocus: false, staleTime: 0, refetchOnMount: "always" }
  );
  const utils = trpc.useUtils();
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const currentRoute = useRef("");
  const [route, setRoute] = useState("");
  const [frameSrc, setFrameSrc] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [scale, setScale] = useState(1);

  const data = preview.data && preview.data.kind !== "none" ? preview.data : null;
  const baseUrl = data?.url ?? null;

  // Neuer Token (Erstladung, Erneuerung, Reload): gleiche Seite unter neuem Token öffnen.
  useEffect(() => {
    if (!baseUrl) return;
    setLoading(true);
    setFrameSrc(`${baseUrl}${routeToPath(currentRoute.current)}`);
  }, [baseUrl, reloadKey]);

  // Reload von außen: frischen Token holen.
  useEffect(() => {
    if (reloadKey > 0) void utils.site.previewUrl.invalidate({ projectId });
  }, [reloadKey, projectId, utils]);

  // Token-Erneuerung vor Ablauf
  useEffect(() => {
    if (!data) return;
    const wait = Math.max(10_000, data.expiresAt - Date.now() - RENEW_BEFORE_MS);
    const t = setTimeout(() => void preview.refetch(), wait);
    return () => clearTimeout(t);
  }, [data?.expiresAt]); // eslint-disable-line react-hooks/exhaustive-deps

  // Aktuelle Seite aus dem iframe (nur von GENAU diesem Fenster akzeptieren)
  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.source !== iframeRef.current?.contentWindow) return;
      const msg = e.data as { type?: string; path?: unknown } | null;
      if (msg?.type !== "pv:nav" || typeof msg.path !== "string") return;
      const r = pathToRoute(msg.path);
      currentRoute.current = r;
      setRoute(r);
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  // Skalierung: Tablet/Mobil auf die verfügbare Fläche einpassen
  useLayoutEffect(() => {
    const el = hostRef.current;
    if (!el || device === "desktop") {
      setScale(1);
      return;
    }
    const size = DEVICE_SIZE[device];
    const compute = () => {
      const s = Math.min(1, (el.clientWidth - 32) / size.w, (el.clientHeight - 32) / size.h);
      setScale(s > 0 ? s : 1);
    };
    compute();
    const ro = new ResizeObserver(compute);
    ro.observe(el);
    return () => ro.disconnect();
  }, [device]);

  const goTo = useCallback(
    (r: string) => {
      if (!baseUrl) return;
      currentRoute.current = r;
      setRoute(r);
      setLoading(true);
      setFrameSrc(`${baseUrl}${routeToPath(r)}`);
    },
    [baseUrl]
  );

  if (preview.isLoading) {
    return (
      <div className="h-full flex items-center justify-center">
        <Loader2 className="animate-spin text-muted-foreground" size={22} />
      </div>
    );
  }
  if (!data) {
    return (
      <div className="h-full flex items-center justify-center text-sm text-muted-foreground">
        {preview.error ? preview.error.message : "Für dieses Projekt gibt es noch keine Vorschau."}
      </div>
    );
  }

  const size = device === "desktop" ? null : DEVICE_SIZE[device];
  const routes = data.routes.length > 0 ? data.routes : [""];
  const routeLabel = (r: string) => (r === "" ? "Startseite" : `/${r}`);

  return (
    <div className="h-full flex flex-col">
      <div className="flex items-center gap-2 px-3 py-2 bg-card border-b border-border/40 shrink-0">
        <Select
          value={routes.includes(route) ? (route === "" ? HOME : route) : undefined}
          onValueChange={v => goTo(v === HOME ? "" : v)}
        >
          <SelectTrigger className="h-8 w-56 text-xs">
            <SelectValue placeholder="Seite wählen" />
          </SelectTrigger>
          <SelectContent>
            {routes.map(r => (
              <SelectItem key={r || HOME} value={r === "" ? HOME : r} className="text-xs">
                {routeLabel(r)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button size="sm" variant="ghost" className="h-8 px-2 text-muted-foreground" onClick={() => goTo(route)} title="Neu laden">
          <RefreshCw size={13} />
        </Button>
        <span className="text-[11px] text-muted-foreground hidden sm:inline">
          Vorschau: alle Seiten klickbar, Download erst nach Kauf
        </span>
        <Button size="sm" className="ml-auto h-8 text-xs" onClick={onPurchaseClick}>
          Website freischalten
        </Button>
      </div>

      <div ref={hostRef} className="flex-1 min-h-0 overflow-hidden bg-secondary/30 relative flex justify-center items-start">
        {loading && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <Loader2 className="animate-spin text-muted-foreground" size={22} />
          </div>
        )}
        {frameSrc && (
          <div
            style={
              size
                ? { width: size.w * scale, height: size.h * scale, marginTop: 16 }
                : { width: "100%", height: "100%" }
            }
          >
            <iframe
              ref={iframeRef}
              src={frameSrc}
              onLoad={() => setLoading(false)}
              title="Website-Vorschau"
              // allow-scripts OHNE allow-same-origin: opake Origin, kein Zugriff auf Cookies/Storage/DOM der App.
              // Kein allow-forms, kein allow-popups, kein allow-top-navigation: Formulare und Fremdnavigation sind gesperrt.
              sandbox="allow-scripts"
              referrerPolicy="no-referrer"
              className="bg-white border-0"
              style={
                size
                  ? {
                      width: size.w,
                      height: size.h,
                      transform: `scale(${scale})`,
                      transformOrigin: "top left",
                      borderRadius: 12,
                      boxShadow: "0 8px 30px rgba(0,0,0,.18)",
                    }
                  : { width: "100%", height: "100%" }
              }
            />
          </div>
        )}
      </div>
    </div>
  );
}
