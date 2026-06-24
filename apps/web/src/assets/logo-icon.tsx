import type { SVGProps } from "react";

export default function LogoIcon({ className, ...props }: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 32 32"
      className={className}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      {...props}
    >
      <rect width="32" height="32" rx="8" fill="#ffffff" />
      <path
        d="M11 11l5 5-5 5"
        stroke="#0f172a"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M18 21h4"
        stroke="#0f172a"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
    </svg>
  );
}
