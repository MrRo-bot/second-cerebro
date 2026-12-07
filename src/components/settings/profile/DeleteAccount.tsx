"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { TrashIcon, WarningDiamondIcon } from "@phosphor-icons/react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import CustomLoading from "@/components/CustomLoading";

import { deleteUser } from "@/lib/auth-client";
import { deleteUserAction } from "@/actions/user.action";

import { AccountsType, SessionObjectType } from "@/types/user";
import { normalizeError } from "@/lib/utils";

const DeleteAccount = ({
  mySession,
  userAccount,
}: {
  mySession: SessionObjectType;
  userAccount: AccountsType | undefined;
}) => {
  const router = useRouter();

  const [confirmationText, setConfirmationText] = useState("");
  const [password, setPassword] = useState("");
  const [isOpen, setIsOpen] = useState(false);
  const [visible, setVisible] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");

  const isConfirmTyped =
    confirmationText === "DELETE/" + mySession?.user?.username;

  const handleCredDelete = async () => {
    setIsLoading(true);
    setError("");

    try {
      const { error: authError } = await deleteUser({
        password,
        callbackURL: "/login",
      });

      if (authError) {
        setError(authError.message || "Incorrect password. Please try again");
        return;
      }

      setIsOpen(false);
      router.refresh();
    } catch (err) {
      const info = normalizeError(err);
      setError(info.message || "Failed to delete account. Please try again");
    } finally {
      setIsLoading(false);
    }
  };

  const handleSocialDelete = async () => {
    setIsLoading(true);
    setError("");

    try {
      const result = await deleteUserAction();
      if (result?.status === "error") {
        setError(
          result.message || "Failed to delete account. Please try again",
        );
        setIsLoading(false);
      }
    } catch (error) {
      console.error("Error in deleting account: ", error);
      const info = normalizeError(error);
      setError(info.message || "Failed to delete account. Please try again");
      setIsLoading(false);
    }
  };

  return (
    <div className="pt-2 border-t border-destructive/20">
      <div className="flex flex-col gap-1 mb-4">
        <h3 className="text-base font-medium text-destructive">Danger Zone</h3>
        <p className="text-xs text-muted-foreground">
          Permanently remove your account and all associated data.{" "}
          <strong className="uppercase">This cannot be undone</strong>
        </p>
      </div>

      {userAccount?.providerId === "credential" ? (
        <Dialog
          open={isOpen}
          onOpenChange={(val) => {
            setIsOpen(val);
            if (!val) {
              setPassword("");
              setError("");
              setVisible(false);
            }
          }}
        >
          <DialogTrigger className="flex justify-center" asChild>
            <Button
              variant="destructive"
              className="gap-2 cursor-pointer mx-auto w-max rounded-lg!"
            >
              <TrashIcon className="size-4" />
              Delete Account
            </Button>
          </DialogTrigger>

          <DialogContent className="sm:max-w-106.25">
            <DialogHeader>
              <DialogTitle className="flex items-center text-base gap-2 text-destructive">
                <WarningDiamondIcon weight="bold" className="size-4" />
                Confirm Deletion
              </DialogTitle>
              <DialogDescription className="mt-3 text-sm">
                This action is irreversible. All your data will be wiped from
                our database.
              </DialogDescription>
            </DialogHeader>

            <div className="grid gap-4 py-4">
              {error && (
                <Alert className="bg-amber-50 dark:bg-amber-950">
                  <WarningDiamondIcon weight="bold" className="size-4" />
                  <AlertTitle>Woah!</AlertTitle>
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}
              <div className="grid gap-2">
                <Label htmlFor="password">Enter password to confirm</Label>
                <div className="relative">
                  <Input
                    className="pr-9"
                    id="password"
                    type={visible ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoComplete="current-password"
                    placeholder="Enter your password"
                    autoFocus
                  />
                  <button
                    className="absolute max-w-5 right-2 top-1/2 -translate-y-1/2 cursor-pointer"
                    type="button"
                    onClick={() => setVisible((current) => !current)}
                    aria-label={visible ? "Hide password" : "Show password"}
                    aria-pressed={visible}
                  >
                    {visible ? (
                      // Eye with a slash: password is visible
                      <svg
                        viewBox="0 0 24 24"
                        width="20"
                        height="20"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        aria-hidden="true"
                      >
                        <path d="M3 3l18 18M10.6 10.6a2 2 0 0 0 2.8 2.8" />
                        <path d="M9.9 5.2A10.8 10.8 0 0 1 12 5c5 0 9 5 9 7a9.8 9.8 0 0 1-3 4" />
                        <path d="M6.2 6.2C3.8 7.8 2 10.3 2 12c0 2 4 7 10 7a10 10 0 0 0 3-.5" />
                      </svg>
                    ) : (
                      // Open eye: password is hidden
                      <svg
                        viewBox="0 0 24 24"
                        width="20"
                        height="20"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        aria-hidden="true"
                      >
                        <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7Z" />
                        <circle cx="12" cy="12" r="3" />
                      </svg>
                    )}
                  </button>
                </div>
              </div>
            </div>

            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => setIsOpen(false)}
                disabled={isLoading}
                className="cursor-pointer rounded-lg"
              >
                Keep My Account
              </Button>

              <Button
                className="cursor-pointer flex items-center justify-center gap-1 rounded-lg"
                variant="destructive"
                onClick={handleCredDelete}
                disabled={isLoading || !password}
              >
                {isLoading ? (
                  <>
                    <CustomLoading className="scale-70" text="Wiping Data..." />
                  </>
                ) : (
                  "Delete Permanently"
                )}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      ) : (
        <Dialog
          open={isOpen}
          onOpenChange={(val) => {
            setIsOpen(val);
            if (!val) {
              setConfirmationText("");
              setError("");
            }
          }}
        >
          <DialogTrigger className="flex justify-center rounded-lg" asChild>
            <Button
              variant="destructive"
              className="gap-2 cursor-pointer mx-auto w-max"
            >
              <TrashIcon className="size-4" />
              Delete Account
            </Button>
          </DialogTrigger>

          <DialogContent className="sm:max-w-106.25">
            <DialogHeader>
              <DialogTitle className="flex items-center text-lg gap-2 text-destructive">
                <WarningDiamondIcon weight="bold" className="size-4" />
                Confirm Immediate Deletion
              </DialogTitle>
              <DialogDescription className="mt-3 text-sm">
                All data linked to <strong>{mySession?.user?.email}</strong>,
                including your notes, will be permanently purged from MongoDB.
              </DialogDescription>
            </DialogHeader>

            <div className="grid gap-4 py-4">
              {error && (
                <Alert variant="destructive">
                  <WarningDiamondIcon weight="bold" className="size-4" />
                  <AlertTitle>System Error</AlertTitle>
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}

              <div className="grid gap-2">
                <Label
                  htmlFor="confirm"
                  className="text-xs font-bold text-muted-foreground line-clamp-2"
                >
                  To confirm, type{" "}
                  <span className="text-destructive text-base font-black text-shadow-2xs text-shadow-accent">
                    DELETE/{mySession?.user?.username}
                  </span>{" "}
                  below
                </Label>
                <Input
                  id="confirm"
                  value={confirmationText}
                  onChange={(e) => setConfirmationText(e.target.value)}
                  placeholder="DELETE"
                  className="border-destructive/40 focus-visible:ring-destructive rounded-lg"
                  autoFocus
                />
              </div>
            </div>

            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => setIsOpen(false)}
                disabled={isLoading}
                className="cursor-pointer rounded-lg pt-0.5"
              >
                Keep My Account
              </Button>

              <Button
                variant="destructive"
                onClick={handleSocialDelete}
                disabled={isLoading || !isConfirmTyped}
                className="cursor-pointer flex items-center justify-center gap-1 rounded-lg pt-0.5"
              >
                {isLoading ? (
                  <>
                    <CustomLoading text="Wiping Data..." />
                  </>
                ) : (
                  "Delete Everything"
                )}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
};
export default DeleteAccount;
