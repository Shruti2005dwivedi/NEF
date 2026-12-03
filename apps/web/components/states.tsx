"use client";

import Link from "next/link";
import { useCopy } from "./providers";
import { Button } from "./ui/button";

export function Loading() {
  const copy = useCopy();
  return (
    <div className="page stack" role="status">
      <span className="sr-only">{copy("Loading", "लोड हो रहा है", "लोड होत आहे")}</span>
      <div className="skeleton title-skeleton" />
      <div className="skeleton panel-skeleton" />
    </div>
  );
}

export function Problem({ message, retry }: { message: string; retry?: () => void }) {
  const copy = useCopy();
  return (
    <div className="notice error" role="alert">
      <p>{message}</p>
      {retry && (
        <Button variant="secondary" onClick={retry}>
          {copy("Try again", "फिर कोशिश करें", "पुन्हा प्रयत्न करा")}
        </Button>
      )}
    </div>
  );
}

export function Empty({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="panel empty">
      <svg width="84" height="68" viewBox="0 0 84 68" fill="none" aria-hidden="true">
        <rect x="3" y="7" width="78" height="57" rx="21" fill="currentColor" opacity=".12" />
        <path
          d="M42 26c-9-6-16-6-23-3v24c8-3 15-2 23 3 8-5 15-6 23-3V23c-7-3-14-3-23 3Zm0 0v24"
          stroke="currentColor"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M42 10V3m12 11 5-5M30 14l-5-5"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>
      <h2>{title}</h2>
      {children}
    </div>
  );
}

export function SignInRequired() {
  const copy = useCopy();
  return (
    <Empty
      title={copy("Sign in to continue", "आगे बढ़ने के लिए साइन इन करें", "पुढे जाण्यासाठी साइन इन करा")}
    >
      <Button asChild>
        <Link href="/login">{copy("Sign in", "साइन इन", "साइन इन")}</Link>
      </Button>
    </Empty>
  );
}
