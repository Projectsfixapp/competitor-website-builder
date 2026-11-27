import { AuthDialog } from "@/components/AuthDialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import { Check, Download, Loader2, Server } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

type Offer = {
  kind: "onetime" | "care";
  available: boolean;
  amount: number | null;
  currency: string | null;
  interval: string | null;
  intervalCount: number | null;
  taxBehavior: string | null;
};

/** Stripe liefert Beträge in der kleinsten Einheit; die Nachkommastellen kommen aus der Währung (Intl), nicht aus einer Annahme. */
export function formatAmount(amount: number, currency: string): string {
  const nf = new Intl.NumberFormat("de-DE", { style: "currency", currency: currency.toUpperCase() });
  const digits = nf.resolvedOptions().maximumFractionDigits ?? 2;
  return nf.format(amount / 10 ** digits);
}

const INTERVALS: Record<string, [string, string]> = {
  day: ["täglich", "Tage"],
  week: ["wöchentlich", "Wochen"],
  month: ["monatlich", "Monate"],
  year: ["jährlich", "Jahre"],
};

function intervalLabel(interval: string | null, count: number | null): string {
  if (!interval) return "";
  const [single, plural] = INTERVALS[interval] ?? [interval, interval];
  return !count || count === 1 ? single : `alle ${count} ${plural}`;
}

function taxLabel(t: string | null): string {
  if (t === "inclusive") return " inkl. USt.";
  if (t === "exclusive") return " zzgl. USt.";
  return "";
}

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projectId: number;
  /** Ob für das Projekt ein kaufbarer Build existiert. */
  hasBuild: boolean;
}

export function PurchaseDialog({ open, onOpenChange, projectId, hasBuild }: Props) {
  const { isAuthenticated } = useAuth();
  const [authOpen, setAuthOpen] = useState(false);
  const [careConsent, setCareConsent] = useState(false);
  const offersQuery = trpc.site.offers.useQuery(undefined, { enabled: open, staleTime: 60_000 });
  const entQuery = trpc.site.entitlements.useQuery({ projectId }, { enabled: open });
  const checkout = trpc.site.checkout.useMutation({
    onSuccess: ({ url }) => {
      window.location.href = url;
    },
    onError: err => toast.error(err.message),
  });

  const connected = offersQuery.data?.connected === true;
  const ent = entQuery.data;
  const find = (k: Offer["kind"]) => offersQuery.data?.offers.find((o: Offer) => o.kind === k);

  const start = (offer: "onetime" | "care") => {
    if (!isAuthenticated) {
      setAuthOpen(true);
      return;
    }
    checkout.mutate({ projectId, offer });
  };

  const card = (
    kind: "onetime" | "care",
    title: string,
    text: string,
    icon: React.ReactNode,
    owned: boolean
  ) => {
    const o = find(kind);
    const priceOk = !!o?.available && o.amount !== null && !!o.currency;
    const price = priceOk
      ? `${formatAmount(o!.amount!, o!.currency!)}${taxLabel(o!.taxBehavior)}${
          kind === "care" ? ` ${intervalLabel(o!.interval, o!.intervalCount)}` : " einmalig"
        }`
      : null;
    const needsConsent = kind === "care";
    const disabled =
      owned || !connected || !priceOk || !hasBuild || checkout.isPending || (needsConsent && !careConsent);
    return (
      <div className="rounded-xl border border-border/60 bg-card p-4 flex flex-col gap-3">
        <div className="flex items-center gap-2 font-semibold text-sm">
          {icon} {title}
          {owned && (
            <Badge variant="secondary" className="ml-auto">
              <Check size={11} className="mr-1" /> aktiv
            </Badge>
          )}
        </div>
        <p className="text-xs text-muted-foreground flex-1">{text}</p>
        <div className="text-lg font-semibold">
          {offersQuery.isLoading ? "…" : price ?? <span className="text-sm text-muted-foreground">Preis nicht verfügbar</span>}
        </div>
        {needsConsent && !owned && (
          <label className="flex items-start gap-2 text-xs text-muted-foreground cursor-pointer">
            <Checkbox checked={careConsent} onCheckedChange={v => setCareConsent(v === true)} className="mt-0.5" />
            <span>Ich möchte ein laufendes Abonnement abschließen. Preis und Laufzeit sehe ich vor der Zahlung.</span>
          </label>
        )}
        <Button size="sm" disabled={disabled} onClick={() => start(kind)}>
          {checkout.isPending && checkout.variables?.offer === kind ? (
            <Loader2 size={13} className="mr-1.5 animate-spin" />
          ) : null}
          {owned ? "Gekauft" : kind === "onetime" ? "Einmalkauf wählen" : "Betreuung wählen"}
        </Button>
      </div>
    );
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Ihre Website freischalten</DialogTitle>
            <DialogDescription>
              Die Vorschau ist vollständig klickbar. Download oder Betreuung gibt es erst nach Zahlung.
            </DialogDescription>
          </DialogHeader>
          {!offersQuery.isLoading && !connected && (
            <div className="rounded-lg border border-amber-300 bg-amber-50 text-amber-800 text-xs px-3 py-2">
              Zahlung nicht verbunden. Der Kauf ist derzeit deaktiviert.
            </div>
          )}
          {!hasBuild && (
            <div className="rounded-lg border border-border/60 bg-secondary/50 text-xs px-3 py-2 text-muted-foreground">
              Für dieses Projekt gibt es noch keinen kaufbaren Build. Der Kauf wird möglich, sobald die neue Website erzeugt ist.
            </div>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            {card(
              "onetime",
              "Einmalkauf inkl. Download",
              "Sie erhalten genau diese Fassung als ZIP und veröffentlichen sie selbst bei einem Hoster Ihrer Wahl.",
              <Download size={15} />,
              !!ent?.download
            )}
            {card(
              "care",
              "Betreuung (gehostet)",
              "Wir hosten Ihre Website, spätere Änderungen laufen im Tool. Ohne Download der Dateien.",
              <Server size={15} />,
              !!ent?.care
            )}
          </div>
          {ent?.download && (
            <Button asChild variant="outline" size="sm" className="self-start">
              <a href={`/api/site/${projectId}/download`}>
                <Download size={13} className="mr-1.5" /> ZIP herunterladen
              </a>
            </Button>
          )}
        </DialogContent>
      </Dialog>
      <AuthDialog
        open={authOpen}
        onOpenChange={setAuthOpen}
        title="Melde dich an, um zu kaufen"
        description="Lege ein Konto an oder melde dich an. Danach geht es direkt zur Zahlung."
      />
    </>
  );
}
