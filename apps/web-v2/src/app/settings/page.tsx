"use client";

import { useState } from "react";
import { useSession } from "@/lib/auth-client";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { UserMenu } from "@/components/auth/user-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import Link from "next/link";

export default function SettingsPage() {
  const { data: session, isPending: isSessionLoading } = useSession();
  const [provider, setProvider] = useState<"alpaca">("alpaca");
  const [accountId, setAccountId] = useState("");
  const [accountType, setAccountType] = useState<"LIVE" | "SIM">("LIVE");
  const [accessToken, setAccessToken] = useState("");
  const [refreshToken, setRefreshToken] = useState("");
  const [username, setUsername] = useState("");
  const [baseUrl, setBaseUrl] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [credentialToDelete, setCredentialToDelete] = useState<string | null>(null);

  // Fetch existing credentials
  const { data: credentialsData, refetch: refetchCredentials } = trpc.userSettings.hasApiCredentials.useQuery(
    {},
    { enabled: !!session?.user }
  );

  // Save credentials mutation
  const saveCredentialsMutation = trpc.userSettings.saveApiCredentials.useMutation({
    onSuccess: () => {
      setMessage({ type: "success", text: "Credentials saved successfully!" });
      setAccessToken("");
      setRefreshToken("");
      refetchCredentials();
    },
    onError: (error) => {
      setMessage({ type: "error", text: error.message });
    },
    onSettled: () => {
      setIsSaving(false);
    },
  });

  // Delete credentials mutation
  const deleteCredentialsMutation = trpc.userSettings.deleteApiCredentials.useMutation({
    onSuccess: () => {
      setMessage({ type: "success", text: "Credentials deleted!" });
      refetchCredentials();
    },
    onError: (error) => {
      setMessage({ type: "error", text: error.message });
    },
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setMessage(null);

    saveCredentialsMutation.mutate({
      provider,
      accessToken,
      refreshToken: refreshToken || undefined,
      accountId: accountId || undefined,
      accountType: accountType || undefined,
      username: username || undefined,
      baseUrl: baseUrl || undefined,
    });
  };

  const handleDeleteClick = (credentialId: string) => {
    setCredentialToDelete(credentialId);
    setDeleteDialogOpen(true);
  };

  const handleDeleteConfirm = () => {
    if (credentialToDelete) {
      deleteCredentialsMutation.mutate({ credentialId: credentialToDelete });
      setDeleteDialogOpen(false);
      setCredentialToDelete(null);
    }
  };

  if (isSessionLoading) {
    return (
      <main className="flex min-h-screen flex-col items-center p-8 lg:p-24 bg-background">
        <div className="animate-pulse">Loading...</div>
      </main>
    );
  }

  if (!session?.user) {
    return (
      <main className="flex min-h-screen flex-col items-center p-8 lg:p-24 bg-background">
        <Card className="w-full max-w-md">
          <CardHeader>
            <CardTitle>Sign in Required</CardTitle>
            <CardDescription>Please sign in to access settings</CardDescription>
          </CardHeader>
          <CardContent>
            <Link href="/">
              <Button className="w-full">Go to Home</Button>
            </Link>
          </CardContent>
        </Card>
      </main>
    );
  }

  return (
    <main className="flex min-h-screen flex-col items-center p-8 lg:p-24 bg-background">
      <div className="z-10 w-full max-w-3xl items-center justify-between font-mono text-sm lg:flex mb-8">
        <div className="flex items-center gap-4">
          <Link href="/" className="text-muted-foreground hover:text-foreground">
            ← Back
          </Link>
          <h1 className="text-3xl font-bold tracking-tight">Settings</h1>
        </div>
        <UserMenu />
      </div>

      <div className="w-full max-w-3xl space-y-6">
        {/* Existing Accounts */}
        {credentialsData?.accounts && credentialsData.accounts.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle>Connected Accounts</CardTitle>
              <CardDescription>Your linked broker accounts</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {credentialsData.accounts.map((account) => (
                <div
                  key={account.id}
                  className="flex items-center justify-between p-3 border rounded-lg"
                >
                  <div className="flex items-center gap-3">
                    <Badge variant={account.accountType === "LIVE" ? "default" : "secondary"}>
                      {account.accountType}
                    </Badge>
                    <div>
                      <div className="font-medium capitalize">{account.provider}</div>
                      <div className="text-sm text-muted-foreground">
                        Account: {account.accountId}
                        {account.username && ` (${account.username})`}
                      </div>
                    </div>
                  </div>
                  <Button
                    variant="destructive"
                    size="sm"
                    onClick={() => handleDeleteClick(account.id)}
                    disabled={deleteCredentialsMutation.isPending}
                  >
                    Remove
                  </Button>
                </div>
              ))}
            </CardContent>
          </Card>
        )}

        {/* Add New Account */}
        <Card>
          <CardHeader>
            <CardTitle>Add Broker Account</CardTitle>
            <CardDescription>
              Connect your Alpaca account to execute trades. Your API keys are encrypted
              before storage.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Provider */}
              <div className="space-y-2">
                <Label htmlFor="provider">Broker</Label>
                <Select
                  value={provider}
                  onValueChange={(v) => setProvider(v as "alpaca")}
                >
                  <SelectTrigger id="provider">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="alpaca">Alpaca</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="accountId">Account ID</Label>
                  <Input
                    id="accountId"
                    value={accountId}
                    onChange={(e) => setAccountId(e.target.value)}
                    placeholder="Your broker account ID"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="accountType">Account Type</Label>
                  <Select
                    value={accountType}
                    onValueChange={(v) => setAccountType(v as "LIVE" | "SIM")}
                  >
                    <SelectTrigger id="accountType">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="LIVE">Live</SelectItem>
                      <SelectItem value="SIM">Simulation</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>


              {/* Username */}
              <div className="space-y-2">
                <Label htmlFor="username">API Key ID</Label>
                <Input
                  id="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Your Alpaca API Key ID"
                />
              </div>

              {/* Base URL */}
              <div className="space-y-2">
                <Label htmlFor="baseUrl">Base URL (optional)</Label>
                <Input
                  id="baseUrl"
                  value={baseUrl}
                  onChange={(e) => setBaseUrl(e.target.value)}
                  placeholder="API base URL"

                />
                <p className="text-xs text-muted-foreground">
                  Leave empty to use default URL for Alpaca
                </p>
              </div>

              {/* Access Token */}
              <div className="space-y-2">
                <Label htmlFor="accessToken">Secret Key</Label>
                <Input
                  id="accessToken"
                  type="password"
                  value={accessToken}
                  onChange={(e) => setAccessToken(e.target.value)}
                  placeholder="Your API access token"
                  required
                />
                <p className="text-xs text-muted-foreground">
                  Your Alpaca Secret Key
                </p>
              </div>

              {/* Refresh Token */}
              <div className="space-y-2">
                <Label htmlFor="refreshToken">Refresh Token (optional)</Label>
                <Input
                  id="refreshToken"
                  type="password"
                  value={refreshToken}
                  onChange={(e) => setRefreshToken(e.target.value)}
                  placeholder="Your API refresh token"
                />
                <p className="text-xs text-muted-foreground">
                  Required for automatic token refresh
                </p>
              </div>

              {/* Message */}
              {message && (
                <div
                  className={`p-3 rounded-lg text-sm ${
                    message.type === "success"
                      ? "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400"
                      : "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400"
                  }`}
                >
                  {message.text}
                </div>
              )}

              {/* Submit */}
              <Button type="submit" className="w-full" disabled={isSaving}>
                {isSaving ? "Saving..." : "Save Credentials"}
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Help Section */}
        <Card>
          <CardHeader>
            <CardTitle>
              Getting Your Alpaca Credentials
            </CardTitle>
          </CardHeader>
          <CardContent className="prose prose-sm dark:prose-invert max-w-none">
              <ol className="list-decimal pl-4 space-y-2 text-sm">
                <li>
                  Go to{" "}
                  <a
                    href="https://alpaca.markets/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-primary hover:underline"
                  >
                    Alpaca Dashboard
                  </a>
                </li>
                <li>Sign in or create an account</li>
                <li>On the right side of the dashboard, find "Your API Keys" box</li>
                <li>Click "Generate New Key" or view existing keys</li>
                <li>Enter the Key ID into the "API Key ID" field above</li>
                <li>Enter the Secret Key into the "Secret Key" field above</li>
              </ol>
            <p className="text-xs text-muted-foreground mt-4">
              Note: The encryption key is stored securely in Vercel environment variables.
              Your credentials are never stored in plain text.
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Delete Confirmation Dialog */}
      <AlertDialog
        open={deleteDialogOpen}
        onOpenChange={(open) => {
          setDeleteDialogOpen(open);
          if (!open) {
            setCredentialToDelete(null);
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Credentials</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete these credentials? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteConfirm}
              variant="destructive"
              disabled={deleteCredentialsMutation.isPending}
            >
              {deleteCredentialsMutation.isPending ? "Deleting..." : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </main>
  );
}
