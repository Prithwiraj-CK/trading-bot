
"use client";

import { trpc } from "@/lib/trpc";
import { formatDistanceToNow } from "date-fns";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";

export interface SelectedSignal {
  symbol: string;
  signalId: string;
  content: string;
}

interface SignalFeedProps {
  onSelectSignal: (signal: SelectedSignal) => void;
  selectedSignalId?: string;
}

export function SignalFeed({ onSelectSignal, selectedSignalId }: SignalFeedProps) {
  const { data: signals, isLoading } = trpc.signals.list.useQuery(
    { limit: 50 },
    {
      refetchInterval: 10000, // Poll every 10s
    }
  );

  return (
    <Card className="h-[600px] w-full flex flex-col">
      <CardHeader>
        <CardTitle>Live Signals</CardTitle>
      </CardHeader>
      <CardContent className="flex-1 p-0 overflow-hidden">
        <ScrollArea className="h-full">
          <div className="flex flex-col gap-2 p-4 pt-0">
            {isLoading && (
              <>
                <Skeleton className="h-20 w-full" />
                <Skeleton className="h-20 w-full" />
                <Skeleton className="h-20 w-full" />
              </>
            )}

            {signals?.map((signal) => (
              <div
                key={signal.id}
                className={`flex flex-col gap-2 p-3 border rounded-lg hover:bg-muted/50 cursor-pointer transition-colors ${
                  selectedSignalId === signal.id ? "ring-2 ring-primary bg-muted/50" : ""
                }`}
                onClick={() =>
                  onSelectSignal({
                    symbol: signal.symbol,
                    signalId: signal.id,
                    content: signal.content,
                  })
                }
              >
                <div className="flex items-center justify-between">
                  <Badge variant="outline" className="font-bold">
                    ${signal.symbol}
                  </Badge>
                  <span className="text-xs text-muted-foreground">
                    {formatDistanceToNow(new Date(signal.timestamp), {
                      addSuffix: true,
                    })}
                  </span>
                </div>
                <p className="text-sm text-muted-foreground line-clamp-2">
                  {signal.content}
                </p>
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <span>{signal.source}</span>
                </div>
              </div>
            ))}

            {signals?.length === 0 && (
              <div className="text-center text-muted-foreground py-8">
                No signals found yet.
              </div>
            )}
          </div>
        </ScrollArea>
      </CardContent>
    </Card>
  );
}
