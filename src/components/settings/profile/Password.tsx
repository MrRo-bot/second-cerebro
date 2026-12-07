import { useState } from "react";
import { PasswordIcon } from "@phosphor-icons/react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupText,
} from "@/components/ui/input-group";
import { Label } from "@/components/ui/label";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Separator } from "@/components/ui/separator";
import CustomLoading from "@/components/CustomLoading";

import { changePassword } from "@/lib/auth-client";
import { normalizeError, renderToast } from "@/lib/utils";

const Password = () => {
  const [open, setOpen] = useState(false);
  const [passPending, setPassPending] = useState(false);
  const [currentVisible, setCurrentVisible] = useState(false);
  const [newVisible, setNewVisible] = useState(false);
  const [passChange, setPassChange] = useState<{
    currPass: string;
    newPass: string;
  }>({
    currPass: "",
    newPass: "",
  });

  const handleUpdatePass = async () => {
    if (!passChange.currPass || !passChange.newPass) return;
    setPassPending(true);
    try {
      const { error } = await changePassword({
        currentPassword: passChange.currPass,
        newPassword: passChange.newPass,
        revokeOtherSessions: true,
      });

      if (error) throw error;

      setPassChange({ currPass: "", newPass: "" });
      setCurrentVisible(false);
      setNewVisible(false);
      setOpen(false);

      renderToast({
        status: "success",
        message: "Password updated successfully",
      });
    } catch (error) {
      console.error("Error updating password: ", error);
      const info = normalizeError(error);
      renderToast({
        status: "error" as const,
        message: info.message || "Failed to update password",
        ...(process.env.NODE_ENV !== "production" && { debug: info }),
      });
    } finally {
      setPassPending(false);
    }
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <InputGroup className="max-w-xs mx-auto rounded-lg">
          <InputGroupText className="ml-2">Password</InputGroupText>
          <InputGroupAddon>
            <PasswordIcon weight="bold" className="size-4" />
          </InputGroupAddon>
          <InputGroupAddon align="inline-end" className="ml-auto">
            ********
          </InputGroupAddon>
        </InputGroup>
      </PopoverTrigger>
      <PopoverContent className="w-80 shadow-lg shadow-zinc-800 rounded-lg mt-2">
        <div className="grid gap-4">
          <div className="space-y-2">
            <h4 className="leading-none font-medium font-heading">
              Change Password
            </h4>
          </div>
          <div className="grid gap-2">
            <div className="grid grid-cols-3 items-center gap-4">
              <Label htmlFor="currentPassword">Current Password</Label>
              <div className="relative col-span-2">
                <Input
                  type={currentVisible ? "text" : "password"}
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  id="currentPassword"
                  value={passChange.currPass}
                  onChange={(e) =>
                    setPassChange((prev) => ({
                      ...prev,
                      currPass: e.target.value,
                    }))
                  }
                  className="h-8 pr-9"
                />
                <button
                  className="absolute max-w-5 right-2 top-1/2 -translate-y-1/2 cursor-pointer"
                  type="button"
                  onClick={() => setCurrentVisible((current) => !current)}
                  aria-label={
                    currentVisible ? "Hide password" : "Show password"
                  }
                  aria-pressed={currentVisible}
                >
                  {currentVisible ? (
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
            <div className="grid grid-cols-3 items-center gap-4">
              <Label htmlFor="newPassword">New Password</Label>
              <div className="relative col-span-2">
                <Input
                  type={newVisible ? "text" : "password"}
                  autoComplete="new-password"
                  placeholder="Enter your password"
                  id="newPassword"
                  value={passChange.newPass}
                  onChange={(e) =>
                    setPassChange((prev) => ({
                      ...prev,
                      newPass: e.target.value,
                    }))
                  }
                  className="h-8 pr-9"
                />
                <button
                  className="absolute max-w-5 right-2 top-1/2 -translate-y-1/2 cursor-pointer"
                  type="button"
                  onClick={() => setNewVisible((current) => !current)}
                  aria-label={newVisible ? "Hide password" : "Show password"}
                  aria-pressed={newVisible}
                >
                  {newVisible ? (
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
            <Separator />

            {passPending ? (
              <Button
                className="cursor-pointer mx-auto w-max flex items-center justify-center gap-2 rounded-lg"
                variant="destructive"
                disabled={passPending}
              >
                <CustomLoading
                  className="scale-70"
                  text="Changing Password..."
                />
              </Button>
            ) : (
              <Button
                type="button"
                variant="default"
                disabled={!passChange.currPass || !passChange.newPass}
                className="w-max mx-auto cursor-pointer rounded-lg"
                onClick={handleUpdatePass}
              >
                Set Password
              </Button>
            )}
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
};

export default Password;
