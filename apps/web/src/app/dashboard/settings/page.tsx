import { Settings } from "lucide-react";

export default function SettingsPage() {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-32 text-center">
      <Settings className="size-8 text-muted-foreground" />
      <h2 className="mt-4 text-lg font-medium">Settings</h2>
      <p className="mt-1 max-w-sm text-sm text-muted-foreground">
        API keys, SSH keys, provider credentials and webhooks. Coming soon.
      </p>
    </div>
  );
}
