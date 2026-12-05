"use client";

import Form from "next/form";
import { useActionState, useEffect, useRef } from "react";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import CustomLoading from "@/components/CustomLoading";

import { renderToast } from "@/lib/utils";

import { WebSummaryAction } from "@/actions/ai.action";
import { Button } from "@/components/ui/button";
import { useRouter } from "next/navigation";

const AddUrl = ({ onSuccess }: { onSuccess: () => void }) => {
  const [state, action, pending] = useActionState(WebSummaryAction, undefined);
  const router = useRouter();
  const urlRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (!state) return;

    if (state.status === "error") {
      console.error("Web summary failed: ", JSON.stringify(state));
    }

    // Reset form after successful submission
    if (state.status === "success") {
      urlRef.current?.reset();
      onSuccess();
      const target = state.response?.noteId
        ? `/dashboard/${state.response.noteId}`
        : "/dashboard";
      router.replace(target);
    }

    renderToast({
      status: state.status,
      message: state.message,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  return (
    <Card className="rounded-lg">
      <CardHeader>
        <CardTitle className="text-lg">Enter URL</CardTitle>
        <CardDescription>
          It will get the text from the webpage using screen reader and
          summarize the whole content for you.
        </CardDescription>
      </CardHeader>
      <CardContent className="text-muted-foreground">
        <Form ref={urlRef} action={action}>
          <Field>
            <FieldLabel htmlFor="webUrl">
              Webpage URL
              <Badge variant="secondary" className="ml-auto rounded-lg pt-1">
                Beta
              </Badge>
            </FieldLabel>
            <Input
              id="webUrl"
              name="webUrl"
              type="url"
              placeholder="https://example.com/"
              className="rounded-lg"
            />
          </Field>
          <div className="pt-2">
            {pending ? (
              <Button
                className="block w-full md:w-max mx-auto rounded-lg h-7"
                variant="destructive"
                disabled
              >
                <CustomLoading className="scale-75" text="Summarizing..." />
              </Button>
            ) : (
              <Button
                type="submit"
                className="block w-full md:w-max mx-auto rounded-lg cursor-pointer h-7"
                variant="destructive"
                disabled={pending}
              >
                Summarize Website
              </Button>
            )}
          </div>
        </Form>
      </CardContent>
    </Card>
  );
};

export default AddUrl;
