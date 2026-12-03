"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createBuyer, BuyerInput } from "@/lib/accounts-api";
import { AuthError, clearSession } from "@/lib/auth";
import { FieldErrors, parseFieldErrors } from "@/lib/use-managed-list";
import { FormPage } from "../../_shared/form-page";
import { BuyerForm } from "../buyer-form";

/** Add Buyer page: the whole form on one page. Saving opens the new buyer's
 * details; cancelling returns to the list. */
export function BuyerCreateClient() {
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);

  async function handleSubmit(input: BuyerInput) {
    setSubmitting(true);
    setFieldErrors({});
    setFormError(null);
    try {
      const created = await createBuyer(input);

      router.push(`/admin/buyers/${created.id}`);
    } catch (err) {
      if (err instanceof AuthError) {
        clearSession("admin");
        router.replace("/admin/login");
        return;
      }
      const { fieldErrors: fe, message } = parseFieldErrors(err);
      setFieldErrors(fe);
      setFormError(message);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <FormPage
      title="Add Buyer"
      subtitle="Fill in the details below. Fields marked optional can be left empty."
      backLabel="Back to Buyers"
      onBack={() => router.push("/admin/buyers")}
    >
      <BuyerForm
        mode="create"
        fieldErrors={fieldErrors}
        formError={formError}
        submitting={submitting}
        onCancel={() => router.push("/admin/buyers")}
        onSubmit={handleSubmit}
      />
    </FormPage>
  );
}
