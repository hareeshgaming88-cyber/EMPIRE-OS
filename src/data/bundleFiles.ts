export interface BundleFile {
  path: string;
  category: string;
  language: string;
  description: string;
  content: string;
}

export type HandoffFile = BundleFile;

export const bundleFiles: BundleFile[] = [];

export const HANDOFF_BUNDLE_FILES: HandoffFile[] = bundleFiles;
