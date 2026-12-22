/* The editor at /editor/. */
import { EditorPage, editorMetadata } from '@/editor/EditorPage';

export const metadata = editorMetadata('en');

export default function Page() {
  return <EditorPage locale="en" />;
}
