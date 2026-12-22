/* Root layout of the English pages. */
import { Shell, baseMetadata } from '../shell';

export { viewport } from '../shell';
export const metadata = baseMetadata;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <Shell lang="en">{children}</Shell>;
}
