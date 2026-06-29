import { Sparkles } from "lucide-react";

export default function InferencePage() {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-32 text-center">
      <Sparkles className="size-8 text-muted-foreground" />
      <h2 className="mt-4 text-lg font-medium">Inference playground</h2>
      <p className="mt-1 max-w-sm text-sm text-muted-foreground">
        OpenAI-compatible chat, model catalog and per-token usage. Coming soon.
      </p>
    </div>
  );
}
