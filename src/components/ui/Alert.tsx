"use client";

import Swal from "sweetalert2";

/** Theme constants shared by all alerts (black & gold luxury palette). */
const GOLD = "#C9A24B";
const confirmButtonColor = GOLD;

/**
 * Popup alerts built on SweetAlert2 — used for admin feedback
 * (product saved, upload failed, etc.).
 */
export const alert = {
  success(title: string, text?: string) {
    return Swal.fire({
      icon: "success",
      title,
      text,
      confirmButtonColor,
      confirmButtonText: "باشه",
      background: "#151515",
      color: "#F5F1E8",
      iconColor: GOLD,
    });
  },
  error(title: string, text?: string) {
    return Swal.fire({
      icon: "error",
      title,
      text,
      confirmButtonColor,
      confirmButtonText: "باشه",
      background: "#151515",
      color: "#F5F1E8",
      iconColor: "#ef4444",
    });
  },
  info(title: string, text?: string) {
    return Swal.fire({
      icon: "info",
      title,
      text,
      confirmButtonColor,
      confirmButtonText: "باشه",
      background: "#151515",
      color: "#F5F1E8",
      iconColor: GOLD,
    });
  },
  confirm(title: string, text?: string, confirmText = "تأیید"): Promise<boolean> {
    return Swal.fire({
      icon: "warning",
      title,
      text,
      showCancelButton: true,
      confirmButtonColor,
      cancelButtonColor: "#444",
      confirmButtonText: confirmText,
      cancelButtonText: "انصراف",
      background: "#151515",
      color: "#F5F1E8",
      iconColor: GOLD,
    }).then((r) => r.isConfirmed);
  },
};
