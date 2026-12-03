"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createSeller, SellerInput } from "@/lib/accounts-api";
import { setSellerRate } from "@/lib/admin-commission-api";
import { AuthError, clearSession } from "@/lib/auth";
import { notifySellerRequestsChanged } from "@/lib/seller-request-count";
import { FieldErrors, parseFieldErrors } from "@/lib/use-managed-list";
import { FormPage } from "../../_shared/form-page";
import { CommissionRateFormValue, SellerForm } from "../seller-form";

/** Add Seller page: the whole form on one page. Saving opens the new seller's
 * details; cancelling returns to the list. */
export function SellerCreateClient() {
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);

  async function handleSubmit(input: SellerInput, commission: CommissionRateFormValue[]) {
    setSubmitting(true);
    setFieldErrors({});
    setFormError(null);
    try {
      const created = await createSeller(input);
      notifySellerRequestsChanged();
      // The seller must exist before a rate can be set for them — best
      // effort: the seller itself is already saved, so a rate failure here
      // is reported but doesn't block navigating to their new page.
      const rateErrors = (
        await Promise.allSettled(commission.map((rate) => setSellerRate({ seller: created.id, ...rate })))
      ).filter((r) => r.status === "rejected");
      if (rateErrors.length > 0) {
        window.alert(
          `Seller created, but ${rateErrors.length} of ${commission.length} commission rate(s) couldn't be saved. ` +
            "You can set them again from the seller's Commission page.",
        );
      }
      router.push(`/admin/sellers/${created.id}`);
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
      title="Add Seller"
      subtitle="Fill in the details below. Fields marked optional can be left empty."
      backLabel="Back to Sellers"
      onBack={() => router.push("/admin/sellers")}
    >
      <SellerForm
        mode="create"
        fieldErrors={fieldErrors}
        formError={formError}
        submitting={submitting}
        onCancel={() => router.push("/admin/sellers")}
        onSubmit={handleSubmit}
      />
    </FormPage>
  );
}
