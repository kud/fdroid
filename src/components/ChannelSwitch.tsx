import Link from "next/link";
import type { RepoChannel } from "@/lib/repo";

interface ChannelSwitchProps {
  active: RepoChannel;
  betaAvailable: boolean;
}

export function ChannelSwitch({ active, betaAvailable }: ChannelSwitchProps) {
  return (
    <nav className="channel-switch" aria-label="Release channel">
      <Link
        href="/"
        className={`channel-tab${active === "stable" ? " channel-tab-active" : ""}`}
        aria-current={active === "stable" ? "page" : undefined}
      >
        Stable
        <span className="channel-sub">Recommended</span>
      </Link>
      <Link
        href="/beta"
        className={`channel-tab${active === "beta" ? " channel-tab-active" : ""}`}
        aria-current={active === "beta" ? "page" : undefined}
      >
        Beta
        <span className="channel-sub">
          {betaAvailable ? "Preview builds" : "Coming soon"}
        </span>
      </Link>
    </nav>
  );
}
