"use client";

import { useEffect, useState } from "react";

import ProfileAvatar from "@/components/settings/profile/ProfileAvatar";
import Username from "@/components/settings/profile/Username";
import FullName from "@/components/settings/profile/FullName";
import Password from "@/components/settings/profile/Password";
import DateOfBirth from "@/components/settings/profile/DateOfBirth";
import Gender from "@/components/settings/profile/Gender";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Separator } from "@/components/ui/separator";
import DeleteAccount from "@/components/settings/profile/DeleteAccount";

import { listAccounts, useSession } from "@/lib/auth-client";

import { AccountsType } from "@/types/user";

type ActiveSessionProps = {
  /** Called when the dialog is dismissed (X, overlay click, Esc, Close button). */
  onClose: () => void;
};

const Profile = ({ onClose }: ActiveSessionProps) => {
  const { data: mySession, isPending } = useSession();

  const userId = mySession?.session?.userId;
  const [userAccount, setUserAccount] = useState<AccountsType>();
  const [loadedUserId, setLoadedUserId] = useState<string | null>(null);
  const [accountsError, setAccountsError] = useState(false);

  const accountsLoading = Boolean(userId) && loadedUserId !== userId;

  useEffect(() => {
    if (!userId) return;
    let active = true;

    (async () => {
      try {
        const accounts = await listAccounts();
        if (!active) return;

        if (accounts.error) {
          setAccountsError(true);
          return;
        }

        if (accounts.data) {
          const userAccounts = accounts.data.filter((a) => a.userId === userId);

          const match =
            userAccounts.find((a) => a.providerId === "credential") ??
            userAccounts[0];
          setUserAccount(match);
          setAccountsError(false);
        }
      } catch {
        if (active) setAccountsError(true);
      } finally {
        if (active) setLoadedUserId(userId);
      }
    })();

    return () => {
      active = false;
    };
  }, [userId]);

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="font-heading text-base">
            Manage Profile
          </DialogTitle>
          <DialogDescription>
            {"Some details are optional, others are necessary"}
          </DialogDescription>
          <Separator />
        </DialogHeader>
        <div className="-mx-4 no-scrollbar h-[50vh] max-h-[60vh] overflow-y-auto px-4 flex-col flex justify-between items-center">
          {/* profile avatar */}
          <ProfileAvatar
            userAccount={userAccount}
            isPending={isPending}
            mySession={mySession}
          />

          {/* username */}
          <Username mySession={mySession} />
          {/* password */}
          {userAccount?.providerId === "credential" && <Password />}

          <h3 className="text-left font-heading font-semibold text-sm -mb-3 mt-3 w-full">
            Private Info
          </h3>
          <Separator />

          {/* name */}
          <FullName mySession={mySession} userAccount={userAccount} />
          {/* date of birth */}
          <DateOfBirth mySession={mySession} />
          {/* gender */}
          <Gender mySession={mySession} />
        </div>

        {/* delete account */}
        {accountsError ? (
          <p className="text-xs text-destructive text-center py-2">
            Could not load accunt provider details.
          </p>
        ) : (
          !accountsLoading &&
          userAccount && (
            <DeleteAccount mySession={mySession} userAccount={userAccount} />
          )
        )}
        <div className="border-b border-destructive/20" />
        <DialogFooter>
          <DialogClose asChild>
            <Button
              className="cursor-pointer mx-auto rounded-lg pt-0.5"
              variant="outline"
            >
              Close
            </Button>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default Profile;
