import { useEffect, useState } from "react";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { isIos, isStandalone, promptInstall, useInstallState } from "@/hooks/use-install";
import { useT } from "@/lib/lang";

/** Big "APP INSTALL KARA" button; hidden once the app runs from the home screen. */
export function InstallButton() {
  const t = useT();
  const state = useInstallState();
  const [hidden, setHidden] = useState(false);
  const [help, setHelp] = useState(false);
  const [ios, setIos] = useState(false);

  useEffect(() => {
    setHidden(isStandalone());
    setIos(isIos());
  }, []);

  if (hidden || state === "installed") return null;

  async function install() {
    if (!(await promptInstall())) setHelp(true);
  }

  return (
    <>
      <Button size="xl" variant="success" className="w-full shadow-card" onClick={install} data-testid="install-button">
        <Download /> {t("APP INSTALL KARA")}
      </Button>
      <Dialog open={help} onOpenChange={setHelp}>
        <DialogContent className="max-w-sm rounded-2xl">
          <DialogHeader>
            <DialogTitle>{t("App Install kase karayche?")}</DialogTitle>
            <DialogDescription>{t("Play Store chi garaj nahi. Khalil 2 steps kara:")}</DialogDescription>
          </DialogHeader>
          <ol className="list-decimal space-y-2 pl-5 text-sm">
            {ios ? (
              <>
                <li>{t("Safari madhe khali Share button daba.")}</li>
                <li>{t("\"Add to Home Screen\" nivda ani Add daba.")}</li>
              </>
            ) : (
              <>
                <li>{t("Chrome madhe var ujvikade 3 dots (⋮) daba.")}</li>
                <li>{t("\"Install app\" kinva \"Add to Home screen\" nivda ani Install daba.")}</li>
              </>
            )}
          </ol>
          <p className="text-xs text-muted-foreground">{t("Install zalyavar app cha icon mobile chya Home Screen var disel.")}</p>
        </DialogContent>
      </Dialog>
    </>
  );
}
