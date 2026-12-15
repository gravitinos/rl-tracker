import { POTETO_PHRASES, type PotetoPhraseId } from "@/lib/poteto";
import { cn } from "@/lib/utils";

/** A verified @poteto phrase, linked to the post it comes from. */
export function PotetoPhrase({ id, className }: { id: PotetoPhraseId; className?: string }) {
  const phrase = POTETO_PHRASES[id];
  return (
    <a
      href={phrase.url}
      target="_blank"
      rel="noreferrer"
      className={cn(
        "decoration-dotted underline-offset-4 transition-colors hover:text-foreground hover:underline",
        className,
      )}
      title="@poteto on X"
    >
      “{phrase.text}”
    </a>
  );
}
