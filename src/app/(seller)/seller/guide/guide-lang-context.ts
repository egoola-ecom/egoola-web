"use client";

import { createContext, useContext } from "react";
import { SellerGuideLang } from "@/lib/seller-guide-api";

export const SellerGuideLangContext = createContext<SellerGuideLang>("en");

export function useSellerGuideLang(): SellerGuideLang {
  return useContext(SellerGuideLangContext);
}
