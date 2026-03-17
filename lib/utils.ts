import * as React from "react"
import { extendTailwindMerge } from "tailwind-merge"
import { clsx, type ClassValue } from "clsx"

const customTwMerge = extendTailwindMerge({})

export function cn(...inputs: ClassValue[]) {
  return customTwMerge(clsx(inputs))
}
