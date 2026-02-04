"use client";

import { useState } from "react";
import { SignalFeed, type SelectedSignal } from "@/components/feed/signal-feed";
import { TradeForm } from "@/components/trade/trade-form";
import { UserMenu } from "@/components/auth/user-menu";

export default function Home() {
  const [selectedSignal, setSelectedSignal] = useState<SelectedSignal | null>(null);

  const handleSelectSignal = (signal: SelectedSignal) => {
    setSelectedSignal(signal);
  };

  return (
    <main className="flex min-h-screen flex-col items-center p-8 lg:p-24 bg-background">
      <div className="z-10 w-full max-w-5xl items-center justify-between font-mono text-sm lg:flex mb-8">
        <h1 className="text-4xl font-bold tracking-tight">TradeBot Dashboard</h1>
        <UserMenu />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 w-full max-w-5xl">
        <div className="flex flex-col gap-4">
          <h2 className="text-2xl font-semibold">Live Feed from X</h2>
          <SignalFeed
            onSelectSignal={handleSelectSignal}
            selectedSignalId={selectedSignal?.signalId}
          />
        </div>

        <div className="flex flex-col gap-4">
          <h2 className="text-2xl font-semibold">Trade Execution</h2>
          <div className="sticky top-8">
            <TradeForm
              initialSymbol={selectedSignal?.symbol || ""}
              signalId={selectedSignal?.signalId}
            />
          </div>
        </div>
      </div>
    </main>
  );
}
