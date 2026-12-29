import React from "react";
import { cn } from "@/lib/utils";

export type StudentName = "Lakshmi" | "Rahul" | "Priya" | "Ananya";

export const STUDENT_ART: Record<
  StudentName,
  { src: string; bg: string; ring: string; label: string }
> = {
  Lakshmi: {
    src: "/illustrations/student-lakshmi.jpg",
    bg: "#EFEDFF",
    ring: "#5B4CF0",
    label: "Illustration of Lakshmi, an engineering student with a low braid and coral kurta",
  },
  Rahul: {
    src: "/illustrations/student-rahul.jpg",
    bg: "#E6EAFF",
    ring: "#4338CA",
    label: "Illustration of Rahul, an engineering student wearing round glasses and an indigo sweatshirt",
  },
  Priya: {
    src: "/illustrations/student-priya.jpg",
    bg: "#DDF8EF",
    ring: "#087F5B",
    label: "Illustration of Priya, an engineering student in a mint green hoodie",
  },
  Ananya: {
    src: "/illustrations/student-ananya.jpg",
    bg: "#FFF0E5",
    ring: "#8B5CF6",
    label: "Illustration of Ananya, an engineering student with a high bun and violet cardigan",
  },
};

export function resolveStudentName(raw: string): StudentName | null {
  const lower = raw.toLowerCase();
  if (lower.includes("lakshmi")) return "Lakshmi";
  if (lower.includes("rahul")) return "Rahul";
  if (lower.includes("priya")) return "Priya";
  if (lower.includes("ananya")) return "Ananya";
  return null;
}

export function StudentAvatar({
  name,
  size = 56,
  className,
  ring = false,
}: {
  name: string;
  size?: number;
  className?: string;
  ring?: boolean;
}) {
  const matched = resolveStudentName(name);
  if (!matched) {
    // Fallback uses friendly Lakshmi-style neutral portrait tint icon when custom student name is entered
    return (
      <span
        className={cn("inline-flex items-center justify-center rounded-full overflow-hidden shrink-0", className)}
        style={{
          width: size,
          height: size,
          backgroundColor: "var(--vb-lavender)",
          border: ring ? "2.5px solid var(--vb-primary)" : "1px solid var(--vb-border)",
        }}
        aria-hidden="true"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/illustrations/student-ananya.jpg"
          alt=""
          width={size}
          height={size}
          className="w-full h-full object-cover object-top"
        />
      </span>
    );
  }

  const meta = STUDENT_ART[matched];
  return (
    <span
      className={cn("inline-flex items-center justify-center rounded-full overflow-hidden shrink-0", className)}
      style={{
        width: size,
        height: size,
        backgroundColor: meta.bg,
        boxShadow: ring ? `0 0 0 3px ${meta.ring}` : "0 2px 8px rgba(21,23,43,0.08)",
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={meta.src}
        alt={meta.label}
        width={size}
        height={size}
        className="w-full h-full object-cover object-top"
      />
    </span>
  );
}
