import { useRef, useState } from "react";
import { Camera, Images, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { fileToPhoto } from "@/lib/photo";

/** Gallery + Camera buttons. Calls onPick with a small square photo. */
export function PhotoPicker({
  onPick,
  disabled,
}: {
  onPick: (photo: string) => void | Promise<void>;
  disabled?: boolean;
}) {
  const galleryRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  async function handle(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setBusy(true);
    try {
      await onPick(await fileToPhoto(file));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Photo upload zala nahi.");
    } finally {
      setBusy(false);
    }
  }

  const off = disabled || busy;
  return (
    <div className="grid grid-cols-2 gap-2">
      <input
        ref={galleryRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handle}
        data-testid="photo-gallery-input"
      />
      <input
        ref={cameraRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={handle}
      />
      <Button type="button" variant="soft" disabled={off} onClick={() => galleryRef.current?.click()}>
        {busy ? <Loader2 className="animate-spin" /> : <Images />} Gallery
      </Button>
      <Button type="button" variant="soft" disabled={off} onClick={() => cameraRef.current?.click()}>
        <Camera /> Camera
      </Button>
    </div>
  );
}
